# Subreddit Image Collector

This is a local Python scraper. It pulls image posts from Reddit subreddits you
list in `config.py` and puts candidates into `data/pending_memes.json`.

You review and approve items with `review_helper.py` before any other tool uses
them.

It does not post anywhere. It only collects and stores locally. It is designed
to be completely separate from any bot or posting system.

## Setup

1. Create a free account at https://fetchlayer.dev and get an API key
2. Copy `.env.example` → `.env` and add your key
3. `pip install -r requirements.txt`
4. Edit `config.py` to choose subreddits and filters
5. Run: `python scraper.py`
6. Review: `python review_helper.py list|approve|reject|stats`

## Reviewing

```sh
python review_helper.py list                    # pending items (default)
python review_helper.py list --status all       # everything
python review_helper.py approve 1abc2d 1xyz9q   # one or more ids
python review_helper.py reject 1abc2d
python review_helper.py stats
```

## Output

The output is `data/pending_memes.json`, a list of entries like:

```json
{
  "id": "1abc2d",
  "subreddit": "dankmemes",
  "title": "…",
  "author": "…",
  "score": 1234,
  "url": "https://i.redd.it/….jpg",
  "permalink": "https://www.reddit.com/r/dankmemes/comments/1abc2d/…",
  "nsfw": false,
  "created_utc": 1761300000,
  "status": "pending",
  "collected_at": "2026-10-24T19:00:00+00:00",
  "local_image": "data/images/1abc2d.jpg"
}
```

Another program can read this file and act only on entries marked
`"status": "approved"`.

`data/seen_ids.json` remembers every post id already checked, so re-running the
scraper only adds new posts. Delete it (or replace its contents with `[]`) to
start fresh.

## Notes

- **Rate limits on the free FetchLayer tier.** The free tier has a limited
  request quota; check your FetchLayer dashboard for the current numbers. Each
  subreddit in `config.py` costs one request per run, plus retries. The scraper
  waits `REQUEST_DELAY_SECONDS` between subreddits and, if it gets HTTP 429,
  backs off (honouring `Retry-After`) up to `MAX_RETRIES` times before skipping
  that subreddit. If the key is rejected or the quota is used up (HTTP 401/402),
  it stops.
- **Some subreddits occasionally return 404/503 and are skipped.** Private,
  banned, renamed or temporarily unavailable subreddits (and transient server
  errors) don't stop the run; they're listed as skipped at the end and tried
  again next time.
- **NSFW is only flagged, never auto-filtered.** Each entry has an `"nsfw"`
  field and is marked `[NSFW]` in the output, but nothing is removed because of
  it. Deciding what to keep is done at review time.

## Adapting to the API

FetchLayer's public docs didn't fully pin down the response format when this
was written. The request goes to `POST {FETCHLAYER_BASE_URL}/reddit/community-posts`
with a Bearer key, and `normalize()` in `scraper.py` accepts several common field
names. If your first run collects nothing, print one raw response and adjust
`fetch_subreddit()` / `normalize()`; that's the only place that knows the API's
shape.
