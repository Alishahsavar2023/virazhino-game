(function () {
  const SEEN_KEY = "virazhino_seen_v7";
  const CACHE_KEY = "virazhino_part_cache_v7";

  function rand() {
    if (window.crypto && window.crypto.getRandomValues) {
      const a = new Uint32Array(1);
      window.crypto.getRandomValues(a);
      return a[0] / 4294967296;
    }
    return Math.random();
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function readSeenMap() {
    try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}"); }
    catch (_) { return {}; }
  }

  function writeSeenMap(map) {
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(map)); }
    catch (_) {}
  }

  function getSeenIds(bucket) {
    const map = readSeenMap();
    return Array.isArray(map[bucket]) ? map[bucket] : [];
  }

  function markSeen(bucket, ids) {
    const map = readSeenMap();
    const set = new Set(Array.isArray(map[bucket]) ? map[bucket] : []);
    ids.forEach((id) => set.add(id));
    map[bucket] = Array.from(set).slice(-4500);
    writeSeenMap(map);
  }

  function clearSeen(bucket) {
    const map = readSeenMap();
    map[bucket] = [];
    writeSeenMap(map);
  }

  function buildFallbackItems() {
    const bikes = ["موتور شهری ۱۵۰cc", "موتور نیکد ۲۵۰cc", "موتور ادونچر ۳۰۰cc", "موتور اسپرت ۶۰۰cc", "اسکوتر اتوماتیک"];
    const roads = ["ترافیک شهر", "اتوبان شبانه", "جاده کوهستانی", "مسیر شمال", "آسفالت خیس"];
    const tpls = [
      ["general", "easy", "بهترین زمان تنظیم باد لاستیک {bike} در {road} چیست؟", "وقتی لاستیک سرد است", ["بعد از گاز دادن", "زیر آفتاب ظهر", "پس از داغ شدن دیسک"], "معیار کارخانه لاستیک سرد است."],
      ["general", "medium", "مزیت ترمز موتور در {bike} روی {road} چیست؟", "کاهش داغ شدن دیسک و لنت", ["افزایش باد تایر", "حذف کلاه", "کاهش طول زنجیر"], "از پدیده Brake Fade جلوگیری می‌کند."],
      ["general", "hard", "در کلاچ‌تَرِ {bike}، روغن نامناسب چه اثری دارد؟", "لغزش و بکسوات صفحات کلاچ", ["افزایش گشتاور", "حذف فیلتر", "خنک شدن اگزوز"], "نیاز به استاندارد JASO MA/MA2 است."],
      ["parts", "easy", "برای زنجیرِ {bike} در {road} چه حلالی مناسب نیست؟", "بنزین یا تینر قوی", ["اسپری زنجیرشوی", "برس نرم", "دستمال تمیز"], "بنزین واشرهای زنجیر را خشک می‌کند."],
      ["parts", "medium", "اسفنجی شدن اهرم ترمز در {bike} نشانهٔ چیست؟", "هوا در مدار یا افت روغن", ["رنگ فلاپ", "باد عقب", "پیچ آینه"], "هوا در مدار هیدرولیک فشرده می‌شود."],
      ["parts", "hard", "نشتی کاسه‌نمد کمک‌فنر در {bike} چه اثری دارد؟", "افت میرایی و شیرجه جلو", ["افزایش شتاب", "تنظیم زنجیر", "بوق مداوم"], "کنترل نوسانات جلوبندی از بین می‌رود."],
      ["safety", "easy", "پس از ضربه به کلاه در {road} چه باید کرد؟", "بررسی و تعویض در صورت آسیب فوم", ["فقط عوض کردن ویزور", "چسب‌کاری", "استفاده عادی"], "فوم EPS پس از ضربه شدید افت می‌کند."],
      ["trivia", "medium", "پدیدهٔ Highside در {bike} یعنی چه؟", "پرتاب پس از بازگشت ناگهانی چسبندگی", ["تنظیم فرمان", "جک وسط", "سربالایی"], "برگشت ناگهانی اصطکاک تعادل را می‌زند."]
    ];
    const items = [];
    let c = 1;
    bikes.forEach((bike) => roads.forEach((road) => tpls.forEach(([cat, level, q, ans, wrongs, why]) => {
      items.push({ id: `fb-${c++}`, cat, level, q: q.replace("{bike}", bike).replace("{road}", road), options: [ans, ...wrongs], answer: 0, why });
    })));
    return items;
  }

  async function loadFeed(fallbackCategories) {
    const partNum = Math.floor(rand() * 4) + 1;
    const partUrl = `./bank_4000/questions-p${partNum}.json?v=7`;
    const manifestUrl = `./bank_4000/questions-manifest.json?v=7`;

    let categories = fallbackCategories;
    let totalCatalog = 0;

    try {
      const mRes = await fetch(manifestUrl, { cache: "no-store" });
      if (mRes.ok) {
        const mJson = await mRes.json();
        if (mJson?.categories) categories = mJson.categories;
        if (mJson?.total) totalCatalog = mJson.total;
      }
    } catch (_) {}

    try {
      const res = await fetch(partUrl, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.items) && json.items.length > 0) {
          localStorage.setItem(CACHE_KEY, JSON.stringify(json));
          return { version: "4000-part-" + partNum, categories, items: json.items, totalCatalog: totalCatalog || json.items.length };
        }
      }
    } catch (_) {}

    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (cached?.items?.length) return { version: "cached", categories, items: cached.items, totalCatalog: totalCatalog || cached.items.length };
    } catch (_) {}

    const items = buildFallbackItems();
    return { version: "fallback", categories, items, totalCatalog: items.length };
  }

  function randomizeOptions(q) {
    const indexed = q.options.map((text, origIdx) => ({ text, origIdx }));
    const shuf = shuffle(indexed);
    return { ...q, options: shuf.map((o) => o.text), answer: shuf.findIndex((o) => o.origIdx === q.answer) };
  }

  function pickQuestions({ feed, category, level, count = 6, excludeIds = [] }) {
    const bucket = `${category}::${level}`;
    const excluded = new Set(excludeIds);

    let pool = feed.items.filter((it) => (category === "mixed" ? true : it.cat === category) && it.level === level);
    if (pool.length < count) pool = feed.items.filter((it) => (category === "mixed" ? true : it.cat === category));

    const seen = new Set(getSeenIds(bucket));
    let candidates = shuffle(pool.filter((q) => !seen.has(q.id) && !excluded.has(q.id)));
    if (candidates.length < count) {
      clearSeen(bucket);
      candidates = shuffle(pool.filter((q) => !excluded.has(q.id)));
    }

    const chosen = candidates.slice(0, Math.min(count, candidates.length)).map(randomizeOptions);
    markSeen(bucket, chosen.map((q) => q.id));
    return { items: chosen, totalPoolSize: feed.totalCatalog || pool.length };
  }

  function replaceSingleQuestion({ feed, category, level, excludeIds = [] }) {
    const res = pickQuestions({ feed, category, level, count: 1, excludeIds });
    return res.items[0] || null;
  }

  window.VirazhinoQuizEngine = { loadFeed, pickQuestions, replaceSingleQuestion };
})();
