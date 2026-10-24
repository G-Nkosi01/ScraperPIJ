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

A static, dependency-free meme viewer. See `README.md` for layout and usage.

- Plain HTML/CSS/JS. No framework, no build step, no `package.json`. Keep it
  that way unless both people agree in an issue.
- Shared settings (API URL, subreddit list) live in `config.js`. Keep list
  entries one per line so concurrent additions merge cleanly.
- `localStorage` access must stay wrapped in try/catch (see `load`/`save` in
  `app.js`); the page has to work when storage is blocked.
- NSFW/spoiler posts are hidden by default. Don't change that default.
- Memes come from `https://meme-api.com/gimme/<subreddit>/<count>`, which
  returns `{ memes: [{ postLink, subreddit, title, url, nsfw, spoiler, author, ups, preview }] }`.

## Before opening a PR

1. Run `node tests/smoke.mjs` and make sure it passes. Add a check there when
   you add a feature.
2. Open the page and try your change by hand.
3. Re-read your diff for leftovers (debug logs, unrelated edits).
