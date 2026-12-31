(function () {
  const STORAGE_KEY = "virazhino_arcade_scores_v1";

  function readLocalScores() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return typeof parsed === "object" && parsed !== null ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function saveLocalScore(gameKey, score) {
    const current = readLocalScores();
    const numeric = Number(score) || 0;
    const prev = Number(current[gameKey]) || 0;
    current[gameKey] = Math.max(prev, numeric);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    } catch (_) {}
    return current;
  }

  async function syncScoreToSupabase(gameKey, bestScore) {
    const cfg = window.VIRAZHINO_SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey) {
      return { ok: false, reason: "local_only" };
    }
    try {
      const res = await fetch(`${cfg.url}/rest/v1/arcade_scores`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: cfg.anonKey,
          Authorization: `Bearer ${cfg.anonKey}`,
          Prefer: "resolution=merge-duplicates"
        },
        body: JSON.stringify({
          game_key: gameKey,
          best_score: Number(bestScore) || 0,
          updated_at: new Date().toISOString()
        })
      });
      return { ok: res.ok };
    } catch (_) {
      return { ok: false, reason: "network_error" };
    }
  }

  window.VirazhinoHub = {
    readLocalScores,
    saveLocalScore,
    syncScoreToSupabase
  };
})();
