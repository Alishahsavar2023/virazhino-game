(function () {
  const SEEN_KEY = "virazhino_quiz_seen_v3";
  const CACHE_KEY = "virazhino_quiz_feed_cache_v3";

  function secureRandom() {
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return buf[0] / 4294967296;
    }
    return Math.random();
  }

  function fisherYates(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(secureRandom() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getSeenIds() {
    try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"); }
    catch (_) { return []; }
  }

  function markSeen(ids) {
    const cur = new Set(getSeenIds());
    ids.forEach((id) => cur.add(id));
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(cur).slice(-600)));
  }

  async function loadFeed(fallbackBank) {
    const bucket = Math.floor(Date.now() / (1000 * 60 * 10));
    try {
      const res = await fetch(`./questions-feed.json?t=${bucket}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.items) && json.items.length > 0) {
          localStorage.setItem(CACHE_KEY, JSON.stringify(json));
          return json;
        }
      }
    } catch (_) {}

    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (cached?.items?.length) return cached;
    } catch (_) {}

    return fallbackBank;
  }

  function pickNonRepeatingQuestions({ feed, category, level, count = 6 }) {
    const seen = new Set(getSeenIds());
    let pool = feed.items.filter((item) => (category === "mixed" ? true : item.cat === category) && item.level === level);
    if (pool.length < count) pool = feed.items.filter((item) => (category === "mixed" ? true : item.cat === category));

    let unseen = fisherYates(pool.filter((q) => !seen.has(q.id)));
    if (unseen.length < count) {
      localStorage.setItem(SEEN_KEY, JSON.stringify([]));
      unseen = fisherYates(pool);
    }

    const selected = unseen.slice(0, Math.min(count, unseen.length)).map((q) => {
      const indexed = q.options.map((text, origIdx) => ({ text, origIdx }));
      const shuf = fisherYates(indexed);
      return { ...q, options: shuf.map((o) => o.text), answer: shuf.findIndex((o) => o.origIdx === q.answer) };
    });

    markSeen(selected.map((q) => q.id));
    return selected;
  }

  window.VirazhinoQuizEngine = { loadFeed, pickNonRepeatingQuestions };
})();
