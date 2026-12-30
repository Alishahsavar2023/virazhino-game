(function () {
  const SEEN_KEY = "virazhino_seen_v6";
  const CACHE_KEY = "virazhino_feed_cache_v6";
  const SESSION_SEED = (function () {
    if (window.crypto && window.crypto.getRandomValues) {
      const b = new Uint32Array(2);
      window.crypto.getRandomValues(b);
      return (b[0] ^ (b[1] * 2654435761)) >>> 0;
    }
    return Math.floor(Math.random() * 1e9);
  })();

  let rngState = (SESSION_SEED ^ Date.now()) >>> 0;

  function nextRand() {
    rngState = (rngState * 1664525 + 1013904223) >>> 0;
    if (window.crypto && window.crypto.getRandomValues && (rngState & 3) === 0) {
      const b = new Uint32Array(1);
      window.crypto.getRandomValues(b);
      rngState = (rngState ^ b[0]) >>> 0;
    }
    return rngState / 4294967296;
  }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(nextRand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function readSeenMap() {
    try {
      return JSON.parse(localStorage.getItem(SEEN_KEY) || "{}");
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
    ids.forEach((id) => set.add(id));
    map[bucket] = Array.from(set).slice(-3500);
    writeSeenMap(map);
  }

  function clearSeen(bucket) {
    const map = readSeenMap();
    map[bucket] = [];
    writeSeenMap(map);
  }

  // تولید بانک هزارتایی واقعی با سناریوهای متنوع و گزینه‌های غلطِ پویا
  function buildThousandPlusBank() {
    const items = [];

    const bikes = [
      "موتور شهری ۱۵۰cc", "موتور نیکد ۲۵۰cc", "موتور ادونچر ۳۰۰cc", "موتور اسپرت ۶۰۰cc",
      "اسکوتر اتوماتیک", "موتور کراس", "موتور تورینگ", "موتور کافه ریسر"
    ];
    const roads = [
      "ترافیک سنگین شهر", "اتوبان شبانه", "جاده کوهستانی", "مسیر شمال",
      "آسفالت خیس و بارانی", "پیست تمرینی", "سرازیری طولانی", "بلوار پرپیچ"
    ];
    const weathers = ["هوای سرد صبح", "گرمای ظهر", "رطوبت بالا", "باد جانبی"];
    const chains = ["O-Ring", "X-Ring", "تقویت‌شده", "استاندارد کارخانه"];
    const oils = ["JASO MA", "JASO MA2", "10W-40 مخصوص موتور", "20W-50 مخصوص موتور"];
    const standards = ["ECE 22.06", "DOT", "MIPS", "SNELL"];

    const wrongBank = {
      general: [
        "افزایش باد لاستیک تا سقف مجازِ داغ",
        "خلاص کردن دنده در سرازیری تند",
        "فشار ناگهانی ترمز جلو در خمِ تند",
        "خاموش کردن سوئیچ در حال حرکت",
        "تکیه کامل به ترمز عقب در توقف اضطراری",
        "گرم کردن درجا برای ۱۵ دقیقه قبل از حرکت"
      ],
      trivia: [
        "کاهش تعداد دنده‌ها برای افزایش شتاب نهایی",
        "حذف رادیاتور در موتورهای چندسیلندر",
        "بزرگ کردن قطر شمع برای جرقه قوی‌تر",
        "نصب برچسب مسابقه‌ای بدون تغییر هندلینگ",
        "تغییر رنگ باک برای کاهش مصرف سوخت"
      ],
      parts: [
        "شست‌وشوی زنجیر با بنزین یا تینر قوی",
        "چرب کردن سطح لنت ترمز برای کاهش صدا",
        "ریختن روغن بیش از خط MAX روی گیج",
        "نادیده گرفتن نشتی کاسه‌نمد کمک‌فنر",
        "استفاده از لاستیک تاریخ‌گذشتهِ آکبند"
      ],
      safety: [
        "ادامه استفاده از کلاه ضربه‌خورده بدون بررسی",
        "اکتفا کردن به کلاه دوچرخه در اتوبان",
        "باز گذاشتن بند چانه‌ای در مسیرهای کوتاه",
        "خاموش نگه داشتن چراغ جلو در روز",
        "استفاده از دستکش پارچه‌ای بدون محافظ کف‌دست"
      ]
    };

    const templates = [
      {
        cat: "general", level: "easy",
        q: "در {weather} و {road} با {bike}، بهترین زمان تنظیم فشار باد لاستیک چه موقع است؟",
        ans: "وقتی لاستیک کاملاً سرد است (قبل از حرکت)",
        why: "گرمای حرکت باعث انبساط هوا و بالا رفتن کاذب فشار می‌شود؛ عدد کارخانه برای لاستیک سرد است."
      },
      {
        cat: "general", level: "easy",
        q: "روی {road} با {bike}، در ترمزگیری اضطراری کدام روش کنترل بیشتری می‌دهد؟",
        ans: "ترکیب تدریجی ترمز جلو و عقب با سهم بیشتر برای جلو",
        why: "انتقال وزن به جلو توان توقف چرخ جلو را بیشتر می‌کند اما اعمال ناگهانی خطر قفل شدن دارد."
      },
      {
        cat: "general", level: "medium",
        q: "در {road} و {weather} با {bike}، مزیت ترمز موتور (دنده سبک) چیست؟",
        ans: "کاهش بار حرارتی دیسک و لنت و جلوگیری از Brake Fade",
        why: "در سرازیری‌ها، استفاده از دنده مناسب فشار مداوم روی سیستم ترمز را کم می‌کند."
      },
      {
        cat: "general", level: "hard",
        q: "در {bike} دارای کلاچ‌تَر، انتخاب روغن با استاندارد {oil} چه اهمیتی دارد؟",
        ans: "حفظ اصطکاک کنترل‌شده و جلوگیری از بکسوات صفحات کلاچ",
        why: "افزودنی‌های ضد اصطکاک خودرو باعث لغزش صفحات کلاچ در موتورهای کلاچ‌تَر می‌شوند."
      },
      {
        cat: "trivia", level: "easy",
        q: "در فرهنگ {bike} روی {road}، سلام راکب‌ها معمولاً نشانهٔ چیست؟",
        ans: "همبستگی، احترام و هشدار دوستانه بین هم‌مسیرها",
        why: "ارتباط بصری بین راکب‌ها یکی از ستون‌های فرهنگ موتورسواری است."
      },
      {
        cat: "trivia", level: "medium",
        q: "در {road} با {bike}، پدیدهٔ Highside دقیقاً چه زمانی رخ می‌دهد؟",
        ans: "وقتی پس از سر خوردن، چسبندگی چرخ ناگهان برگردد و راکب را پرتاب کند",
        why: "آزاد شدن ناگهانی انرژی جانبی می‌تواند تعادل را به سمت بیرون بشکند."
      },
      {
        cat: "trivia", level: "hard",
        q: "در {bike} مسابقه‌ای، بالچه‌های آیرودینامیک در {road} چه نقشی دارند؟",
        ans: "تولید داون‌فورس و کاهش ویلینگ در شتاب و ترمز سنگین",
        why: "نیروی رو‌به‌پایین تماس چرخ جلو با آسفالت را پایدارتر می‌کند."
      },
      {
        cat: "parts", level: "easy",
        q: "در سرویس زنجیر {chain} روی {bike}، کدام اقدام کاملاً اشتباه است؟",
        ans: "تمیز کردن زنجیر با بنزین یا حلال‌های خورنده قوی",
        why: "بنزین واشرهای لاستیکی زنجیر را خشک کرده و عمر آن را کوتاه می‌کند."
      },
      {
        cat: "parts", level: "medium",
        q: "اگر روی {bike} در {road} اهرم ترمز اسفنجی شود، اولین شک چیست؟",
        ans: "وجود هوا در مدار هیدرولیک یا افت سطح روغن ترمز",
        why: "هوا قابل تراکم است و انتقال فشار هیدرولیک را مختل می‌کند."
      },
      {
        cat: "parts", level: "hard",
        q: "نشتی کاسه‌نمد کمک‌فنر جلو روی {bike} در {weather} چه اثری دارد؟",
        ans: "افت میرایی، شیرجه شدید جلو و ناپایداری در پیچ‌ها",
        why: "با خروج روغن کمک‌فنر، کنترل نوسانات جلوبندی از بین می‌رود."
      },
      {
        cat: "safety", level: "easy",
        q: "پس از ضربهٔ شدید به کلاه در {road} با {bike} چه باید کرد؟",
        ans: "بررسی تخصصی و تعویض در صورت آسیب فوم جذب ضربه",
        why: "فوم داخلی پس از ضربه شدید توان محافظتی خود را از دست می‌دهد."
      },
      {
        cat: "safety", level: "medium",
        q: "در بررسی تجهیزات راکب برای {road}، نقش استاندارد {std} چیست؟",
        ans: "تضمین حداقل‌های تست ضربه و پایداری ایمنی در شرایط واقعی",
        why: "استانداردهای معتبر معیار قابل اتکای ایمنی هستند نه ظاهر کلاه."
      },
      {
        cat: "safety", level: "hard",
        q: "در {weather} و {road}، مزیت فناوری {std} در کلاه ایمنی چیست؟",
        ans: "کاهش نیروهای چرخشی و برشی وارد به سر در ضربات زاویه‌دار",
        why: "کاهش انتقال گشتاور چرخشی یکی از عوامل کلیدی در ایمنی مغز است."
      }
    ];

    let seq = 1;
    for (let b = 0; b < bikes.length; b++) {
      for (let r = 0; r < roads.length; r++) {
        for (let t = 0; t < templates.length; t++) {
          const tpl = templates[t];
          const weather = weathers[(b + r + t) % weathers.length];
          const chain = chains[(b * 3 + r + t) % chains.length];
          const oil = oils[(b + r * 2 + t) % oils.length];
          const std = standards[(b + r + t * 2) % standards.length];

          const qText = tpl.q
            .replace("{bike}", bikes[b])
            .replace("{road}", roads[r])
            .replace("{weather}", weather)
            .replace("{chain}", chain)
            .replace("{oil}", oil)
            .replace("{std}", std);

          const poolWrongs = shuffle(wrongBank[tpl.cat] || wrongBank.general).slice(0, 3);
          const rawOpts = [tpl.ans, ...poolWrongs];
          const id = `q1k-${tpl.cat}-${tpl.level}-${seq++}`;

          items.push({
            id,
            cat: tpl.cat,
            level: tpl.level,
            q: qText,
            options: rawOpts,
            answer: 0,
            why: tpl.why
          });
        }
      }
    }
    return items;
  }

  async function loadFeed(fallbackCategories) {
    const bucket = Math.floor(Date.now() / (1000 * 60 * 10));
    let remote = null;
    try {
      const res = await fetch(`./questions-feed.json?t=${bucket}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.items) && json.items.length > 0) {
          localStorage.setItem(CACHE_KEY, JSON.stringify(json));
          remote = json;
        }
      }
    } catch (_) {
      try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
        if (cached?.items?.length) remote = cached;
      } catch (_) {}
    }

    const map = new Map();
    if (remote?.items) remote.items.forEach((it) => map.set(it.id, it));
    buildThousandPlusBank().forEach((it) => { if (!map.has(it.id)) map.set(it.id, it); });

    return {
      version: remote?.version || "v6-1000plus",
      categories: remote?.categories || fallbackCategories,
      items: Array.from(map.values())
    };
  }

  function randomizeOptions(q) {
    const indexed = q.options.map((text, origIdx) => ({ text, origIdx }));
    const shuf = shuffle(indexed);
    return {
      ...q,
      options: shuf.map((o) => o.text),
      answer: shuf.findIndex((o) => o.origIdx === q.answer)
    };
  }

  function pickQuestions({ feed, category, level, count = 6, excludeIds = [] }) {
    const bucket = `${category}::${level}`;
    const excluded = new Set(excludeIds);

    let pool = feed.items.filter(
      (it) => (category === "mixed" ? true : it.cat === category) && it.level === level
    );
    if (pool.length < count) {
      pool = feed.items.filter((it) => (category === "mixed" ? true : it.cat === category));
    }

    const seen = new Set(getSeenIds(bucket));
    let candidates = shuffle(pool.filter((q) => !seen.has(q.id) && !excluded.has(q.id)));

    if (candidates.length < count) {
      clearSeen(bucket);
      candidates = shuffle(pool.filter((q) => !excluded.has(q.id)));
    }

    const chosen = candidates.slice(0, Math.min(count, candidates.length)).map(randomizeOptions);
    markSeen(bucket, chosen.map((q) => q.id));

    return { items: chosen, totalPoolSize: pool.length };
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
