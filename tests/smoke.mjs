// Smoke test: loads the page against a fake meme API and clicks through it.
// Run with: node tests/smoke.mjs   (needs Playwright with Chromium installed;
// a global install works too via NODE_PATH="$(npm root -g)")
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";

// require() honours NODE_PATH, so a globally installed Playwright is found.
const { chromium } = createRequire(import.meta.url)("playwright");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pixel = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

let counter = 0;
function fakeMeme(overrides = {}) {
  counter++;
  return {
    postLink: `https://redd.it/post${counter}`,
    subreddit: "memes",
    title: `Meme ${counter}`,
    url: `https://i.redd.it/img${counter}.png`,
    nsfw: false,
    spoiler: false,
    author: "someone",
    ups: counter,
    ...overrides,
  };
}

const failures = [];
function check(name, ok) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!ok) failures.push(name);
}

function swipe(page, fromX, toX) {
  return page.evaluate(
    ([fromX, toX]) => {
      const el = document.getElementById("meme");
      const at = (x) => [new Touch({ identifier: 1, target: el, clientX: x, clientY: 100 })];
      el.dispatchEvent(new TouchEvent("touchstart", { touches: at(fromX), changedTouches: at(fromX), bubbles: true }));
      el.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: at(toX), bubbles: true }));
    },
    [fromX, toX]
  );
}

const titleIs = (page, title) =>
  page.waitForFunction((t) => document.querySelector("#meme-title").textContent === t, title, { timeout: 3000 }).then(
    () => true,
    () => false
  );

const browser = await chromium.launch();
const page = await (await browser.newContext({ hasTouch: true })).newPage();
const requested = [];

// Batch: 1 NSFW (hidden), 2 and 3 fine, 4 a deleted image, 5 fine, 6 a video (skipped).
await page.route("https://meme-api.com/**", (route) => {
  requested.push(route.request().url());
  const memes = [
    fakeMeme({ nsfw: true }),
    fakeMeme(),
    fakeMeme(),
    fakeMeme({ url: "https://i.redd.it/deleted.png" }),
    fakeMeme(),
    fakeMeme({ url: "https://v.redd.it/x" }),
  ];
  route.fulfill({ json: { count: memes.length, memes } });
});
await page.route("https://i.redd.it/**", (route) =>
  route.request().url().endsWith("/deleted.png")
    ? route.fulfill({ status: 404 })
    : route.fulfill({ body: pixel, contentType: "image/png" })
);

await page.goto(`file://${root}/index.html`);
await page.waitForSelector("#meme-img:not([hidden])");

check("first meme skips NSFW and shows a safe one", (await page.textContent("#meme-title")) === "Meme 2");
check("back is disabled on the first meme", await page.isDisabled("#prev"));

await page.click("#next");
check("next shows the following meme", (await page.textContent("#meme-title")) === "Meme 3");

await page.click("#prev");
check("back returns to the previous meme", (await page.textContent("#meme-title")) === "Meme 2");

await page.click("#fave");
check("saving adds a favourite", (await page.textContent("#fave-count")) === "1");

await swipe(page, 300, 100);
check("swiping left shows the next meme", await titleIs(page, "Meme 3"));
await swipe(page, 100, 300);
check("swiping right goes back", await titleIs(page, "Meme 2"));

await page.click("#next");
await page.click("#next");
check("a deleted image is skipped", await titleIs(page, "Meme 5"));

await page.selectOption("#subreddit", "dankmemes");
await page.waitForFunction(() => document.querySelector("#meme-title").textContent !== "Meme 5");
check("changing subreddit requests that subreddit", requested.some((u) => u.includes("/gimme/dankmemes/")));

await page.reload();
await page.waitForSelector("#meme-img:not([hidden])");
check("favourites survive a reload", (await page.textContent("#fave-count")) === "1");
check("subreddit choice survives a reload", (await page.inputValue("#subreddit")) === "dankmemes");

await browser.close();

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("\nAll checks passed");
