# ScraperPIJ

A small meme viewer for two friends, live at
https://g-nkosi01.github.io/ScraperPIJ/. It shows one meme at a time from:

- **Wokely Correct** on [Arkhaven](https://www.arkhaven.com/comics/comedy/wokelycorrect)
  (the default), newest episode first
- Reddit meme subreddits, through the public [Meme API](https://github.com/D3vd/Meme_Api)

## Using it

No install or build step. Open the link above on any device, or locally run
`python3 -m http.server 8000` and visit http://localhost:8000. Opening
`index.html` straight from disk works for Reddit but not the comic: browsers
won't load the comic's data file from `file://`.

Controls:

| Key / button       | Action                          |
| ------------------ | ------------------------------- |
| `→`, `Space`, Next | next meme                       |
| `←`, Back          | previous meme                   |
| `F`, Save          | add or remove from favourites   |

On a phone, swipe left for the next meme and right to go back.

Tap a source chip at the top. NSFW and spoiler posts (and comic episodes not
rated all-ages) are hidden unless you turn on the **NSFW** switch. Favourites and
settings are kept in your own browser (`localStorage`), so each of us has our
own list.

### How the comic gets in

Browsers can't read arkhaven.com pages from our site, so
`tools/fetch_arkhaven.py` reads the episode list and saves it to
`data/arkhaven.json`; the images themselves still load from Arkhaven. The
**Update comics** GitHub Action (`.github/workflows/update-comics.yml`) reruns
it daily and commits the file when there's a new episode, which redeploys the
site. Run it by hand from the repo's Actions tab, or locally with
`python3 tools/fetch_arkhaven.py`.

## Project layout

| File              | What it is                                       |
| ----------------- | ------------------------------------------------ |
| `index.html`      | page markup                                      |
| `style.css`       | styles (dark theme)                              |
| `config.js`       | shared settings: comics, API URL, subreddit list |
| `app.js`          | fetching, filtering, history, favourites         |
| `data/arkhaven.json` | comic episode list (generated, don't hand-edit) |
| `tools/fetch_arkhaven.py` | builds `data/arkhaven.json`              |
| `tests/smoke.mjs` | browser test against fake data                   |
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
