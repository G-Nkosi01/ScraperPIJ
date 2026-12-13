# CLAUDE.md

Guidance for any Claude (or person) working in this repo. Read it before
making changes.

## This is a two-person project

ScraperPIJ is shared by two friends, and **each of them works with their own
Claude**. That means another Claude may be changing this code at the same time
as you, from a different session that cannot see your conversation. Work so
that someone with no context can pick up where you left off.

### Rules

- **Never commit to `main` directly.** Work on a branch named
  `<your-name-or-session>/<short-topic>` and open a pull request.
- **Don't merge your own PR.** The other person (or their Claude, if they ask
  it to) reviews and merges. Don't approve on behalf of a human.
- **Claim before you build.** Check open issues and PRs first. If you're
  starting something non-trivial, open an issue or comment on an existing one
  saying you're on it. If someone else has claimed it, coordinate there
  rather than starting a parallel version.
- **Keep PRs small and focused.** One feature or fix per PR makes reviews quick
  and conflicts rare.
- **Pull before you start** (`git fetch origin && git merge origin/main`) and
  again before you open the PR. Resolve conflicts with a merge commit; never
  force-push or rewrite history on a branch someone else has pushed to.
- **Don't undo the other person's work** without asking in the PR or issue.
  If something of theirs looks wrong, say so in a comment.
- **Explain your PR** for a reader with no context: what changed, why, and how
  you checked it.

## The project

The repo holds two separate tools:

1. **Web viewer** (repo root): a static, dependency-free meme viewer. See
   `README.md`.
2. **`dark_meme_scraper/`**: a standalone Python tool that collects subreddit
   image posts through the FetchLayer API into a local review queue. See
   `dark_meme_scraper/README.md`.

They don't share code. Keep changes to one tool in its own PR where possible.

### Web viewer

- Plain HTML/CSS/JS. No framework, no build step, no `package.json`. Keep it
  that way unless both people agree in an issue.
- Shared settings (API URL, subreddit list) live in `config.js`. Keep list
  entries one per line so concurrent additions merge cleanly.
- `localStorage` access must stay wrapped in try/catch (see `load`/`save` in
  `app.js`); the page has to work when storage is blocked.
- NSFW/spoiler posts are hidden by default. Don't change that default.
- Sources, in dropdown order: the comics in `config.comics` (the first is the
  default), then the subreddits.
- Comics come from `data/<name>.json`, built by `tools/fetch_arkhaven.py`.
  It's generated: change the script, not the file. The **Update comics**
  workflow refreshes it daily and is the one thing allowed to commit straight
  to `main` (only that file, only when it changed).
- Reddit memes come from `https://meme-api.com/gimme/<subreddit>/<count>`, which
  returns `{ memes: [{ postLink, subreddit, title, url, nsfw, spoiler, author, ups, preview }] }`.
- Every source is turned into the same shape in `app.js` (`postLink`, `source`,
  `title`, `url`, `nsfw`, optional `author`/`ups`), so the rest of the page
  doesn't care where a meme came from.

### dark_meme_scraper

- It only reads and stores locally. It must never post, vote, comment or
  message anywhere; anything that acts on approved items belongs in a
  separate program.
- NSFW posts are flagged (`"nsfw": true`), never filtered out automatically.
- Only `fetch_subreddit()` and `normalize()` in `scraper.py` know the
  FetchLayer response shape. Keep it that way so API changes stay in one place.
- **Never commit `.env`, API keys, or your own collected data.** Each of us
  runs the scraper locally, so `data/pending_memes.json` and
  `data/seen_ids.json` are committed only as empty `[]`. Never stage your local
  copies. Running
  `git update-index --skip-worktree dark_meme_scraper/data/*.json` once per
  clone makes git ignore them. Don't `git restore` them either: that wipes the
  local review queue. Downloaded images are gitignored.

## Before opening a PR

1. Web viewer: run `node tests/smoke.mjs` and make sure it passes. Add a check
   there when you add a feature. Open the page and try your change by hand.
2. Scraper: run it against a real key if you have one, or a local fake API
   (set `FETCHLAYER_BASE_URL`), and check `review_helper.py stats`.
3. Re-read your diff for leftovers (debug logs, unrelated edits, data files).
