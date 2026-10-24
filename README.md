# ScraperPIJ

A small meme viewer for two friends. It pulls random memes from Reddit meme
subreddits through the public [Meme API](https://github.com/D3vd/Meme_Api) and
shows them one at a time.

## Using it

No install or build step. Either:

- open `index.html` in a browser, or
- serve the folder: `python3 -m http.server 8000` and visit http://localhost:8000

Controls:

| Key / button       | Action                          |
| ------------------ | ------------------------------- |
| `→`, `Space`, Next | next meme                       |
| `←`, Back          | previous meme                   |
| `F`, Save          | add or remove from favourites   |

Pick a subreddit from the dropdown. NSFW and spoiler posts are hidden unless
you tick **Show NSFW**. Favourites and settings are kept in your own browser
(`localStorage`), so each of us has our own list.

To host it for both of us, turn on GitHub Pages for the repo (Settings → Pages
→ deploy from the `main` branch, root folder).

## Project layout

| File              | What it is                                       |
| ----------------- | ------------------------------------------------ |
| `index.html`      | page markup                                      |
| `style.css`       | styles (light and dark mode)                     |
| `config.js`       | shared settings: API URL, subreddit list         |
| `app.js`          | fetching, filtering, history, favourites         |
| `tests/smoke.mjs` | browser test against a fake API                  |
| `CLAUDE.md`       | how we (and our Claudes) work together here      |
| `dark_meme_scraper/` | separate Python tool that collects subreddit images into a local review queue ([README](dark_meme_scraper/README.md)) |

## Testing

```sh
node tests/smoke.mjs
```

Needs [Playwright](https://playwright.dev) with Chromium
(`npm i -g playwright && npx playwright install chromium`; with a global
install, run it as `NODE_PATH="$(npm root -g)" node tests/smoke.mjs`). The test
stubs out the Meme API, so it runs offline.

## Working together

This repo is shared by two people, each working with their own Claude. The
ground rules are in [CLAUDE.md](CLAUDE.md); the short version:

1. Never push straight to `main`. Make a branch, open a pull request.
2. The other person reviews and merges.
3. Claim work by opening (or commenting on) an issue first, so we don't both
   build the same thing.

## Ideas

- Shared favourites both of us can see (needs a small backend or a JSON file in
  the repo updated through PRs)
- Video/GIFV support (`v.redd.it` links are skipped today)
- "Top of the week" mode
