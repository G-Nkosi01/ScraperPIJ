"""Reading and writing the JSON files in data/. Shared by the scraper and the review helper."""

import json
import os
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent / "data"
PENDING_FILE = DATA_DIR / "pending_memes.json"
SEEN_FILE = DATA_DIR / "seen_ids.json"
IMAGES_DIR = DATA_DIR / "images"


def load_json(path, default):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default


def save_json(path, data):
    """Write to a temp file then rename, so a crash never leaves half a file behind."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")
    os.replace(tmp, path)


def load_pending():
    return load_json(PENDING_FILE, [])


def save_pending(entries):
    save_json(PENDING_FILE, entries)


def load_seen():
    return set(load_json(SEEN_FILE, []))


def save_seen(ids):
    save_json(SEEN_FILE, sorted(ids))
