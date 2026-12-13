"""Build data/arkhaven.json: the episode list of the Wokely Correct comic on Arkhaven.

The web viewer can't read arkhaven.com pages from the browser (no CORS), so this
script reads them and saves what the viewer needs. Images stay on Arkhaven's
media server; the viewer links to them. Standard library only.

  python tools/fetch_arkhaven.py
"""

import json
import re
import sys
import time
import urllib.request
from pathlib import Path

SITE = "https://www.arkhaven.com"
SERIES_PATH = "/comics/comedy/wokelycorrect"
OUT = Path(__file__).resolve().parent.parent / "data" / "arkhaven.json"
DELAY_SECONDS = 1.0  # between episode pages, to be polite

# Episode images are named "<uuid>-<original name>-1080w.<ext>"; covers and adverts aren't strips.
STRIP_IMAGE = re.compile(
    r"https://media\.arkhaven\.com/comics/series/[0-9a-f-]+/episode/[0-9a-f-]+/images/"
    r"(?!episode-cover)[^\"\\\s]+-1080w\.webp"
)


def get(path):
    req = urllib.request.Request(SITE + path, headers={"User-Agent": "ScraperPIJ comic index (personal viewer)"})
    with urllib.request.urlopen(req, timeout=30) as res:
        # Next.js embeds its page data as escaped JSON inside the HTML.
        return res.read().decode("utf-8").replace('\\"', '"')


def parse_series(html):
    """One entry per episode link: uuid, rating, href, title and number."""
    episodes = {}
    link = re.compile(
        r'"episodeUuid":"(?P<uuid>[0-9a-f-]{36})","episodeRating":"(?P<rating>[^"]*)"'
        r'.*?"href":"(?P<href>' + re.escape(SERIES_PATH) + r'/[^"]+)"'
        r'.*?"children":"(?P<title>[^"]*)"\}\],\["\$","p",null,\{[^}]*"children":"Episode # (?P<num>\d+)"',
        re.S,
    )
    for m in link.finditer(html):
        episodes.setdefault(m["uuid"], {
            "id": m["uuid"],
            "number": int(m["num"]),
            "title": m["title"],
            "link": SITE + m["href"],
            "path": m["href"],
            "rating": m["rating"],
        })
    return sorted(episodes.values(), key=lambda e: e["number"], reverse=True)


def strip_images(html):
    seen = []
    for url in STRIP_IMAGE.findall(html):
        if "-advert-" not in url and url not in seen:
            seen.append(url)
    return seen


def main():
    episodes = parse_series(get(SERIES_PATH))
    if not episodes:
        sys.exit("Found no episodes: Arkhaven's page layout probably changed.")

    old = {e["id"]: e for e in json.loads(OUT.read_text()).get("episodes", [])} if OUT.exists() else {}
    for i, ep in enumerate(episodes):
        cached = old.get(ep["id"])
        if cached and cached.get("images"):
            ep["images"] = cached["images"]
            continue
        if i:
            time.sleep(DELAY_SECONDS)
        ep["images"] = strip_images(get(ep["path"]))
        print(f"#{ep['number']} {ep['title']}: {len(ep['images'])} image(s)")

    for ep in episodes:
        del ep["path"]
    episodes = [e for e in episodes if e["images"]]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"series": "Wokely Correct", "source": SITE + SERIES_PATH, "episodes": episodes}, indent=1) + "\n")
    print(f"Wrote {len(episodes)} episodes to {OUT.relative_to(OUT.parent.parent)}")


if __name__ == "__main__":
    main()
