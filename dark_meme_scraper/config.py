"""Settings for the subreddit image collector. Edit freely."""

# Subreddits to collect from, without the "r/". One per line keeps merges easy.
SUBREDDITS = [
    "dankmemes",
    "darkmemes",
    "memes",
    "me_irl",
]

# How posts are sorted when fetched: "hot", "new", "top" or "rising".
SORT = "hot"

# Time window, only used when SORT is "top": "hour", "day", "week", "month", "year", "all".
TIME_FILTER = "day"

# Posts requested per subreddit per run.
POSTS_PER_SUBREDDIT = 25

# Skip posts below this score (upvotes).
MIN_SCORE = 100

# Skip posts whose title contains any of these words (case-insensitive).
BLOCKED_TITLE_WORDS = []

# Download each image into data/images/ as well as recording its URL.
DOWNLOAD_IMAGES = True

# Only these file types count as image posts.
IMAGE_EXTENSIONS = (".jpg", ".jpeg", ".png", ".gif", ".webp")

# Seconds to wait between API calls, to stay inside the free tier's limits.
REQUEST_DELAY_SECONDS = 2.0

# How many times to retry a request that hit the rate limit (HTTP 429).
MAX_RETRIES = 3
