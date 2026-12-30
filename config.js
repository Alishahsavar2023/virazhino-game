window.VIRAZHINO_SUPABASE = {
  url: "https://jaoypokgavkwrgncpjaj.supabase.co",
  key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imphb3lwb2tnYXZrd3JnbmNwamFqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTg2NTAzNjUsImV4cCI6MjExNDIyNjM2NX0.wIOwsXJcSzWWWhMwts_V3hzMSewp8aOpQbigcusWV5c",
  table: "arcade_scores"
};

(function () {
  const KEYS = {
    playerId: "virazhino_player_id_v1",
    profile: "virazhino_profile_v1",
    scores: "virazhino_scores_v1",
    queue: "virazhino_pending_sync_v1"
  };

  function getPlayerId() {
    let id = localStorage.getItem(KEYS.playerId);
    if (!id) {
      id = "p_" + Math.random().toString(36).slice(2, 10) + "_" + Date.now().toString(36);
      localStorage.setItem(KEYS.playerId, id);
    }
    return id;
  }

  function getProfile() {
    try {
      const p = JSON.parse(localStorage.getItem(KEYS.profile) || "{}");
      return {
        username: (p.username || "مهمان ویراژینو").trim().slice(0, 24) || "مهمان ویراژینو",
        avatar: p.avatar || "🏍️"
      };
    } catch (_) {
      return { username: "مهمان ویراژینو", avatar: "🏍️" };
    }
  }

  function saveProfile(profile) {
    const clean = {
      username: (profile?.username || "مهمان ویراژینو").trim().slice(0, 24) || "مهمان ویراژینو",
      avatar: profile?.avatar || "🏍️"
    };
    localStorage.setItem(KEYS.profile, JSON.stringify(clean));
    return clean;
  }

  function getLocalScores() {
    try {
      const s = JSON.parse(localStorage.getItem(KEYS.scores) || "{}");
      return {
        moto_snake: Number(s.moto_snake) || 0,
        reflex: Number(s.reflex) || 0,
        moto_quiz: Number(s.moto_quiz) || 0
      };
    } catch (_) {
      return { moto_snake: 0, reflex: 0, moto_quiz: 0 };
    }
  }

  function saveLocalScore(game, score) {
    const scores = getLocalScores();
    const num = Number(score) || 0;
    if (game === "reflex") {
      if (num > 0 && (!scores.reflex || num < scores.reflex)) scores.reflex = num;
    } else if (num > (scores[game] || 0)) {
      scores[game] = num;
    }
    localStorage.setItem(KEYS.scores, JSON.stringify(scores));
    return scores;
  }

  function readQueue() {
    try { return JSON.parse(localStorage.getItem(KEYS.queue) || "[]"); }
    catch (_) { return []; }
  }

  function writeQueue(q) {
    localStorage.setItem(KEYS.queue, JSON.stringify(q.slice(-30)));
  }

  async function postPayload(payload) {
    const cfg = window.VIRAZHINO_SUPABASE;
    const res = await fetch(`${cfg.url}/rest/v1/${cfg.table}?on_conflict=player_id,game`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        Prefer: "resolution=merge-duplicates,return=representation"
      },
      body: JSON.stringify(payload)
    });
    return res.ok;
  }

  async function flushPendingSync() {
    const queue = readQueue();
    if (!queue.length) return { ok: true, flushed: 0 };
    const left = [];
    let flushed = 0;
    for (const item of queue) {
      try {
        if (await postPayload(item)) flushed++;
        else left.push(item);
      } catch (_) {
        left.push(item);
      }
    }
    writeQueue(left);
    return { ok: left.length === 0, flushed, remaining: left.length };
  }

  async function syncScoreToSupabase(game, bestScore) {
    const cfg = window.VIRAZHINO_SUPABASE;
    if (!cfg?.url || !cfg?.key) return { ok: false };
    const profile = getProfile();
    const payload = {
      player_id: getPlayerId(),
      username: profile.username,
      avatar: profile.avatar,
      game,
      best_score: Number(bestScore) || 0,
      updated_at: new Date().toISOString()
    };
    try {
      const ok = await postPayload(payload);
      if (!ok) {
        const q = readQueue().filter((x) => x.game !== game);
        q.push(payload);
        writeQueue(q);
        return { ok: false, queued: true };
      }
      await flushPendingSync();
      return { ok: true };
    } catch (_) {
      const q = readQueue().filter((x) => x.game !== game);
      q.push(payload);
      writeQueue(q);
      return { ok: false, queued: true };
    }
  }

  async function fetchLeaderboard(game, limit = 10) {
    const cfg = window.VIRAZHINO_SUPABASE;
    if (!cfg?.url || !cfg?.key) return [];
    const gameFilter = game ? `&game=eq.${encodeURIComponent(game)}` : "";
    const order = game === "reflex" ? "best_score.asc,updated_at.asc" : "best_score.desc,updated_at.asc";
    try {
      const res = await fetch(
        `${cfg.url}/rest/v1/${cfg.table}?select=player_id,username,avatar,game,best_score,updated_at${gameFilter}&order=${order}&limit=${limit}`,
        { headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}` } }
      );
      return res.ok ? await res.json() : [];
    } catch (_) {
      return [];
    }
  }

  window.addEventListener("online", () => { flushPendingSync(); });

  window.VirazhinoHub = {
    getPlayerId, getProfile, saveProfile, getLocalScores, saveLocalScore,
    syncScoreToSupabase, flushPendingSync, fetchLeaderboard
  };
})();
