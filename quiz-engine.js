(function () {
  const SEEN_KEY = "virazhino_seen_bank_v1";
  const CACHE_KEY = "virazhino_bank_cache_v1";

  function rand() {
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return arr[0] / 4294967296;
    }
    return Math.random();
  }

  function shuffle(list) {
    const arr = Array.isArray(list) ? [...list] : [];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function readSeenMap() {
    try {
      const raw = localStorage.getItem(SEEN_KEY);
      const obj = raw ? JSON.parse(raw) : {};
      return typeof obj === "object" && obj !== null ? obj : {};
    } catch (_) {
      return {};
    }
  }

  function writeSeenMap(map) {
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(map));
    } catch (_) {}
  }

  function getSeenIds(bucket) {
    const map = readSeenMap();
    return Array.isArray(map[bucket]) ? map[bucket] : [];
  }

  function markSeen(bucket, ids) {
    const map = readSeenMap();
    const set = new Set(Array.isArray(map[bucket]) ? map[bucket] : []);
    (ids || []).forEach((id) => set.add(String(id)));
    map[bucket] = Array.from(set).slice(-4500);
    writeSeenMap(map);
  }

  function clearSeen(bucket) {
    const map = readSeenMap();
    map[bucket] = [];
    writeSeenMap(map);
  }

  function normalizeItem(raw, i) {
    if (!raw || typeof raw !== "object") return null;
    const opts = Array.isArray(raw.options) ? raw.options.filter(Boolean) : [];
    if (opts.length < 2) return null;
    const ans = Number.isInteger(raw.answer) && raw.answer >= 0 && raw.answer < opts.length ? raw.answer : 0;
    return {
      id: String(raw.id || `q-${i + 1}`),
      cat: String(raw.cat || "general"),
      level: ["easy", "medium", "hard"].includes(raw.level) ? raw.level : "easy",
      q: String(raw.q || "سوال بدون متن"),
      options: opts,
      answer: ans,
      why: String(raw.why || "بررسی فنی و ایمنی موتورسواری.")
    };
  }

  function buildFallbackBank() {
    const bikes = ["موتور شهری ۱۵۰cc", "نیکد ۲۵۰cc", "ادونچر ۳۰۰cc", "اسپرت ۶۰۰cc", "اسکوتر اتوماتیک"];
    const roads = ["ترافیک شهری", "بزرگراه شبانه", "جاده کوهستانی", "مسیر ساحلی", "آسفالت خیس"];
    const templates = [
      ["general", "easy", "بهترین زمان تنظیم باد لاستیک {bike} در {road} چیست؟", "وقتی لاستیک سرد است", ["بعد از گاز دادن", "زیر آفتاب ظهر", "پس از داغ شدن دیسک"], "معیار کارخانه همیشه دمای محیطی و لاستیک سرد است."],
      ["general", "medium", "مزیت استفاده متعادل از ترمز جلو و عقب در {bike} چیست؟", "کاهش داغ شدن دیسک و حفظ پایداری", ["افزایش باد تایر", "حذف کلاه ایمنی", "کاهش طول زنجیر"], "تقسیم بار ترمز از قفل شدن ناگهانی جلوگیری می‌کند."],
      ["general", "hard", "در کلاچ‌ترِ {bike}، روغن نامناسب چه اثری دارد؟", "لغزش و بکسوات صفحات کلاچ", ["افزایش گشتاور", "حذف فیلتر", "خنک شدن اگزوز"], "کلاچ‌تر به استاندارد اصطکاکی مناسب نیاز دارد."],
      ["parts", "easy", "برای تمیز کردن زنجیر {bike} در {road} چه حلالی مناسب نیست؟", "بنزین یا تینر قوی", ["اسپری زنجیرشوی", "برس نرم", "دستمال تمیز"], "بنزین اورینگ‌ها و واشرهای زنجیر را خشک و شکننده می‌کند."],
      ["parts", "medium", "اسفنجی شدن اهرم ترمز در {bike} نشانهٔ چیست؟", "هوا در مدار یا افت سطح روغن", ["رنگ فلاپ", "باد لاستیک عقب", "پیچ آینه"], "هوای محبوس در مدار هیدرولیک فشرده می‌شود."],
      ["parts", "hard", "نشتی کاسه‌نمد کمک‌فنر در {bike} چه اثری دارد؟", "افت میرایی و شیرجه شدید جلو", ["افزایش شتاب", "تنظیم زنجیر", "بوق مداوم"], "کنترل نوسانات جلوبندی در ترمزگیری افت می‌کند."],
      ["safety", "easy", "پس از ضربه شدید به کلاه در {road} چه باید کرد؟", "بررسی و تعویض در صورت آسیب فوم", ["فقط عوض کردن ویزور", "چسب‌کاری بدنه", "استفاده عادی"], "فوم ضربه‌گیر پس از ضربه شدید کارایی اولیه را از دست می‌دهد."],
      ["trivia", "medium", "پدیدهٔ Highside در {bike} یعنی چه؟", "پرتاب پس از بازگشت ناگهانی چسبندگی", ["تنظیم فرمان", "جک وسط", "سربالایی تند"], "بازگشت ناگهانی اصطکاک تعادل موتور را برهم می‌زند."]
    ];

    const items = [];
    let counter = 1;
    bikes.forEach((bike) => {
      roads.forEach((road) => {
        templates.forEach(([cat, level, q, rightOpt, wrongs, why]) => {
          items.push({
            id: `fb-${counter++}`,
            cat,
            level,
            q: q.replace("{bike}", bike).replace("{road}", road),
            options: [rightOpt, ...wrongs],
            answer: 0,
            why
          });
        });
      });
    });
    return items;
  }

  async function fetchJsonSafe(url) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 4500) : null;
    try {
      const res = await fetch(url, { cache: "no-store", signal: controller ? controller.signal : undefined });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function loadFeed(fallbackCategories) {
    let categories = fallbackCategories || {};
    let totalCatalog = 0;

    const manifest = await fetchJsonSafe("./bank_4000/questions-manifest.json");
    if (manifest && typeof manifest === "object") {
      if (manifest.categories) categories = manifest.categories;
      if (manifest.total) totalCatalog = Number(manifest.total) || 0;
    }

    const order = shuffle([1, 2, 3, 4]);
    for (const partNum of order) {
      const data = await fetchJsonSafe(`./bank_4000/questions-p${partNum}.json`);
      if (data && Array.isArray(data.items) && data.items.length > 0) {
        const clean = data.items.map(normalizeItem).filter(Boolean);
        if (clean.length > 0) {
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ items: clean.slice(0, 1000), totalCatalog }));
          } catch (_) {}
          return {
            version: `part-${partNum}`,
            categories,
            items: clean,
            totalCatalog: totalCatalog || clean.length
          };
        }
      }
    }

    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
        return {
          version: "cache",
          categories,
          items: cached.items,
          totalCatalog: cached.totalCatalog || cached.items.length
        };
      }
    } catch (_) {}

    const fallbackItems = buildFallbackBank();
    return {
      version: "local",
      categories,
      items: fallbackItems,
      totalCatalog: fallbackItems.length
    };
  }

  function randomizeOptions(q) {
    const indexed = q.options.map((text, origIdx) => ({ text, origIdx }));
    const shuf = shuffle(indexed);
    return {
      ...q,
      options: shuf.map((x) => x.text),
      answer: shuf.findIndex((x) => x.origIdx === q.answer)
    };
  }

  function pickQuestions({ feed, category, level, count = 6, excludeIds = [] }) {
    const items = Array.isArray(feed?.items) && feed.items.length ? feed.items : buildFallbackBank();
    const bucket = `${category}::${level}`;
    const excluded = new Set((excludeIds || []).map(String));

    let pool = items.filter((it) => (category === "mixed" ? true : it.cat === category) && it.level === level);
    if (pool.length < count) {
      pool = items.filter((it) => (category === "mixed" ? true : it.cat === category));
    }
    if (pool.length < count) {
      pool = items;
    }

    const seen = new Set(getSeenIds(bucket));
    let candidates = shuffle(pool.filter((q) => !seen.has(String(q.id)) && !excluded.has(String(q.id))));
    if (candidates.length < count) {
      clearSeen(bucket);
      candidates = shuffle(pool.filter((q) => !excluded.has(String(q.id))));
    }
    if (candidates.length < count) {
      candidates = shuffle(pool);
    }

    const chosen = candidates.slice(0, Math.min(count, candidates.length)).map(randomizeOptions);
    markSeen(bucket, chosen.map((q) => q.id));

    return {
      items: chosen,
      totalPoolSize: Number(feed?.totalCatalog) || pool.length
    };
  }

  function replaceSingleQuestion({ feed, category, level, excludeIds = [] }) {
    const res = pickQuestions({ feed, category, level, count: 1, excludeIds });
    return res.items[0] || null;
  }

  window.VirazhinoQuizEngine = {
    loadFeed,
    pickQuestions,
    replaceSingleQuestion
  };
})();
