(function () {
  const SEEN_KEY = "virazhino_seen_bank_v3";
  const CACHE_KEY = "virazhino_bank_cache_v3";
  const RECENT_STRUCT_KEY = "virazhino_recent_struct_v3";
  const RECENT_TOPICS_KEY = "virazhino_recent_topics_v3";
  const RECENT_FPS_KEY = "virazhino_recent_fps_v3";
  const PLAYER_SALT_KEY = "virazhino_player_salt_v3";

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

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {}
  }

  function getPlayerSalt() {
    try {
      const hub = window.VirazhinoHub;
      if (hub && typeof hub.getPlayerId === "function") {
        const pid = hub.getPlayerId();
        if (pid) return String(pid);
      }
    } catch (_) {}

    try {
      let salt = localStorage.getItem(PLAYER_SALT_KEY);
      if (!salt) {
        salt = "vz_" + Date.now().toString(36) + "_" + Math.floor(rand() * 1e9).toString(36);
        localStorage.setItem(PLAYER_SALT_KEY, salt);
      }
      return salt;
    } catch (_) {
      return "vz_session";
    }
  }

  function normalizeText(str) {
    return String(str || "")
      .replace(/[\u200c\u200f\u202a-\u202e]/g, " ")
      .replace(/[؟?!.,،؛:()«»"'`\-–—]/g, " ")
      .replace(/ي/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  const STOP_WORDS = new Set([
    "در", "از", "به", "با", "که", "این", "آن", "یک", "چه", "چیست", "کدام", "است",
    "دارد", "می", "شود", "برای", "روی", "بین", "یا", "و", "تا", "هم", "اگر", "چرا",
    "موتور", "موتورسیکلت", "گزینه", "مورد", "اصلی", "باعث", "نقش", "مزیت", "اثر"
  ]);

  function getKeywordsSet(text) {
    const tokens = normalizeText(text).split(" ");
    const out = new Set();
    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.length >= 3 && !STOP_WORDS.has(t)) out.add(t);
    }
    return out;
  }

  function jaccardSimilarity(setA, setB) {
    if (!setA.size || !setB.size) return 0;
    let inter = 0;
    setA.forEach((v) => { if (setB.has(v)) inter++; });
    const union = setA.size + setB.size - inter;
    return union > 0 ? inter / union : 0;
  }

  function getFingerprint(text) {
    const kw = Array.from(getKeywordsSet(text)).sort();
    return kw.slice(0, 8).join("|") || normalizeText(text).slice(0, 36);
  }

  function getBucketKey(category, level) {
    return `${getPlayerSalt()}::${category}::${level}`;
  }

  function getSeenIds(bucket) {
    const map = readJson(SEEN_KEY, {});
    return map && Array.isArray(map[bucket]) ? map[bucket] : [];
  }

  function markSeen(bucket, ids) {
    const map = readJson(SEEN_KEY, {});
    const safeMap = map && typeof map === "object" ? map : {};
    const set = new Set(Array.isArray(safeMap[bucket]) ? safeMap[bucket] : []);
    (ids || []).forEach((id) => set.add(String(id)));
    safeMap[bucket] = Array.from(set).slice(-4500);
    writeJson(SEEN_KEY, safeMap);
  }

  function clearSeen(bucket) {
    const map = readJson(SEEN_KEY, {});
    const safeMap = map && typeof map === "object" ? map : {};
    safeMap[bucket] = [];
    writeJson(SEEN_KEY, safeMap);
  }

  function normalizeLevel(lvl) {
    const v = String(lvl || "").toLowerCase().trim();
    if (v === "easy" || v === "مبتدی" || v === "آسان") return "easy";
    if (v === "medium" || v === "متوسط") return "medium";
    if (v === "hard" || v === "حرفه‌ای" || v === "حرفه ای" || v === "سخت") return "hard";
    return "medium";
  }

  function detectStructure(qText) {
    const t = normalizeText(qText);
    if (t.startsWith("چرا ") || t.includes("چه اهمیتی") || t.includes("به چه دلیل")) return "why";
    if (t.startsWith("کدام ") || t.includes("کدام گزینه")) return "which";
    if (t.includes("نشانه") || t.includes("علائم") || t.includes("چگونه خود را نشان")) return "symptom";
    if (t.includes("وظیفه") || t.includes("چه نقشی") || t.includes("چه کاری")) return "role";
    if (t.includes("بهترین زمان") || t.includes("چه موقع") || t.includes("چه زمانی")) return "when";
    if (t.includes("تفاوت") || t.includes("مزیت") || t.includes("برتری")) return "compare";
    if (t.includes("یعنی چه") || t.includes("به چه معنا")) return "define";
    if (t.includes("چه باید کرد") || t.includes("چه رفتاری") || t.includes("اقدام صحیح")) return "action";
    if (t.includes("علت") || t.includes("چه اثری") || t.includes("چه پیامدی") || t.includes("چه رخ می‌دهد")) return "effect";
    return "general";
  }

  function detectTopic(qText) {
    const t = normalizeText(qText);
    const topics = [
      ["brake", ["ترمز", "لنت", "دیسک", "abs", "هیدرولیک", "brake fade", "کاورینگ"]],
      ["tire", ["لاستیک", "تایر", "باد", "عاج", "dot", "hydroplaning"]],
      ["chain", ["زنجیر", "خورشیدی", "اورینگ", "o ring"]],
      ["helmet", ["کلاه", "eps", "ویزور", "طلق", "mips", "ece", "pinlock"]],
      ["clutch", ["کلاچ", "بکسوات", "slipper", "jaso"]],
      ["oil", ["روغن", "ویسکوزیته", "فیلتر روغن"]],
      ["suspension", ["کمک فنر", "کاسه نمد", "دوشاخ", "rebound", "تعلیق"]],
      ["engine", ["سوپاپ", "شمع", "فیلر", "کوئل", "رادیاتور", "واترپمپ", "انژکتور", "tps", "ecu"]],
      ["gear", ["دنده", "گیربکس", "cvt", "quickshifter", "معکوس"]],
      ["turn", ["پیچ", "highside", "lowside", "لاین", "ترافیک", "نقطه کور", "آینه"]],
      ["style", ["ادونچر", "نیکد", "کافه ریسر", "کروزر", "اسکرمبلر", "تورینگ", "کراس"]],
      ["apparel", ["دستکش", "کاپشن", "کفش", "محافظ", "ce", "ایربگ", "شبرنگ"]],
      ["history", ["isle of man", "cb750", "v twin", "crossplane", "سلام راکب"]]
    ];
    for (let i = 0; i < topics.length; i++) {
      const [name, words] = topics[i];
      if (words.some((w) => t.includes(w))) return name;
    }
    return "misc_" + t.split(" ").slice(0, 2).join("_");
  }

  function normalizeItem(raw, i) {
    if (!raw || typeof raw !== "object") return null;

    const rawQ = String(raw.q || "").replace(/\s+/g, " ").trim();
    if (rawQ.length < 12) return null;

    const rawOpts = Array.isArray(raw.options) ? raw.options : (Array.isArray(raw.opts) ? raw.opts : []);
    const seenOpts = new Set();
    const opts = [];
    let mappedAnswer = -1;
    const rawAns = Number.isInteger(raw.answer) ? raw.answer : (Number.isInteger(raw.ans) ? raw.ans : 0);

    rawOpts.forEach((opt, idx) => {
      if (typeof opt !== "string") return;
      const clean = opt.replace(/\s+/g, " ").trim();
      if (clean.length < 2) return;
      const norm = normalizeText(clean);
      if (seenOpts.has(norm)) return;
      seenOpts.add(norm);
      if (idx === rawAns) mappedAnswer = opts.length;
      opts.push(clean);
    });

    if (opts.length < 2 || mappedAnswer < 0 || mappedAnswer >= opts.length) return null;

    const why = String(raw.why || raw.exp || raw.explanation || "").replace(/\s+/g, " ").trim();
    const normQ = normalizeText(rawQ);

    return {
      id: String(raw.id || `q-${i + 1}`),
      cat: String(raw.cat || "general").trim().toLowerCase(),
      level: normalizeLevel(raw.level),
      q: rawQ,
      options: opts,
      answer: mappedAnswer,
      why: why || "بررسی فنی و ایمنی موتورسواری بر اساس استانداردهای روز.",
      _normQ: normQ,
      _fp: getFingerprint(rawQ),
      _kw: getKeywordsSet(rawQ),
      _structure: detectStructure(rawQ),
      _topic: detectTopic(rawQ)
    };
  }

  function buildFallbackBank() {
    const rawBank = [
      ["general", "easy", "در الگوی استاندارد دنده (1-N-2-3-4-5-6)، دندهٔ ۱ کجاست؟", "یک ضربه پایین از خلاص", ["یک ضربه بالا از خلاص", "دو ضربه بالا از خلاص", "کنار اهرم کلاچ"], "دنده یک یک ضربه پایین از خلاص است و دنده‌های بالاتر به سمت بالا قرار می‌گیرند."],
      ["general", "easy", "بهترین زمان برای تنظیم فشار باد لاستیک موتور چه موقع است؟", "وقتی لاستیک کاملاً سرد است", ["بلافاصله پس از رانندگی در بزرگراه", "زیر آفتاب ظهر بعد از حرکت", "بلافاصله پس از داغ شدن دیسک"], "گرمای سواری فشار را کاذب بالا می‌برد؛ معیار دقیق کارخانه لاستیک سرد است."],
      ["general", "easy", "در ترمزگیری اضطراری روی آسفالت خشک، بیشترین سهم توقف بر عهدهٔ کدام ترمز است؟", "ترمز جلو", ["ترمز عقب", "خلاص کردن موتور", "استفاده از بوق"], "انتقال وزن به جلو چسبندگی و قدرت توقف بسیار بیشتری به چرخ جلو می‌دهد."],
      ["general", "easy", "چرا روشن نگه داشتن چراغ جلو در طول روز توصیه می‌شود؟", "افزایش دیده‌شدن موتورسیکلت در ترافیک", ["گرم شدن سریع‌تر باطری", "کاهش طول زنجیر", "تنظیم خودکار فرمان"], "دیده‌شدن سریع‌تر یکی از موثرترین عوامل کاهش تصادف در شهر است."],
      ["general", "easy", "هنگام توقف در شیب تند، ایمن‌ترین ترکیب کنترل چیست؟", "استفاده از ترمز جلو همراه با دندهٔ مناسب", ["خلاص کردن بدون گرفتن ترمز", "تکیه دادن فقط به جک بغل", "خاموش کردن سوئیچ در حرکت"], "ترکیب ترمز و وضعیت دنده تعادل موتور را در شیب حفظ می‌کند."],
      ["general", "medium", "در سرازیری‌های طولانی، استفاده از ترمز موتور (دندهٔ سبک) چه فایده‌ای دارد؟", "جلوگیری از داغ شدن بیش‌ازحد دیسک و لنت", ["افزایش فشار باد تایر", "حذف نیاز به کلاه ایمنی", "کاهش ارتفاع زین"], "ترمز موتور بار حرارتی سیستم ترمز را در سرازیری به‌شدت کم می‌کند."],
      ["general", "medium", "به چه دلیل در پیچ‌های تند باید به «نقطهٔ خروج پیچ» نگاه کرد؟", "چون مسیر نگاه، بدن و زاویهٔ فرمان را هدایت می‌کند", ["فقط برای زیباتر شدن فیلم", "برای صفر کردن مصرف سوخت", "برای افزایش نور چراغ"], "بدن راکب ناخودآگاه به سمتی می‌رود که نگاهش روی آن متمرکز است."],
      ["general", "medium", "تکنیک «کاورینگ ترمز» (Covering Brake) در ترافیک چه مزیتی ایجاد می‌کند؟", "کاهش زمان واکنش در توقف‌های ناگهانی", ["افزایش حجم باک", "کاهش صدای بوق", "تنظیم خودکار کلاچ"], "قرار دادن آمادهٔ انگشتان روی اهرم، واکنش را سریع‌تر می‌کند."],
      ["general", "medium", "اگر مجبور به عبور از خط‌کشی رنگ‌شدهٔ مرطوب شوید، چه رفتاری ایمن‌تر است؟", "عبور مستقیم و پرهیز از ترمز یا گاز ناگهانی", ["کج کردن شدید موتور روی خط", "قفل کردن چرخ عقب", "رها کردن فرمان"], "رنگ ترافیکی خیس اصطکاک بسیار کمی دارد و لغزش جانبی ایجاد می‌کند."],
      ["general", "medium", "انتقال قدرت در اسکوترهای مجهز به گیربکس CVT چگونه انجام می‌شود؟", "تغییر پیوسته و خودکار نسبت دنده بدون کلاچ دستی", ["استفاده از پدال دندهٔ مکانیکی", "درگیر شدن دیفرانسیل قفل‌شونده", "حرکت با زنجیر خشک"], "سیستم CVT در ترافیک شهری کار را بسیار نرم و ساده می‌کند."],
      ["general", "hard", "اگر در موتورهای کلاچ‌تَر از روغن خودرو با اصطکاک خیلی پایین استفاده شود چه رخ می‌دهد؟", "لغزش و بکسوات صفحات کلاچ", ["افزایش ناگهانی گشتاور", "تمیز شدن خودکار فیلتر هوا", "خنک‌تر شدن اگزوز"], "موتورهای کلاچ‌تَر نیازمند استاندارد اصطکاکی مناسب مانند JASO MA/MA2 هستند."],
      ["general", "hard", "پدیدهٔ Brake Fade در سرازیری‌ها بیشتر بر اثر چه عاملی اتفاق می‌افتد؟", "داغ شدن لنت یا جوش آمدن مایع ترمز کهنه", ["سرد شدن بیش‌ازحد دیسک", "کم بودن بنزین در باک", "تنظیم نبودن آینه"], "مایع ترمز رطوبت جذب می‌کند و در حرارت بالا بخار تولید می‌کند."],
      ["general", "hard", "احساس پالس و لرزش در اهرم ترمز روی آسفالت لغزنده در موتور ABS نشانهٔ چیست؟", "عملکرد طبیعی جلوگیری از قفل شدن چرخ", ["خرابی کامل پمپ ترمز", "تمام شدن سوخت", "لقی زین"], "ABS فشار را لحظه‌ای تعدیل می‌کند تا چسبندگی چرخ حفظ شود."],
      ["general", "hard", "هنگام راندن در باد جانبی شدید، بهترین واکنش روی فرمان چیست؟", "فشار نرم و کنترل‌شده بدون قفل کردن آرنج‌ها", ["خشک کردن کامل فرمان", "افزایش ناگهانی باد جلو", "خاموش کردن چراغ"], "قفل کردن فرمان تکانه‌های باد را مستقیم به کل شاسی منتقل می‌کند."],
      ["general", "hard", "گشتاور و اسب‌بخار در تجربهٔ واقعی سواری چه تفاوتی دارند؟", "گشتاور کشش و شتاب است؛ اسب‌بخار توان تداوم در دور بالا", ["هر دو دقیقاً یک مفهوم هستند", "اسب‌بخار فقط به وزن راکب وابسته است", "گشتاور فقط در ترمز تعریف می‌شود"], "گشتاور سبقت و شتاب اولیه را می‌سازد و اسب‌بخار سرعت پایدار در دور بالا را."],
      ["parts", "easy", "کدام حلال برای شست‌وشوی زنجیرِ O-Ring مضر است؟", "بنزین یا تینر قوی", ["اسپری زنجیرشوی مخصوص", "برس نرم", "دستمال تمیز"], "حلال‌های خشن واشرهای لاستیکی زنجیر را خشک و شکننده می‌کنند."],
      ["parts", "easy", "ست زنجیر و خورشیدی در موتورسیکلت چه وظیفه‌ای دارد؟", "انتقال گشتاور از گیربکس به چرخ عقب", ["خنک کردن مایع رادیاتور", "تنظیم ولتاژ باطری", "تنظیم فشار باد تایر"], "خورشیدی جلو و عقب همراه با زنجیر نیروی محرکه را منتقل می‌کنند."],
      ["parts", "easy", "نقش کوئل در مدار جرقه‌زنی چیست؟", "تبدیل ولتاژ پایین به ولتاژ بالا برای جرقهٔ شمع", ["شارژ کردن باطری در حرکت", "تنظیم میزان هوای ورودی", "خنک کردن پوستهٔ سیلندر"], "کوئل ولتاژ لازم برای ایجاد جرقه در الکترود شمع را فراهم می‌کند."],
      ["parts", "easy", "رادیاتور در موتورهای آب‌خنک چه کاری انجام می‌دهد؟", "انتقال گرمای مایع خنک‌کننده به هوای عبوری", ["تصفیهٔ سوخت باک", "تثبیت ولتاژ چراغ‌ها", "افزایش فشار روغن"], "پره‌های رادیاتور دمای مایع برگشتی از انجین را پایین می‌آورند."],
      ["parts", "easy", "تعویض به‌موقع مایع ترمز (DOT) چه اهمیتی دارد؟", "جلوگیری از افت نقطهٔ جوش بر اثر جذب رطوبت", ["ضخیم‌تر شدن لنت ترمز", "جلا دادن سطح دیسک", "سبک‌تر شدن فرمان"], "جذب رطوبت باعث ایجاد حباب بخار در ترمزگیری‌های سنگین می‌شود."],
      ["parts", "medium", "اسفنجی شدن ناگهانی اهرم ترمز هیدرولیک معمولاً نشانهٔ چیست؟", "وجود هوا در مدار یا افت سطح مایع ترمز", ["تغییر رنگ فلاپ جلو", "کم شدن باد عقب", "لقی پیچ آینه"], "هوا برخلاف مایع ترمز قابل تراکم است و انتقال فشار را کند می‌کند."],
      ["parts", "medium", "فرسودگی بلبرینگ توپی چرخ معمولاً خود را چگونه نشان می‌دهد؟", "صدای زوزه یا لقی غیرعادی چرخ", ["روشن شدن چراغ بنزین", "سفت شدن اهرم کلاچ", "خط افتادن روی طلق کلاه"], "بلبرینگ خراب با افزایش سرعت تغییر صدا می‌دهد و خطرناک است."],
      ["parts", "medium", "اگر فیلتر هوا به‌شدت کثیف باشد چه اثری روی کارکرد موتور دارد؟", "افزایش مصرف سوخت و افت کشش", ["افزایش چشمگیر شتاب اولیه", "کاهش صدای اگزوز", "تمیز شدن خودکار شمع"], "کمبود هوا نسبت سوخت به هوا را از حالت بهینه خارج می‌کند."],
      ["parts", "medium", "در سیستم انژکتور، سنسور TPS چه مقداری را به ECU گزارش می‌دهد؟", "درصد باز بودن دریچهٔ گاز", ["دمای باد لاستیک عقب", "تعداد دنده‌های گیربکس", "فشار مایع ترمز"], "ECU بر اساس زاویهٔ دریچهٔ گاز، پاشش سوخت و زمان جرقه را تنظیم می‌کند."],
      ["parts", "medium", "شل بودن بیش‌ازحد زنجیر انتقال قدرت چه پیامدی دارد؟", "ضربه به خورشیدی و احتمال دررفتن زنجیر", ["کاهش مصرف سوخت", "نرم‌تر شدن کمک‌فنر", "بهبود قدرت ترمز جلو"], "بازی آزاد زنجیر باید همیشه در بازهٔ دفترچهٔ سازنده باشد."],
      ["parts", "hard", "نشتی روغن از کاسه‌نمد کمک‌فنر جلو چه عارضه‌ای ایجاد می‌کند؟", "افت میرایی و شیرجهٔ شدید جلوبندی", ["افزایش شتاب اولیه", "تنظیم خودکار زنجیر", "روشن شدن مداوم بوق"], "خروج روغن از کمک‌فنر کنترل نوسانات جلو را در ترمزگیری کاهش می‌دهد."],
      ["parts", "hard", "نصب اگزوز افترمارکت بدون تنظیم نقشهٔ سوخت چه ریسکی دارد؟", "تغییر نسبت سوخت، داغی و بک‌فایر", ["قفل شدن دندهٔ ۶", "خرابی آینهٔ بغل", "کاهش وزن باک"], "تغییر جریان گازهای خروجی می‌تواند ترکیب سوخت را فقیر یا نامتعادل کند."],
      ["parts", "hard", "فیلرگیری نامناسب سوپاپ‌ها می‌تواند چه مشکلی بسازد؟", "صدای تقه، بد استارت خوردن یا آسیب سوپاپ", ["افزایش عمر لاستیک", "کاهش وزن فریم", "بهبود نور چراغ جلو"], "لقی کم باعث بسته نماندن کامل سوپاپ و لقی زیاد باعث کوبش می‌شود."],
      ["parts", "hard", "سفید یا خاکستری شدن شدید الکترود شمع معمولاً خبر از چه می‌دهد؟", "ترکیب رقیق سوخت یا داغی بیش‌ازحد احتراق", ["روغن‌سوزی بسیار شدید", "خرابی کامل باطری", "کم بودن باد تایر عقب"], "ترکیب فقیر سوخت دمای اتاق احتراق را به‌طور خطرناکی بالا می‌برد."],
      ["parts", "hard", "لقی بلبرینگ فرمان در سرعت‌های بالا چه خطری به‌همراه دارد؟", "لرزش یا گیجی جلوبندی در پیچ‌ها", ["افزایش حجم باک", "کاهش مصرف روغن", "تغییر صدای بوق"], "لقی یا سفتی غیراستاندارد بلبرینگ فرمان دقت هدایت را مختل می‌کند."],
      ["safety", "easy", "پس از یک ضربهٔ شدید به کلاه ایمنی، اقدام صحیح چیست؟", "بررسی دقیق و تعویض کلاه در صورت آسیب فوم", ["فقط تعویض کردن ویزور", "چسب‌کاری پوستهٔ داخلی", "ادامهٔ استفادهٔ عادی"], "فوم EPS پس از ضربهٔ شدید توان جذب انرژی ضربه را از دست می‌دهد."],
      ["safety", "easy", "بستن محکم بند چانه‌ای کلاه ایمنی چه نقشی دارد؟", "جلوگیری از جدا شدن کلاه در لحظهٔ برخورد", ["کاهش صدای باد در خودرو", "افزایش میدان دید جانبی", "ضدبخار شدن طلق"], "کلاه شل در همان ضربهٔ اول ممکن است از سر خارج شود."],
      ["safety", "easy", "در شب و هوای مه‌آلود، کدام ترکیب به دیده‌شدن راکب کمک بیشتری می‌کند؟", "نوار شبرنگ روی تجهیزات همراه با نور پایین استاندارد", ["خاموش کردن چراغ جلو", "استفاده از طلق دودی تیره", "حرکت در شانهٔ خاکی"], "شبرنگ‌ها زاویهٔ دید رانندگان را در نور چراغ خودروها افزایش می‌دهند."],
      ["safety", "easy", "روی آسفالت خیس و لغزنده، ترمز جلو را چگونه باید گرفت؟", "نرم و تدریجی بدون قفل کردن چرخ", ["ناگهانی و با تمام قدرت", "با حذف کامل ترمز جلو", "فقط در وضعیت دندهٔ خلاص"], "قفل شدن چرخ جلو در سطح لغزنده کنترل فرمان را از بین می‌برد."],
      ["safety", "easy", "اولین چک‌لیست ایمنی پیش از شروع یک سفر با موتور شامل چیست؟", "بررسی باد لاستیک، ترمز، چراغ‌ها و زنجیر", ["بالا بردن دور موتور تا کات‌آف", "باز کردن آینه‌های بغل", "خاموش کردن راهنما"], "یک بازبینی کوتاه پیش از حرکت از خرابی‌های خطرساز جلوگیری می‌کند."],
      ["safety", "medium", "استاندارد ECE 22.06 در کلاه ایمنی چه برتری نسبت به نسخه‌های قدیمی‌تر دارد؟", "آزمون ضربه در نقاط، زوایا و سرعت‌های متنوع‌تر", ["فقط وزن کمتر کلاه", "قابلیت نصب دوربین", "ضدآب کردن باک"], "ECE 22.06 پروتکل‌های سخت‌گیرانه‌تری برای ضربات خطی و چرخشی دارد."],
      ["safety", "medium", "وجود محافظ کف‌دست و مچ در دستکش موتورسواری چه فایده‌ای دارد؟", "کاهش آسیب سایش و پیچ‌خوردگی در سقوط", ["صرفاً ایجاد ظاهر زیبا", "افزایش سرعت نهایی", "کاهش مصرف سوخت"], "دست‌ها معمولاً اولین عضوی هستند که هنگام سقوط با آسفالت تماس می‌گیرند."],
      ["safety", "medium", "استفاده از طلق غیراستاندارد روی کلاه چه خطری دارد؟", "شکستن لبه‌تیز در ضربه و اعوجاج دید در شب", ["کاهش وزن کلی کلاه", "باز شدن آسان‌تر قفل", "عدم نیاز به تمیزکاری"], "پلی‌کربنات غیراستاندارد ایمنی چشم و کیفیت دید شب را به خطر می‌اندازد."],
      ["safety", "medium", "نگاه به نقطهٔ کور (Shoulder Check) هنگام تغییر لاین چرا ضروری است؟", "چون آینه‌ها بخشی از زاویهٔ کنار را پوشش نمی‌دهند", ["برای خنک شدن گردن", "برای دیدن شمارهٔ دنده", "برای کاهش باد باک"], "چرخاندن کوتاه سر زاویهٔ پنهانِ کنار موتور را آشکار می‌کند."],
      ["safety", "medium", "محافظ‌های دارای تاییدیهٔ CE در کاپشن چه وظیفه‌ای دارند؟", "مقاومت استاندارد در برابر سایش و جذب ضربه در مفاصل", ["ضدآب کردن کامل موتور", "افزایش شتاب در سربالایی", "جایگزینی کلاه ایمنی"], "این محافظ‌ها آسیب‌های شدید در آرنج، شانه و پشت را کاهش می‌دهند."],
      ["safety", "hard", "هدف اصلی فناوری MIPS در کلاه‌های ایمنی چیست؟", "کاهش گشتاور چرخشی واردشده به مغز در ضربات مایل", ["افزایش سرعت نهایی", "کاهش مصرف بنزین", "خنک کردن زنجیر"], "لغزش کنترل‌شدهٔ لایهٔ داخلی فشار برشی روی سر را کم می‌کند."],
      ["safety", "hard", "مهم‌ترین مزیت کاپشن و شلوار محافظ نسبت به جین معمولی چیست؟", "مقاومت بسیار بالاتر در برابر سایش و جذب ضربه", ["فقط گرم‌تر بودن در زمستان", "سبک‌تر بودن از هوا", "بی‌نیازی از کلاه ایمنی"], "پارچهٔ جین معمولی حتی در سرعت‌های پایین به‌سرعت پاره می‌شود."],
      ["safety", "hard", "استفاده از لنت ترمز غیراستاندارد یا تقلبی چه خطری دارد؟", "فید شدن سریع در گرما و آسیب زدن به دیسک", ["تغییر رنگ کالیپر", "سنگین شدن باک", "خاموش شدن راهنما"], "لنت بی‌کیفیت در حرارت بالا اصطکاک خود را از دست می‌دهد."],
      ["safety", "hard", "در شمع‌های تقلبی کدام عیب فنی بیشتر مشاهده می‌شود؟", "فاصلهٔ غیراستاندارد الکترود و سرامیک ضعیف", ["افزایش عمر باطری", "کاهش وزن چرخ عقب", "بی‌نیازی از کوئل"], "سرامیک ضعیف باعث نشت جرقه و کارکرد ناقص موتور می‌شود."],
      ["safety", "hard", "رایج‌ترین ترفند در فروش روغن موتورهای تقلبی چیست؟", "پر کردن قوطی اصلی با روغن بازیافتی یا ویسکوزیتهٔ غلط", ["افزودن بوی لیمو", "کاهش وزن قوطی خالی", "فروش بدون درپوش"], "همیشه پلمپ فویل، کیفیت چاپ و اعتبار فروشنده را بررسی کنید."],
      ["trivia", "easy", "مسابقات تاریخی جاده‌ای Isle of Man TT در کجا برگزار می‌شود؟", "جزیره من (بریتانیا)", ["شمال ایتالیا", "توکیوی ژاپن", "آلمان"], "جزیره من میزبان یکی از مشهورترین مسابقات جاده‌ای جهان است."],
      ["trivia", "easy", "علامت سلام دست بین راکب‌ها در جاده نشانهٔ چیست؟", "رفاقت، احترام و همبستگی راکب‌ها", ["پنچر شدن تایر عقب", "تمام شدن کامل بنزین", "درخواست توقف فوری"], "این حرکت یکی از نمادهای شناخته‌شدهٔ فرهنگ موتورسواری است."],
      ["trivia", "easy", "کدام سبک موتورسیکلت برای سفرهای طولانی و مسیرهای ترکیبی ساخته شده است؟", "ادونچر (Adventure)", ["مینی‌موتو", "دِرگ‌استر", "پیست‌خالص"], "موتورهای ادونچر تعلیق بلندتر و ارگونومی مناسبی دارند."],
      ["trivia", "easy", "موتورهای سبک نیکد (Naked) در شهر چه مزیتی نسبت به سوپراسپرت دارند؟", "فرمان بالاتر، دید بهتر و هزینهٔ فلاپ کمتر", ["سرعت نهایی بیشتر در باد مخالف", "ظرفیت بار وانت", "عدم نیاز به گواهینامه"], "نیکدها برای تردد روزمره خوش‌دست‌تر و کم‌هزینه‌ترند."],
      ["trivia", "easy", "کدام کشور بیشترین نقش را در فراگیر کردن موتورهای چهارسیلندر خیابانی داشت؟", "ژاپن", ["نروژ", "مصر", "برزیل"], "برندهای ژاپنی پیشگام تولید انبوه چهارسیلندرهای مطمئن بودند."],
      ["trivia", "medium", "اصطلاح Highside در حوادث موتورسواری به چه معناست؟", "پرتاب شدن راکب پس از بازگشت ناگهانی چسبندگی چرخ", ["تنظیم ارتفاع فرمان", "قرار دادن روی جک وسط", "حرکت در سربالایی تند"], "بازگشت ناگهانی اصطکاک گشتاور راکب را به بیرون پرتاب می‌کند."],
      ["trivia", "medium", "کدام موتورسیکلت در سال ۱۹۶۹ نقطهٔ عطف چهارسیلندرهای خطی شد؟", "هوندا CB750", ["وسپا کلاسیک", "کاوازاکی KLR", "یاماها PW50"], "CB750 استاندارد جدیدی در قدرت و قابلیت اطمینان ایجاد کرد."],
      ["trivia", "medium", "سبک کلاسیک کافه ریسر (Cafe Racer) از چه فرهنگی شکل گرفت؟", "مسابقات کوتاه بین کافه‌ها در بریتانیا", ["مسابقات گِلی کویر", "حمل بار کشاورزی", "موتورهای برقی شهری"], "تمرکز این سبک روی سبکی، سادگی و آیرودینامیک بود."],
      ["trivia", "medium", "انجین‌های V-Twin معمولاً با چه ویژگی صوتی و حرکتی شناخته می‌شوند؟", "ضربان مشخص و گشتاور پرکشش در دور پایین و میانی", ["بی‌صدا بودن مطلق", "کارکرد فقط در دور ۱۸ هزار", "عدم نیاز به سیستم خنک‌کاری"], "زاویهٔ سیلندرهای V شکل حس مکانیکی خاصی تولید می‌کند."],
      ["trivia", "medium", "دیسک ترمز موج‌دار (Wave) عمدتاً با چه هدفی طراحی می‌شود؟", "بهبود دفع گرما و تخلیهٔ گرد و غبار", ["افزایش حجم باک", "حذف کالیپر", "تغییر جهت چرخش چرخ"], "بریدگی‌های لبه به خنک‌کاری و پاک‌سازی سطح کمک می‌کنند."],
      ["trivia", "hard", "استفاده از میل‌لنگ Crossplane در موتورهای اسپرت چه مزیتی دارد؟", "گشتاور یکنواخت‌تر و چسبندگی بهتر چرخ عقب", ["حذف کامل رادیاتور", "کاهش تعداد دنده‌ها", "افزایش قطر شمع"], "فاصلهٔ منظم‌تر پالس‌های احتراق به لاستیک فرصت چسبندگی می‌دهد."],
      ["trivia", "hard", "کد DOT حک‌شده روی دیوارهٔ لاستیک چه اطلاعاتی می‌دهد؟", "انطباق با استاندارد ایمنی و تاریخ ساخت تایر", ["کد رنگ رینگ", "تعداد دنده‌های گیربکس", "طول زنجیر"], "هفته و سال تولید لاستیک در انتهای کد DOT درج می‌شود."],
      ["trivia", "hard", "فناوری Quickshifter در موتورسیکلت‌های مدرن چه قابلیتی می‌دهد؟", "تعویض دنده بدون گرفتن کلاچ هنگام شتاب‌گیری", ["قفل خودکار فرمان در توقف", "تنظیم ارتفاع زین با دکمه", "تخلیهٔ آب رادیاتور"], "قطع لحظه‌ای جرقه یا سوخت تعویض دنده را سریع و نرم می‌کند."],
      ["trivia", "hard", "اثر ژیروسکوپی چرخ‌ها در سرعت بالا چگونه به راکب کمک می‌کند؟", "ایجاد مقاومت طبیعی در برابر تغییر ناگهانی محور چرخش", ["کاهش وزن باک", "تمیز کردن زنجیر", "افزایش ولتاژ باطری"], "ممان اینرسی چرخ‌ها پایداری خطی موتور را تقویت می‌کند."],
      ["trivia", "hard", "تنظیم Rebound روی کمک‌فنر حرفه‌ای چه پارامتری را کنترل می‌کند؟", "سرعت برگشت کمک‌فنر به حالت باز پس از فشرده‌شدن", ["فشار باد لاستیک", "حجم مخزن سوخت", "زاویهٔ آینهٔ بغل"], "ری‌باند مانع جهش ناگهانی چرخ بعد از عبور از دست‌انداز می‌شود."]
    ];

    return rawBank.map(([cat, level, q, rightOpt, wrongs, why], i) =>
      normalizeItem({ id: `fb-${cat}-${level}-${i + 1}`, cat, level, q, options: [rightOpt, ...wrongs], answer: 0, why }, i)
    ).filter(Boolean);
  }

  async function fetchJsonSafe(url) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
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
      if (manifest.categories) categories = { ...categories, ...manifest.categories };
      if (manifest.total) totalCatalog = Number(manifest.total) || 0;
    }

    const sources = [
      ...shuffle([1, 2, 3, 4]).map((n) => `./bank_4000/questions-p${n}.json`),
      "./questions-feed.json"
    ];

    const results = await Promise.all(sources.map((url) => fetchJsonSafe(url)));
    const collected = [];
    const seenIds = new Set();
    const seenNormQ = new Set();

    results.forEach((data) => {
      if (!data) return;
      if (data.categories && typeof data.categories === "object") {
        categories = { ...categories, ...data.categories };
      }
      const list = Array.isArray(data.items)
        ? data.items
        : (Array.isArray(data.questions) ? data.questions : []);

      list.forEach((raw, idx) => {
        const clean = normalizeItem(raw, idx);
        if (!clean) return;
        if (seenIds.has(clean.id) || seenNormQ.has(clean._normQ)) return;
        seenIds.add(clean.id);
        seenNormQ.add(clean._normQ);
        collected.push(clean);
      });
    });

    if (collected.length > 0) {
      writeJson(CACHE_KEY, { items: shuffle(collected).slice(0, 1500), totalCatalog: Math.max(totalCatalog, collected.length) });
      return {
        version: "bank-4000-2027",
        categories,
        items: collected,
        totalCatalog: Math.max(totalCatalog, collected.length)
      };
    }

    const cached = readJson(CACHE_KEY, null);
    if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
      const cleanCache = cached.items.map(normalizeItem).filter(Boolean);
      return {
        version: "cache-2027",
        categories,
        items: cleanCache,
        totalCatalog: cached.totalCatalog || cleanCache.length
      };
    }

    const fallbackItems = buildFallbackBank();
    return {
      version: "local-verified-2027",
      categories,
      items: fallbackItems,
      totalCatalog: fallbackItems.length
    };
  }

  function randomizeOptions(q) {
    const indexed = q.options.map((text, origIdx) => ({ text, origIdx }));
    const shuf = shuffle(indexed);
    return {
      id: q.id,
      cat: q.cat,
      level: q.level,
      q: q.q,
      options: shuf.map((x) => x.text),
      answer: shuf.findIndex((x) => x.origIdx === q.answer),
      why: q.why
    };
  }

  function ensureNormalized(item, idx) {
    if (item && item._normQ && item._kw) return item;
    return normalizeItem(item, idx);
  }

  function pickQuestions({ feed, category, level, count = 6, excludeIds = [] }) {
    const rawItems = Array.isArray(feed?.items) && feed.items.length ? feed.items : buildFallbackBank();
    const items = rawItems.map(ensureNormalized).filter(Boolean);

    const bucket = getBucketKey(category, level);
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

    const salt = getPlayerSalt();
    const structHist = readJson(`${RECENT_STRUCT_KEY}::${salt}`, []);
    const topicHist = readJson(`${RECENT_TOPICS_KEY}::${salt}`, []);
    const fpHist = new Set(readJson(`${RECENT_FPS_KEY}::${salt}`, []));

    let lastStruct = Array.isArray(structHist) ? structHist[structHist.length - 1] : null;
    let lastTopic = Array.isArray(topicHist) ? topicHist[topicHist.length - 1] : null;

    const picked = [];
    const usedNorm = new Set();
    const usedTopics = new Set();
    const poolCopy = [...candidates];

    const tiers = [
      (c) => !usedNorm.has(c._normQ) && !fpHist.has(c._fp) && c._structure !== lastStruct && c._topic !== lastTopic && !usedTopics.has(c._topic) && picked.every((p) => jaccardSimilarity(c._kw, p._kw) < 0.4),
      (c) => !usedNorm.has(c._normQ) && c._structure !== lastStruct && c._topic !== lastTopic && picked.every((p) => jaccardSimilarity(c._kw, p._kw) < 0.55),
      (c) => !usedNorm.has(c._normQ) && c._structure !== lastStruct,
      (c) => !usedNorm.has(c._normQ)
    ];

    while (picked.length < Math.min(count, poolCopy.length)) {
      let pickIdx = -1;
      for (let t = 0; t < tiers.length; t++) {
        pickIdx = poolCopy.findIndex(tiers[t]);
        if (pickIdx !== -1) break;
      }
      if (pickIdx === -1) break;

      const [item] = poolCopy.splice(pickIdx, 1);
      picked.push(item);
      usedNorm.add(item._normQ);
      usedTopics.add(item._topic);
      lastStruct = item._structure;
      lastTopic = item._topic;
    }

    const chosen = picked.map(randomizeOptions);
    markSeen(bucket, chosen.map((q) => q.id));

    writeJson(`${RECENT_STRUCT_KEY}::${salt}`, [...(Array.isArray(structHist) ? structHist : []), ...picked.map((p) => p._structure)].slice(-12));
    writeJson(`${RECENT_TOPICS_KEY}::${salt}`, [...(Array.isArray(topicHist) ? topicHist : []), ...picked.map((p) => p._topic)].slice(-12));
    writeJson(`${RECENT_FPS_KEY}::${salt}`, Array.from(new Set([...fpHist, ...picked.map((p) => p._fp)])).slice(-120));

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
