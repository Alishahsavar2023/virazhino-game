(function () {
  const SEEN_KEY = "virazhino_quiz_seen_v1";
  const CACHE_KEY = "virazhino_quiz_feed_cache_v1";

  function fisherYates(arr, seedOffset = 0) {
    const a = [...arr];
    let s = (Date.now() % 100000) + seedOffset * 9973;
    const rand = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getSeenIds() {
    try {
      return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
    } catch (_) {
      return [];
    }
  }

  function markSeen(ids) {
    const current = new Set(getSeenIds());
    ids.forEach((id) => current.add(id));
    const list = Array.from(current).slice(-400);
    localStorage.setItem(SEEN_KEY, JSON.stringify(list));
  }

  async function loadFeed(fallbackBank) {
    const feedUrl = "./questions-feed.json?t=" + Math.floor(Date.now() / (1000 * 60 * 30));
    try {
      const res = await fetch(feedUrl, { cache: "no-store" });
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

    const items = [];
    Object.entries(fallbackBank.questions || {}).forEach(([cat, levels]) => {
      Object.entries(levels || {}).forEach(([level, list]) => {
        list.forEach((q, idx) => items.push({ id: `${cat}-${level}-${idx}`, cat, level, ...q }));
      });
    });
    return { categories: fallbackBank.categories, items };
  }

  function pickNonRepeatingQuestions({ feed, category, level, count = 6, roundSeed = 1 }) {
    const seen = new Set(getSeenIds());
    let pool = feed.items.filter((item) => {
      const catOk = category === "mixed" ? true : item.cat === category;
      const lvlOk = item.level === level;
      return catOk && lvlOk;
    });

    if (pool.length < count) {
      pool = feed.items.filter((item) => (category === "mixed" ? true : item.cat === category));
    }

    const unseen = fisherYates(pool.filter((q) => !seen.has(q.id)), roundSeed);
    const seenPool = fisherYates(pool.filter((q) => seen.has(q.id)), roundSeed + 7);
    const combined = [...unseen, ...seenPool];

    if (unseen.length < count && pool.length > 0) {
      localStorage.setItem(SEEN_KEY, JSON.stringify([]));
    }

    const selected = combined.slice(0, Math.min(count, combined.length)).map((q) => {
      const indexed = q.options.map((text, origIdx) => ({ text, origIdx }));
      const shuffledOpts = fisherYates(indexed, roundSeed + q.id.length);
      return {
        ...q,
        options: shuffledOpts.map((o) => o.text),
        answer: shuffledOpts.findIndex((o) => o.origIdx === q.answer)
      };
    });

    markSeen(selected.map((q) => q.id));
    return selected;
  }

  window.VirazhinoQuizEngine = {
    loadFeed,
    pickNonRepeatingQuestions
  };
})();
