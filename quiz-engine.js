(function () {
  const SEEN_KEY = "virazhino_quiz_seen_v2";
  const CACHE_KEY = "virazhino_quiz_feed_cache_v2";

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
    try {
      return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]");
    } catch (_) {
      return [];
    }
  }

  function markSeen(ids) {
    const current = new Set(getSeenIds());
    ids.forEach((id) => current.add(id));
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(current).slice(-500)));
  }

  async function loadFeed(fallbackBank) {
    const cacheBucket = Math.floor(Date.now() / (1000 * 60 * 15));
    const feedUrl = `./questions-feed.json?t=${cacheBucket}`;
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

  function pickNonRepeatingQuestions({ feed, category, level, count = 6 }) {
    const seen = new Set(getSeenIds());
    let pool = feed.items.filter((item) => {
      const catOk = category === "mixed" ? true : item.cat === category;
      const lvlOk = item.level === level;
      return catOk && lvlOk;
    });

    if (pool.length < count) {
      pool = feed.items.filter((item) => (category === "mixed" ? true : item.cat === category));
    }

    let unseen = fisherYates(pool.filter((q) => !seen.has(q.id)));
    if (unseen.length < count) {
      localStorage.setItem(SEEN_KEY, JSON.stringify([]));
      unseen = fisherYates(pool);
    }

    const selected = unseen.slice(0, Math.min(count, unseen.length)).map((q) => {
      const indexed = q.options.map((text, origIdx) => ({ text, origIdx }));
      const shuffledOpts = fisherYates(indexed);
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
