"""Review the collected queue in data/pending_memes.json.

  python review_helper.py list [--status pending|approved|rejected|all]
  python review_helper.py approve <id> [<id> ...]
  python review_helper.py reject <id> [<id> ...]
  python review_helper.py stats
"""

import argparse
import sys
from collections import Counter

import storage

STATUSES = ("pending", "approved", "rejected")


def cmd_list(entries, args):
    shown = [e for e in entries if args.status == "all" or e["status"] == args.status]
    if not shown:
        print(f"No {args.status} items.")
        return
    for e in shown:
        flag = " [NSFW]" if e.get("nsfw") else ""
        print(f"{e['id']:<10} {e['status']:<9} r/{e['subreddit']:<18} ▲{e.get('score', 0):<6} {e['title'][:60]}{flag}")
        print(f"{'':<10} {e.get('local_image') or e['url']}")


def set_status(entries, ids, status):
    by_id = {e["id"]: e for e in entries}
    missing = [i for i in ids if i not in by_id]
    for i in ids:
        if i in by_id:
            by_id[i]["status"] = status
    storage.save_pending(entries)
    print(f"Marked {len(ids) - len(missing)} item(s) {status}.")
    if missing:
        print(f"Not found: {', '.join(missing)}", file=sys.stderr)
        sys.exit(1)


def cmd_stats(entries, args):
    counts = Counter(e["status"] for e in entries)
    print(f"Total: {len(entries)}")
    for status in STATUSES:
        print(f"  {status:<9} {counts.get(status, 0)}")
    print(f"  nsfw-flagged {sum(1 for e in entries if e.get('nsfw'))}")
    by_sub = Counter(e["subreddit"] for e in entries)
    if by_sub:
        print("By subreddit:")
        for sub, n in by_sub.most_common():
            print(f"  r/{sub:<18} {n}")


def main():
    parser = argparse.ArgumentParser(description="Review collected memes.")
    sub = parser.add_subparsers(dest="command", required=True)
    p_list = sub.add_parser("list", help="show items")
    p_list.add_argument("--status", choices=STATUSES + ("all",), default="pending")
    sub.add_parser("approve", help="mark items approved").add_argument("ids", nargs="+")
    sub.add_parser("reject", help="mark items rejected").add_argument("ids", nargs="+")
    sub.add_parser("stats", help="counts by status and subreddit")
    args = parser.parse_args()

    entries = storage.load_pending()
    if args.command == "list":
        cmd_list(entries, args)
    elif args.command == "approve":
        set_status(entries, args.ids, "approved")
    elif args.command == "reject":
        set_status(entries, args.ids, "rejected")
    else:
        cmd_stats(entries, args)


if __name__ == "__main__":
    main()
