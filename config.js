// Shared settings. Both of us edit this file to add subreddits, so keep the
// list one-per-line to make merges painless.
window.MEME_CONFIG = {
  // Public API that returns random posts from meme subreddits.
  // Docs: https://github.com/D3vd/Meme_Api
  apiBase: "https://meme-api.com/gimme",

  // How many memes to fetch per request (API max is 50).
  batchSize: 20,

  // Comics listed before the subreddits; the first one is the default source.
  // Each index file is built by tools/fetch_arkhaven.py and refreshed daily by
  // .github/workflows/update-comics.yml.
  comics: [
    { id: "wokelycorrect", label: "Wokely Correct (Arkhaven)", index: "data/arkhaven.json" },
  ],

  // "" means the API's default mix of meme subreddits.
  subreddits: [
    "",
    "memes",
    "dankmemes",
    "wholesomememes",
    "me_irl",
    "ProgrammerHumor",
    "AdviceAnimals",
  ],
};
