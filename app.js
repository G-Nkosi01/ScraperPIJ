(() => {
  const config = window.MEME_CONFIG;
  const FAVES_KEY = "scraperpij:favourites";
  const SETTINGS_KEY = "scraperpij:settings";

  const els = {
    subreddit: document.getElementById("subreddit"),
    allowNsfw: document.getElementById("allow-nsfw"),
    status: document.getElementById("status"),
    img: document.getElementById("meme-img"),
    caption: document.getElementById("meme-caption"),
    title: document.getElementById("meme-title"),
    meta: document.getElementById("meme-meta"),
    prev: document.getElementById("prev"),
    next: document.getElementById("next"),
    fave: document.getElementById("fave"),
    faveCount: document.getElementById("fave-count"),
    faveList: document.getElementById("fave-list"),
  };

  // queue: fetched but not yet shown. history: already shown, index = current.
  let queue = [];
  let history = [];
  let index = -1;
  let loading = null;
  let seen = new Set();
  // Bumped on filter change so responses for old filters are discarded.
  let generation = 0;

  // localStorage can throw (private mode, blocked storage), so never trust it.
  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore: favourites just won't persist.
    }
  }

  let favourites = load(FAVES_KEY, []);
  const settings = load(SETTINGS_KEY, { subreddit: "", allowNsfw: false });

  function isImage(url) {
    return /\.(jpe?g|png|gif|webp)$/i.test(url);
  }

  function isAllowed(meme) {
    if (!isImage(meme.url) || seen.has(meme.postLink)) return false;
    if (!settings.allowNsfw && (meme.nsfw || meme.spoiler)) return false;
    return true;
  }

  async function fetchBatch() {
    const gen = generation;
    const sub = settings.subreddit ? `/${encodeURIComponent(settings.subreddit)}` : "";
    const res = await fetch(`${config.apiBase}${sub}/${config.batchSize}`);
    if (!res.ok) throw new Error(`API returned ${res.status}`);
    const data = await res.json();
    if (gen !== generation) return;
    const memes = (data.memes || []).filter(isAllowed);
    memes.forEach((m) => seen.add(m.postLink));
    queue.push(...memes);
  }

  // Deduplicates concurrent refills so rapid clicks don't fire many requests.
  function refill() {
    if (!loading) {
      const current = fetchBatch().finally(() => {
        if (loading === current) loading = null;
      });
      loading = current;
    }
    return loading;
  }

  function setStatus(text) {
    els.status.textContent = text;
    els.status.hidden = !text;
  }

  function render() {
    const meme = history[index];
    els.prev.disabled = index <= 0;
    if (!meme) {
      els.img.hidden = true;
      els.caption.hidden = true;
      return;
    }
    setStatus("");
    els.img.src = meme.url;
    els.img.alt = meme.title;
    els.img.hidden = false;
    els.title.textContent = meme.title;
    els.title.href = meme.postLink;
    els.meta.textContent = `r/${meme.subreddit} · u/${meme.author} · ▲ ${meme.ups}`;
    els.caption.hidden = false;
    const saved = favourites.some((f) => f.postLink === meme.postLink);
    els.fave.textContent = saved ? "★ Saved" : "☆ Save";
  }

  async function next() {
    if (index < history.length - 1) {
      index++;
      render();
      return;
    }
    try {
      // The API can return a batch where everything is filtered out, so retry a few times.
      for (let attempt = 0; queue.length === 0 && attempt < 3; attempt++) {
        if (history.length === 0) setStatus("Loading memes…");
        await refill();
      }
    } catch (err) {
      setStatus(`Couldn't load memes: ${err.message}`);
      return;
    }
    if (queue.length === 0) {
      setStatus("No memes found. Try another subreddit or allow NSFW.");
      return;
    }
    history.push(queue.shift());
    index = history.length - 1;
    render();
    // Prefetch so the next click is instant.
    if (queue.length < 5) refill().catch(() => {});
  }

  function prev() {
    if (index > 0) {
      index--;
      render();
    }
  }

  function renderFavourites() {
    els.faveCount.textContent = favourites.length;
    els.faveList.replaceChildren(
      ...favourites.map((f) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = f.postLink;
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = `${f.title} (r/${f.subreddit})`;
        li.append(a);
        return li;
      })
    );
  }

  function toggleFavourite() {
    const meme = history[index];
    if (!meme) return;
    const i = favourites.findIndex((f) => f.postLink === meme.postLink);
    if (i >= 0) {
      favourites.splice(i, 1);
    } else {
      const { title, url, postLink, subreddit } = meme;
      favourites.unshift({ title, url, postLink, subreddit });
    }
    save(FAVES_KEY, favourites);
    renderFavourites();
    render();
  }

  // Changing filters throws away anything prefetched under the old filters.
  function reset() {
    save(SETTINGS_KEY, settings);
    generation++;
    loading = null;
    queue = [];
    history = [];
    index = -1;
    seen = new Set();
    render();
    next();
  }

  for (const sub of config.subreddits) {
    const option = document.createElement("option");
    option.value = sub;
    option.textContent = sub ? `r/${sub}` : "Mixed";
    els.subreddit.append(option);
  }
  if (!config.subreddits.includes(settings.subreddit)) settings.subreddit = "";
  els.subreddit.value = settings.subreddit;
  els.allowNsfw.checked = settings.allowNsfw;

  els.subreddit.addEventListener("change", () => {
    settings.subreddit = els.subreddit.value;
    reset();
  });
  els.allowNsfw.addEventListener("change", () => {
    settings.allowNsfw = els.allowNsfw.checked;
    reset();
  });
  els.next.addEventListener("click", next);
  els.prev.addEventListener("click", prev);
  els.fave.addEventListener("click", toggleFavourite);
  document.addEventListener("keydown", (e) => {
    if (e.target.closest("select, input, textarea")) return;
    if (e.key === "ArrowRight" || e.key === " ") {
      e.preventDefault();
      next();
    } else if (e.key === "ArrowLeft") {
      prev();
    } else if (e.key.toLowerCase() === "f") {
      toggleFavourite();
    }
  });

  renderFavourites();
  next();
})();
