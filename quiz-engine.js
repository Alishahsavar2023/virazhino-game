(function () {
  const SEEN_KEY = "virazhino_quiz_seen_v4";
  const CACHE_KEY = "virazhino_quiz_feed_cache_v4";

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
    localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(cur).slice(-1200)));
  }

  function buildProceduralPool() {
    const generated = [];
    const scenarios = [
      {
        cat: "parts", level: "easy",
        q: "در سرویس دوره‌ای زنجیرِ {chainType} روی {bikeType}، کدام کار کاملاً اشتباه است؟",
        right: "شست‌وشو با بنزین یا تینر قوی",
        wrongs: ["استفاده از اسپری زنجیرشوی", "برس‌کشی نرم پس از خشک شدن", "روغن‌کاری پس از سواری کوتاه"],
        why: "بنزین و حلال‌های تند واشرهای زنجیر را خشک کرده و عمر آن را کوتاه می‌کنند."
      },
      {
        cat: "general", level: "easy",
        q: "قبل از حرکت با {bikeType} در مسیر {route}، فشار باد لاستیک را چه زمانی تنظیم کنیم؟",
        right: "وقتی لاستیک کاملاً سرد است",
        wrongs: ["بعد از ۳۰ دقیقه گاز دادن", "زیر آفتاب داغ ظهر", "پس از داغ شدن دیسک‌ها"],
        why: "گرمای حرکت فشار باد را به‌صورت کاذب بالا می‌برد؛ معیار دقیق لاستیک سرد است."
      },
      {
        cat: "general", level: "medium",
        q: "در {route} با {bikeType}، اگر در سرازیری طولانی فقط از ترمز عقب استفاده شود چه می‌شود؟",
        right: "داغ شدن سریع ترمز و افت توان توقف",
        wrongs: ["افزایش چسبندگی جلو", "کاهش استهلاک لنت عقب", "شارژ سریع‌تر باتری"],
        why: "تکیه بیش از حد به یک ترمز در سرازیری باعث داغ شدن و کاهش کارایی آن می‌شود."
      },
      {
        cat: "parts", level: "medium",
        q: "اگر پس از تعویض لنت روی {bikeType} اهرم ترمز اسفنجی باشد، چه احتمالی قوی‌تر است؟",
        right: "وجود هوا در مدار یا افت سطح روغن ترمز",
        wrongs: ["بالا بودن کیفیت لنت", "تمیز بودن بیش از حد دیسک", "تنظیم بودن آینه‌ها"],
        why: "هوای داخل مدار هیدرولیک فشرده می‌شود و انتقال فشار را مختل می‌کند."
      },
      {
        cat: "safety", level: "medium",
        q: "در انتخاب کلاه برای {route}، تفاوت اصلی کلاه استاندارد با کلاه متفرقه چیست؟",
        right: "تست‌های ضربه، جذب انرژی و پایداری بند",
        wrongs: ["فقط براق بودن رنگ پوسته", "داشتن برچسب فانتزی", "وزن بیشتر بدون تهویه"],
        why: "استانداردهای واقعی مثل ECE و DOT روی جذب ضربه و ماندن کلاه روی سر تمرکز دارند."
      },
      {
        cat: "general", level: "hard",
        q: "در موتورهای کلاچ‌تَر مثل {bikeType}، ریختن روغن خودروی کم‌اصطکاک چه پیامدی دارد؟",
        right: "لغزش صفحات کلاچ و افت انتقال نیرو",
        wrongs: ["افزایش گشتاور واقعی", "حذف نیاز به فیلتر روغن", "خنک شدن دائمی اگزوز"],
        why: "افزودنی‌های اصطکاک‌کاهِ خودرو مانع قفل شدن کامل صفحات کلاچِ تر می‌شوند."
      },
      {
        cat: "parts", level: "hard",
        q: "در {bikeType}، نشتی کاسه‌نمد کمک‌فنر جلو در هنگام ترمز چه رفتاری ایجاد می‌کند؟",
        right: "شیرجه زدن شدید جلو و ناپایداری در پیچ",
        wrongs: ["سفت شدن فرمان به نفع ایمنی", "کاهش فاصله توقف", "افزایش عمر تایر"],
        why: "خروج روغن میرایی را از بین می‌برد و کنترل نوسانات را سخت می‌کند."
      },
      {
        cat: "trivia", level: "hard",
        q: "در مهندسی موتورسیکلت، هدف اصلی استفاده از {techTerm} در {bikeType} چیست؟",
        right: "بهبود پایداری، کنترل یا انتقال قدرت در شرایط سخت",
        wrongs: ["افزایش وزن بی‌دلیل", "حذف سیستم ترمز", "کاهش دید راکب"],
        why: "فناوری‌های مدرن برای حفظ تعادل و ایمنی در شتاب و ترمز طراحی می‌شوند."
      }
    ];

    const chainTypes = ["O-Ring", "X-Ring", "تقویت‌شده"];
    const bikeTypes = ["موتور شهری", "موتور نیکد", "موتور ادونچر", "موتور اسپرت", "اسکوتر حجیم"];
    const routes = ["مسیر شمال", "اتوبان شبانه", "پیست تمرینی", "ترافیک شهری"];
    const techTerms = ["ABS چندمرحله‌ای", "سیستم تعلیق قابل تنظیم", "کنترل کشش (TCS)", "کلاچ لغزنده"];

    let idCounter = 1;
    scenarios.forEach((sc) => {
      chainTypes.forEach((chainType) => {
        bikeTypes.slice(0, 3).forEach((bikeType, idx) => {
          const route = routes[(idCounter + idx) % routes.length];
          const techTerm = techTerms[(idCounter + idx) % techTerms.length];
          const qText = sc.q
            .replace("{chainType}", chainType)
            .replace("{bikeType}", bikeType)
            .replace("{route}", route)
            .replace("{techTerm}", techTerm);
          const options = [sc.right, ...sc.wrongs];
          generated.push({
            id: `gen-${sc.cat}-${sc.level}-${idCounter++}`,
            cat: sc.cat,
            level: sc.level,
            q: qText,
            options,
            answer: 0,
            why: sc.why
          });
        });
      });
    });
    return generated;
  }

  async function loadFeed(fallbackBank) {
    const bucket = Math.floor(Date.now() / (1000 * 60 * 5));
    let base = fallbackBank;
    try {
      const res = await fetch(`./questions-feed.json?t=${bucket}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.items) && json.items.length > 0) {
          localStorage.setItem(CACHE_KEY, JSON.stringify(json));
          base = json;
        }
      }
    } catch (_) {
      try {
        const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
        if (cached?.items?.length) base = cached;
      } catch (_) {}
    }

    const mergedMap = new Map();
    (base.items || []).forEach((it) => mergedMap.set(it.id, it));
    buildProceduralPool().forEach((it) => { if (!mergedMap.has(it.id)) mergedMap.set(it.id, it); });

    return {
      version: base.version || "pro-max",
      categories: base.categories || fallbackBank.categories,
      items: Array.from(mergedMap.values())
    };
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
