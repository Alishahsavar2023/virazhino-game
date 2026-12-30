(function () {
  const SEEN_KEY = "virazhino_seen_v5";
  const CACHE_KEY = "virazhino_feed_cache_v5";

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

  function readSeen(bucketKey) {
    try {
      const all = JSON.parse(localStorage.getItem(SEEN_KEY) || "{}");
      return Array.isArray(all[bucketKey]) ? all[bucketKey] : [];
    } catch (_) {
      return [];
    }
  }

  function saveSeen(bucketKey, ids) {
    try {
      const all = JSON.parse(localStorage.getItem(SEEN_KEY) || "{}");
      const set = new Set(Array.isArray(all[bucketKey]) ? all[bucketKey] : []);
      ids.forEach((id) => set.add(id));
      all[bucketKey] = Array.from(set).slice(-1500);
      localStorage.setItem(SEEN_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  function resetSeenBucket(bucketKey) {
    try {
      const all = JSON.parse(localStorage.getItem(SEEN_KEY) || "{}");
      all[bucketKey] = [];
      localStorage.setItem(SEEN_KEY, JSON.stringify(all));
    } catch (_) {}
  }

  // استخر داخلی بسیار گسترده برای جلوگیری از تکرار حتی بدون اینترنت
  function buildMassiveBank() {
    const list = [];
    const bikes = ["موتور شهری", "موتور نیکد", "موتور ادونچر", "موتور اسپرت", "اسکوتر شهری", "موتور کراس", "موتور تورینگ"];
    const roads = ["ترافیک شهری", "اتوبان شبانه", "جاده کوهستانی", "مسیر شمال", "آسفالت خیس", "پیست تمرینی"];
    const chains = ["O-Ring", "X-Ring", "معمولی", "تقویت‌شده"];
    const oils = ["JASO MA", "JASO MA2", "10W-40 مخصوص موتور", "20W-50 مخصوص موتور"];

    const templates = [
      // عمومی
      {
        cat: "general", level: "easy",
        q: "در {road} با {bike}، بهترین زمان برای تنظیم فشار باد لاستیک چه موقع است؟",
        right: "وقتی لاستیک کاملاً سرد است",
        wrongs: ["بعد از ۳۰ دقیقه گاز دادن", "زیر آفتاب ظهر", "پس از داغ شدن دیسک‌ها"],
        why: "گرمای حرکت فشار باد را به‌صورت کاذب بالا می‌برد؛ معیار کارخانه لاستیک سرد است."
      },
      {
        cat: "general", level: "easy",
        q: "روی {road} با {bike}، در ترمزگیری اضطراری خشک بیشترین سهم توقف روی کدام ترمز است؟",
        right: "ترمز جلو (همراه با کمک کنترل‌شده ترمز عقب)",
        wrongs: ["فقط ترمز عقب تا قفل شود", "خلاص کردن دنده", "گرفتن کلاچ و بوق زدن"],
        why: "انتقال وزن به جلو در ترمزگیری، چسبندگی و قدرت توقف چرخ جلو را به شدت بالا می‌برد."
      },
      {
        cat: "general", level: "medium",
        q: "در {road} با {bike}، مزیت اصلی استفاده از ترمز موتور (دنده سبک‌تر) چیست؟",
        right: "جلوگیری از داغ شدن مفرط دیسک و لنت‌ها",
        wrongs: ["افزایش ناگهانی باد لاستیک", "بی‌نیازی از کلاه ایمنی", "کاهش طول زنجیر"],
        why: "استفاده از دنده مناسب در سرازیری از پدیده Brake Fade جلوگیری می‌کند."
      },
      {
        cat: "general", level: "medium",
        q: "هنگام عبور از پیچ با {bike} در {road}، چرا نگاه به نقطهٔ خروج پیچ ضروری است؟",
        right: "بدن و فرمان ناخودآگاه به دنبال مسیر نگاه حرکت می‌کنند",
        wrongs: ["فقط برای ظاهر بهتر", "باعث صفر شدن مصرف بنزین می‌شود", "نور بالا را خودکار روشن می‌کند"],
        why: "در موتورسواری، مسیر نگاه مستقیماً روی زاویه و پایداری عبور از پیچ اثر می‌گذارد."
      },
      {
        cat: "general", level: "hard",
        q: "در {bike} دارای کلاچ‌تَر، چرا باید از روغن دارای استاندارد {oil} استفاده کرد؟",
        right: "برای جلوگیری از لغزش و بکسوات صفحات کلاچ",
        wrongs: ["برای تغییر رنگ دود اگزوز", "برای سفت کردن فرمان", "برای حذف نیاز به فیلتر روغن"],
        why: "افزودنی‌های اصطکاک‌کاهِ روغن خودرو باعث بکسوات در کلاچ‌های تر می‌شوند."
      },
      {
        cat: "general", level: "hard",
        q: "علت فنیِ پدیدهٔ Brake Fade روی {bike} در سرازیری‌های {road} چیست؟",
        right: "جوش آمدن روغن ترمز کهنه یا افت اصطکاک لنتِ بیش‌ازحد داغ",
        wrongs: ["سرد ماندن بیش از حد دیسک", "تنظیم نبودن آینه", "کم بودن بنزین در باک"],
        why: "روغن ترمز رطوبت جذب می‌کند و در حرارت بالا بخار تولید کرده و فشار را افت می‌دهد."
      },

      // دانستنی‌ها
      {
        cat: "trivia", level: "easy",
        q: "چرا در فرهنگ موتورسواران، پایین گرفتن دست چپ هنگام عبور از روبه‌رو رایج است؟",
        right: "نشانه احترام و همبستگی بین هم‌مسیرها",
        wrongs: ["درخواست بنزین فوری", "اعلام پنچری", "اخطار خرابی چراغ"],
        why: "این حرکت یکی از معروف‌ترین نمادهای رفاقت در فرهنگ موتورسواری جهان است."
      },
      {
        cat: "trivia", level: "medium",
        q: "در دنیای موتورسواری و پیست، اصطلاح Highside چه وضعیتی را توصیف می‌کند؟",
        right: "پرتاب شدن راکب پس از بازگشت ناگهانی چسبندگی چرخ عقب",
        wrongs: ["تنظیم ارتفاع فرمان", "سواری روی جک وسط", "پارک در سربالایی"],
        why: "وقتی چرخ عقب سر می‌خورد و ناگهان دوباره می‌گیرد، انرژی آزادشده راکب را پرتاب می‌کند."
      },
      {
        cat: "trivia", level: "hard",
        q: "در مهندسی موتورسیکلت‌های مسابقه‌ای، هدف اصلی بالچه‌های آیرودینامیک (Winglets) چیست؟",
        right: "تولید داون‌فورس و پایداری چرخ جلو در سرعت‌های بالا",
        wrongs: ["کاهش صدای اگزوز", "افزایش ظرفیت باک", "خنک کردن زنجیر عقب"],
        why: "نیروی رو‌به‌پایین باعث کاهش ویلینگ ناخواسته و کنترل بهتر در ترمزگیری شدید می‌شود."
      },

      // قطعات و بدنه
      {
        cat: "parts", level: "easy",
        q: "برای تمیز کردن زنجیرِ {chain} روی {bike}، کدام ماده می‌تواند آسیب‌زا باشد؟",
        right: "بنزین یا حلال‌های خورنده قوی",
        wrongs: ["اسپری زنجیرشوی استاندارد", "برس نرم مخصوص", "دستمال میکروفایبر"],
        why: "بنزین و تینر به واشرهای لاستیکی و گریس داخلی زنجیر آسیب می‌زنند."
      },
      {
        cat: "parts", level: "medium",
        q: "اگر روی {bike} بعد از تعویض لنت اهرم ترمز اسفنجی و نرم باشد، اولین بررسی چیست؟",
        right: "وجود هوا در مدار هیدرولیک یا سطح پایین روغن ترمز",
        wrongs: ["رنگ فلاپ جلو", "باد لاستیک عقب", "سفتی پیچ آینه"],
        why: "هوا در مدار ترمز فشرده می‌شود و حسِ سفت و دقیق ترمز را از بین می‌برد."
      },
      {
        cat: "parts", level: "hard",
        q: "نشتی کاسه‌نمد کمک‌فنر جلو روی {bike} در مسیر {road} چه خطری ایجاد می‌کند؟",
        right: "افت میرایی، شیرجه شدید جلو و کاهش کنترل فرمان",
        wrongs: ["افزایش شتاب اولیه", "تنظیم خودکار زنجیر", "روشن ماندن دائم بوق"],
        why: "خروج روغن کمک‌فنر کنترل نوسانات فنربندی را مختل کرده و خطر سقوط را بالا می‌برد."
      },

      // ایمنی و تجهیزات
      {
        cat: "safety", level: "easy",
        q: "پس از ضربهٔ شدید به کلاه ایمنی در {road}، حتی بدون ترک ظاهری چه تصمیمی درست است؟",
        right: "بررسی و تعویض کلاه به دلیل آسیب احتمالی فوم EPS",
        wrongs: ["فقط عوض کردن ویزور", "چسب‌کاری از داخل", "استفاده بدون نگرانی"],
        why: "لایه فوم داخلی جذب ضربه یک‌بار مصرف است و پس از ضربه شدید خاصیتش افت می‌کند."
      },
      {
        cat: "safety", level: "medium",
        q: "مزیت اصلی استاندارد ECE 22.06 در کلاه‌های ایمنی جدید چیست؟",
        right: "آزمون‌های سخت‌گیرانه‌تر ضربه خطی و چرخشی در نقاط بیشتر",
        wrongs: ["فقط سبک‌تر بودن وزن", "داشتن چراغ RGB", "ضدآب بودن باک"],
        why: "این استاندارد برای پوشش واقعی‌تر حوادث مدرن طراحی شده است."
      },
      {
        cat: "safety", level: "hard",
        q: "فناوری‌هایی مثل MIPS در کلاه ایمنی دقیقاً برای کاهش کدام نیرو ساخته شده‌اند؟",
        right: "گشتاور و نیروی چرخشی وارد به مغز در ضربات زاویه‌دار",
        wrongs: ["فشار باد در اتوبان", "دمای موتور در ترافیک", "استهلاک لاستیک جلو"],
        why: "لایه لغزنده میانی به پوسته اجازه حرکت میلی‌متری می‌دهد تا ضربه چرخشی کم شود."
      }
    ];

    let id = 1;
    templates.forEach((tpl) => {
      bikes.forEach((bike, bi) => {
        roads.slice(0, 3).forEach((road, ri) => {
          const chain = chains[(bi + ri + id) % chains.length];
          const oil = oils[(bi + ri + id) % oils.length];
          const q = tpl.q
            .replace("{bike}", bike)
            .replace("{road}", road)
            .replace("{chain}", chain)
            .replace("{oil}", oil);
          list.push({
            id: `v5-${tpl.cat}-${tpl.level}-${id++}`,
            cat: tpl.cat,
            level: tpl.level,
            q,
            options: [tpl.right, ...tpl.wrongs],
            answer: 0,
            why: tpl.why
          });
        });
      });
    });

    return list;
  }

  async function loadFeed(fallbackCategories) {
    const cacheBucket = Math.floor(Date.now() / (1000 * 60 * 10));
    let remote = null;
    try {
      const res = await fetch(`./questions-feed.json?t=${cacheBucket}`, { cache: "no-store" });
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
    buildMassiveBank().forEach((it) => { if (!map.has(it.id)) map.set(it.id, it); });

    return {
      version: remote?.version || "v5-ultra",
      categories: remote?.categories || fallbackCategories,
      items: Array.from(map.values())
    };
  }

  function pickQuestions({ feed, category, level, count = 6 }) {
    const bucketKey = `${category}::${level}`;
    let pool = feed.items.filter((it) => (category === "mixed" ? true : it.cat === category) && it.level === level);
    if (pool.length < count) {
      pool = feed.items.filter((it) => (category === "mixed" ? true : it.cat === category));
    }

    let seenSet = new Set(readSeen(bucketKey));
    let unseen = shuffle(pool.filter((q) => !seenSet.has(q.id)));

    if (unseen.length < count) {
      resetSeenBucket(bucketKey);
      unseen = shuffle(pool);
    }

    const picked = unseen.slice(0, Math.min(count, unseen.length)).map((q) => {
      const indexed = q.options.map((text, origIdx) => ({ text, origIdx }));
      const shuf = shuffle(indexed);
      return {
        ...q,
        options: shuf.map((o) => o.text),
        answer: shuf.findIndex((o) => o.origIdx === q.answer)
      };
    });

    saveSeen(bucketKey, picked.map((q) => q.id));
    return { items: picked, totalPoolSize: pool.length };
  }

  window.VirazhinoQuizEngine = { loadFeed, pickQuestions };
})();
