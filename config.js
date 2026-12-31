(function () {
  const SCORES_KEY = "virazhino_arcade_scores_v1";
  const PROFILE_KEY = "virazhino_arcade_profile_v1";
  const PLAYER_ID_KEY = "virazhino_arcade_player_id_v1";
  const QUEUE_KEY = "virazhino_arcade_sync_queue_v1";

  const memStore = new Map();

  function safeGet(key) {
    try {
      return localStorage.getItem(key);
    } catch (_) {
      return memStore.has(key) ? memStore.get(key) : null;
    }
  }

  function safeSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (_) {
      memStore.set(key, value);
    }
  }

  function getPlayerId() {
    let id = safeGet(PLAYER_ID_KEY);
    if (!id) {
      id = "vz_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);
      safeSet(PLAYER_ID_KEY, id);
    }
    return id;
  }

  function getProfile() {
    try {
      const raw = safeGet(PROFILE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        return {
          username: String(parsed.username || "مهمان ویراژینو").trim() || "مهمان ویراژینو",
          avatar: String(parsed.avatar || "🏍️")
        };
      }
    } catch (_) {}
    return { username: "مهمان ویراژینو", avatar: "🏍️" };
  }

  function saveProfile(profile) {
    const clean = {
      username: String((profile && profile.username) || "مهمان ویراژینو").trim().slice(0, 24) || "مهمان ویراژینو",
      avatar: String((profile && profile.avatar) || "🏍️")
    };
    safeSet(PROFILE_KEY, JSON.stringify(clean));
    return clean;
  }

  function readLocalScores() {
    try {
      const raw = safeGet(SCORES_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return typeof parsed === "object" && parsed !== null ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function getLocalScores() {
    const s = readLocalScores();
    return {
      moto_snake: Number(s.moto_snake) || 0,
      moto_quiz: Number(s.moto_quiz) || 0,
      reflex: Number(s.reflex) || 0
    };
  }

  function saveLocalScore(gameKey, score) {
    const current = readLocalScores();
    const numeric = Number(score);
    if (!Number.isFinite(numeric) || numeric <= 0) return current;

    if (gameKey === "reflex") {
      const prev = Number(current[gameKey]) || 0;
      current[gameKey] = prev > 0 ? Math.min(prev, numeric) : numeric;
    } else {
      const prev = Number(current[gameKey]) || 0;
      current[gameKey] = Math.max(prev, numeric);
    }

    safeSet(SCORES_KEY, JSON.stringify(current));
    return current;
  }

  function readQueue() {
    try {
      const raw = safeGet(QUEUE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function enqueueSync(gameKey, bestScore) {
    const q = readQueue();
    q.push({
      game_key: gameKey,
      best_score: Number(bestScore) || 0,
      player_id: getPlayerId(),
      updated_at: new Date().toISOString()
    });
    safeSet(QUEUE_KEY, JSON.stringify(q.slice(-40)));
  }

  function getConfig() {
    const cfg = window.VIRAZHINO_SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey) return null;
    return {
      url: String(cfg.url).replace(/\/+$/, ""),
      anonKey: String(cfg.anonKey)
    };
  }

  async function postScore(payload) {
    const cfg = getConfig();
    if (!cfg) return { ok: false, reason: "local_only" };

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;

    try {
      const profile = getProfile();
      const res = await fetch(`${cfg.url}/rest/v1/arcade_scores`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`,
          Prefer: "resolution=merge-duplicates"
        },
        body: JSON.stringify({
          player_id: payload.player_id || getPlayerId(),
          username: profile.username,
          avatar: profile.avatar,
          game_key: payload.game_key,
          best_score: Number(payload.best_score) || 0,
          updated_at: payload.updated_at || new Date().toISOString()
        }),
        signal: controller ? controller.signal : undefined
      });
      return { ok: res.ok, status: res.status };
    } catch (_) {
      return { ok: false, reason: "network_error" };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function syncScoreToSupabase(gameKey, bestScore) {
    const numeric = Number(bestScore) || 0;
    const payload = {
      player_id: getPlayerId(),
      game_key: gameKey,
      best_score: numeric,
      updated_at: new Date().toISOString()
    };
    const res = await postScore(payload);
    if (!res.ok && res.reason === "network_error") {
      enqueueSync(gameKey, numeric);
    }
    return res;
  }

  async function saveScore(gameKey, score) {
    const updated = saveLocalScore(gameKey, score);
    const best = Number(updated[gameKey]) || 0;
    if (best > 0) {
      syncScoreToSupabase(gameKey, best).catch(() => {});
    }
    return best;
  }

  async function flushPendingSync() {
    const q = readQueue();
    if (!q.length) return { ok: true, flushed: 0 };

    const cfg = getConfig();
    if (!cfg) return { ok: false, flushed: 0 };

    const remaining = [];
    let flushed = 0;

    for (const item of q) {
      const res = await postScore(item);
      if (res.ok) flushed++;
      else remaining.push(item);
    }

    safeSet(QUEUE_KEY, JSON.stringify(remaining));
    return { ok: remaining.length === 0, flushed };
  }

  async function fetchLeaderboard(gameKey, limit = 10) {
    const cfg = getConfig();
    if (!cfg) return [];

    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;

    try {
      const order = gameKey === "reflex" ? "best_score.asc" : "best_score.desc";
      const safeLimit = Math.max(1, Math.min(50, Number(limit) || 10));
      const url =
        `${cfg.url}/rest/v1/arcade_scores` +
        `?game_key=eq.${encodeURIComponent(gameKey)}` +
        `&order=${encodeURIComponent(order)}` +
        `&limit=${safeLimit}`;

      const res = await fetch(url, {
        method: "GET",
        headers: {
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`
        },
        signal: controller ? controller.signal : undefined
      });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch (_) {
      return [];
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  window.VirazhinoHub = {
    getPlayerId,
    getProfile,
    saveProfile,
    readLocalScores,
    getLocalScores,
    saveLocalScore,
    saveScore,
    syncScoreToSupabase,
    flushPendingSync,
    fetchLeaderboard
  };
})();
