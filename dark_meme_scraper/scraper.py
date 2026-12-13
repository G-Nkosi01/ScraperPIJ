"""Collect image posts from the subreddits in config.py into data/pending_memes.json.

This only reads from Reddit (through the FetchLayer API) and writes local files.
It never posts anything anywhere.
"""

import os
import sys
import time
from datetime import datetime, timezone
from urllib.parse import urlparse

import requests
from dotenv import load_dotenv

import config
import storage

load_dotenv()

API_KEY = os.getenv("FETCHLAYER_API_KEY", "")
BASE_URL = os.getenv("FETCHLAYER_BASE_URL", "https://api.fetchlayer.dev").rstrip("/")
TIMEOUT = 30

# Errors that mean "this subreddit is unavailable right now": skip it and carry on.
SKIPPABLE_STATUSES = {403, 404, 500, 502, 503, 504}


class SkipSubreddit(Exception):
    pass


def first(d, *keys, default=None):
    """Return the first key present in d. FetchLayer's field names (camelCase vs
    snake_case) aren't pinned down in their public docs, so accept either."""
    for key in keys:
        if d.get(key) is not None:
            return d[key]
    return default


def fetch_subreddit(session, subreddit):
    body = {"subreddit": subreddit, "sort": config.SORT, "limit": config.POSTS_PER_SUBREDDIT}
    if config.SORT == "top":
        body["time"] = config.TIME_FILTER

    for attempt in range(config.MAX_RETRIES + 1):
        try:
            res = session.post(f"{BASE_URL}/reddit/community-posts", json=body, timeout=TIMEOUT)
        except requests.RequestException as e:
            raise SkipSubreddit(f"network error: {e}") from e

        if res.status_code == 429 and attempt < config.MAX_RETRIES:
            retry_after = res.headers.get("Retry-After", "")
            wait = int(retry_after) if retry_after.isdigit() else 10 * (attempt + 1)
            print(f"  rate limited, waiting {wait}s")
            time.sleep(wait)
            continue
        if res.status_code in (401, 402):
            sys.exit(f"FetchLayer rejected the API key or quota is used up (HTTP {res.status_code}). Check .env and your dashboard.")
        if res.status_code == 429:
            raise SkipSubreddit("still rate limited after retries")
        if res.status_code in SKIPPABLE_STATUSES:
            raise SkipSubreddit(f"HTTP {res.status_code}")
        res.raise_for_status()

        data = res.json()
        if isinstance(data, list):
            return data
        posts = first(data, "posts", "items", "data", "results", default=[])
        # Some APIs nest the list one level deeper, e.g. {"data": {"posts": [...]}}.
        if isinstance(posts, dict):
            posts = first(posts, "posts", "items", "children", default=[])
        return posts
    raise SkipSubreddit("still rate limited after retries")


def normalize(raw, subreddit):
    """Turn one API post into our stored shape, or None if it isn't usable."""
    post = raw.get("data", raw) if isinstance(raw.get("data"), dict) else raw
    post_id = first(post, "id", "postId", "name")
    url = first(post, "url", "imageUrl", "image_url", "url_overridden_by_dest", default="")
    if not post_id or not url:
        return None
    permalink = first(post, "permalink", "postUrl", "link", default="")
    if permalink.startswith("/"):
        permalink = "https://www.reddit.com" + permalink
    created = first(post, "created_utc", "createdUtc", "createdAt", "created")
    return {
        "id": str(post_id),
        "subreddit": first(post, "subreddit", "subredditName", default=subreddit),
        "title": first(post, "title", default=""),
        "author": first(post, "author", "authorName", default=""),
        "score": first(post, "score", "ups", "upvotes", default=0),
        "url": url,
        "permalink": permalink,
        # Flagged only. Nothing in this tool filters on it.
        "nsfw": bool(first(post, "over_18", "over18", "nsfw", "isNsfw", default=False)),
        "created_utc": created,
    }


def is_image(url):
    return urlparse(url).path.lower().endswith(config.IMAGE_EXTENSIONS)


def passes_filters(post):
    if not is_image(post["url"]):
        return False
    if (post["score"] or 0) < config.MIN_SCORE:
        return False
    title = post["title"].lower()
    return not any(word.lower() in title for word in config.BLOCKED_TITLE_WORDS)


def download_image(session, post):
    ext = os.path.splitext(urlparse(post["url"]).path)[1].lower()
    dest = storage.IMAGES_DIR / f"{post['id']}{ext}"
    try:
        # Image hosts don't want the FetchLayer key, so use a plain request.
        res = requests.get(post["url"], timeout=TIMEOUT, headers={"User-Agent": session.headers["User-Agent"]})
        res.raise_for_status()
    except requests.RequestException as e:
        print(f"  could not download {post['url']}: {e}")
        return None
    storage.IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(res.content)
    return str(dest.relative_to(storage.DATA_DIR.parent))


def main():
    if not API_KEY:
        sys.exit("FETCHLAYER_API_KEY is not set. Copy .env.example to .env and add your key.")

    session = requests.Session()
    session.headers.update({"Authorization": f"Bearer {API_KEY}", "User-Agent": "dark-meme-scraper/1.0"})

    pending = storage.load_pending()
    seen = storage.load_seen()
    added, skipped_subs = 0, []

    for i, subreddit in enumerate(config.SUBREDDITS):
        if i:
            time.sleep(config.REQUEST_DELAY_SECONDS)
        print(f"r/{subreddit}")
        try:
            raw_posts = fetch_subreddit(session, subreddit)
        except SkipSubreddit as e:
            print(f"  skipped: {e}")
            skipped_subs.append(subreddit)
            continue

        for raw in raw_posts:
            post = normalize(raw, subreddit)
            if not post or post["id"] in seen:
                continue
            # Mark as seen even if filtered out, so it isn't re-checked every run.
            seen.add(post["id"])
            if not passes_filters(post):
                continue
            post["status"] = "pending"
            post["collected_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
            post["local_image"] = download_image(session, post) if config.DOWNLOAD_IMAGES else None
            pending.append(post)
            added += 1
            flag = " [NSFW]" if post["nsfw"] else ""
            print(f"  + {post['title'][:70]}{flag}")

        # Save after each subreddit so an interrupted run keeps what it found.
        storage.save_pending(pending)
        storage.save_seen(seen)

    print(f"\nAdded {added} new item(s) to {storage.PENDING_FILE.name}.")
    if skipped_subs:
        print(f"Skipped (unavailable this run): {', '.join('r/' + s for s in skipped_subs)}")


if __name__ == "__main__":
    main()
