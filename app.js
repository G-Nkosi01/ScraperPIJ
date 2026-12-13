(() => {
  const config = window.MEME_CONFIG;
  const FAVES_KEY = "scraperpij:favourites";
  const SETTINGS_KEY = "scraperpij:settings";

  const els = {
    sources: document.getElementById("sources"),
    allowNsfw: document.getElementById("allow-nsfw"),
    card: document.getElementById("meme"),
    status: document.getElementById("status"),
    img: document.getElementById("meme-img"),
    caption: document.getElementById("meme-caption"),
    title: document.getElementById("meme-title"),
    link: document.getElementById("meme-link"),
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
  // The generation a next() call is currently loading for, or -1 when idle.
  let busyGen = -1;
  const preloader = new Image();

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
  // source: "comic:<id>" for a comic from config.comics, otherwise a subreddit ("" = mixed).
  const settings = { allowNsfw: false, ...load(SETTINGS_KEY, {}) };
  const sources = [
    ...config.comics.map((c) => ({ value: `comic:${c.id}`, label: c.label })),
    ...config.subreddits.map((s) => ({ value: s, label: s ? `r/${s}` : "Reddit (mixed)" })),
  ];
  if (!sources.some((s) => s.value === settings.source)) settings.source = sources[0].value;

  function isImage(url) {
    return /\.(jpe?g|png|gif|webp)$/i.test(url);
  }

  // Comic episodes in the same shape as meme-api posts, newest first.
  async function fetchComic(id) {
    const comic = config.comics.find((c) => c.id === id);
    const res = await fetch(comic.index);
    if (!res.ok) throw new Error(`comic index returned ${res.status}`);
    const data = await res.json();
    return data.episodes.map((ep) => ({
      postLink: ep.link,
      source: data.series,
      title: `#${ep.number} ${ep.title}`,
      url: ep.images[0],
      nsfw: ep.rating !== "all-ages",
    }));
  }

  async function fetchReddit(sub) {
    const path = sub ? `/${encodeURIComponent(sub)}` : "";
    const res = await fetch(`${config.apiBase}${path}/${config.batchSize}`);
    if (!res.ok) throw new Error(`API returned ${res.status}`);
    const data = await res.json();
    return (data.memes || []).map((m) => ({ ...m, source: `r/${m.subreddit}` }));
  }

  function isAllowed(meme) {
    if (!isImage(meme.url) || seen.has(meme.postLink)) return false;
    if (!settings.allowNsfw && (meme.nsfw || meme.spoiler)) return false;
    return true;
  }

  async function fetchBatch() {
    const gen = generation;
    const { source } = settings;
    const batch = source.startsWith("comic:") ? await fetchComic(source.slice(6)) : await fetchReddit(source);
    if (gen !== generation) return;
    const memes = batch.filter(isAllowed);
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

  function isBusy() {
    return busyGen === generation;
  }

  function render() {
    const meme = history[index];
    els.prev.disabled = index <= 0;
    els.next.disabled = isBusy();
    els.fave.disabled = !meme;
    els.card.classList.toggle("loading", !meme && isBusy());
    if (!meme) {
      els.img.hidden = true;
      els.caption.hidden = true;
      return;
    }
    setStatus("");
    if (els.img.src !== meme.url) els.img.src = meme.url;
    els.img.alt = meme.title;
    els.img.hidden = false;
    els.title.textContent = meme.title;
    els.link.href = meme.postLink;
    const meta = [meme.source, meme.author && `u/${meme.author}`, meme.ups != null && `▲ ${meme.ups}`];
    els.meta.textContent = meta.filter(Boolean).join(" · ");
    els.caption.hidden = false;
    const saved = favourites.some((f) => f.postLink === meme.postLink);
    els.fave.setAttribute("aria-pressed", saved);
    els.fave.querySelector(".icon").textContent = saved ? "♥" : "♡";
    els.fave.querySelector(".label").textContent = saved ? "Saved" : "Save";
    // Warm the browser cache with the next image so Next feels instant.
    const upcoming = history[index + 1] || queue[0];
    if (upcoming) preloader.src = upcoming.url;
  }

  async function next() {
    if (index < history.length - 1) {
      index++;
      render();
      return;
    }
    // Ignore taps while a fetch is running, so a double tap doesn't skip a meme.
    if (isBusy()) return;
    const gen = generation;
    busyGen = gen;
    render();
    try {
      // The API can return a batch where everything is filtered out, so retry a few times.
      for (let attempt = 0; queue.length === 0 && attempt < 3; attempt++) {
        if (history.length === 0) setStatus("Loading memes…");
        await refill();
      }
    } catch (err) {
      if (gen === generation) setStatus(`Couldn't load memes: ${err.message}`);
      return;
    } finally {
      if (busyGen === gen) busyGen = -1;
      if (gen === generation) render();
    }
    // Filters changed while we were waiting; the reset already started a fresh load.
    if (gen !== generation) return;
    if (queue.length === 0) {
      setStatus(
        history.length
          ? "That's everything from this source. Pick another one to keep going."
          : "No memes found. Try another source or allow NSFW."
      );
      return;
    }
    history.push(queue.shift());
    index = history.length - 1;
    render();
    // Prefetch so the next click is instant.
    if (queue.length < 5) refill().catch(() => {});
  }

  // Reddit images get deleted; drop a broken one and move on instead of showing a broken icon.
  function skipBroken() {
    if (!history[index] || !els.img.src.endsWith(history[index].url)) return;
    history.splice(index, 1);
    index--;
    next();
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
        // Favourites saved before sources existed only have a subreddit.
        a.title = `${f.title} (${f.source || `r/${f.subreddit}`})`;
        const img = document.createElement("img");
        img.src = f.url;
        img.alt = "";
        img.loading = "lazy";
        const label = document.createElement("span");
        label.textContent = f.title;
        a.append(img, label);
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
      const { title, url, postLink, source } = meme;
      favourites.unshift({ title, url, postLink, source });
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

  function renderSources() {
    for (const chip of els.sources.children) {
      chip.setAttribute("aria-pressed", chip.dataset.source === settings.source);
    }
  }

  for (const { value, label } of sources) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = value.startsWith("comic:") ? "chip comic" : "chip";
    chip.dataset.source = value;
    chip.textContent = label;
    chip.addEventListener("click", () => {
      if (settings.source === value) return;
      settings.source = value;
      renderSources();
      chip.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
      reset();
    });
    els.sources.append(chip);
  }
  renderSources();
  els.allowNsfw.checked = settings.allowNsfw;
  els.allowNsfw.addEventListener("change", () => {
    settings.allowNsfw = els.allowNsfw.checked;
    reset();
  });
  els.next.addEventListener("click", next);
  els.prev.addEventListener("click", prev);
  els.fave.addEventListener("click", toggleFavourite);
  els.img.addEventListener("error", skipBroken);

  // Swipe left for next, right for previous (phones).
  const memeBox = document.getElementById("meme");
  let touchStart = null;
  memeBox.addEventListener("touchstart", (e) => {
    const t = e.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  memeBox.addEventListener("touchend", (e) => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    if (dx < 0) next();
    else prev();
  });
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
