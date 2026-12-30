window.VirazhinoHub = {
  // کلیدهای Supabase را بعداً اینجا می‌گذاریم (فعلاً خالی بماند)
  supabaseUrl: "",
  supabaseAnonKey: "",

  storageKey: "virazhino_arcade_v1",

  loadState() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      profile: { username: "مهمان ویراژینو", avatar: "🏍️", bio: "" },
      scores: {}
    };
  },

  saveState(state) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(state));
    } catch (e) {}
  },

  saveScore(gameSlug, score, stage = 1) {
    const state = this.loadState();
    const prev = state.scores[gameSlug] || { bestScore: 0, bestStage: 1, plays: 0 };
    state.scores[gameSlug] = {
      bestScore: Math.max(prev.bestScore, Number(score) || 0),
      bestStage: Math.max(prev.bestStage, Number(stage) || 1),
      plays: prev.plays + 1,
      updatedAt: new Date().toISOString()
    };
    this.saveState(state);
    return state.scores[gameSlug];
  }
};
