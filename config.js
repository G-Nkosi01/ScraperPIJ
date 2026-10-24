// Shared settings. Both of us edit this file to add subreddits, so keep the
// list one-per-line to make merges painless.
window.MEME_CONFIG = {
  // Public API that returns random posts from meme subreddits.
  // Docs: https://github.com/D3vd/Meme_Api
  apiBase: "https://meme-api.com/gimme",

  // How many memes to fetch per request (API max is 50).
  batchSize: 20,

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
