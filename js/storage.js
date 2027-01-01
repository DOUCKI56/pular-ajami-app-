/* Persistance locale (localStorage) — fonctionne hors ligne. */
const Store = (() => {
  const PREFIX = "pular-ajami.";


  function get(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* stockage indisponible : on ignore silencieusement */
    }
  }

  function remove(key) {
    try { localStorage.removeItem(PREFIX + key); } catch {}
  }

  function reset() {
    ["profile", "progress", "quizStats", "questions", "homeworks", "forum", "trainerMode", "content", "role", "auth", "sync", "syncState"].forEach(remove);
  }

  /* Profil */
  function profile() {
    return get("profile", { name: "", joined: new Date().toISOString().slice(0, 10) });
  }

  /* Progression des séances : { s1: {done: true, date: "..."} } */
  function progress() { return get("progress", {}); }
  function setProgress(sessionId, entry) {
    const p = progress();
    p[sessionId] = Object.assign({}, p[sessionId], entry);
    set("progress", p);
  }

  /* Statistiques quiz par banque : { alphabet: {seen: 12, right: 10} } */
  function quizStats() { return get("quizStats", {}); }
  function addQuizResult(bank, seen, right) {
    const s = quizStats();
    if (!s[bank]) s[bank] = { seen: 0, right: 0, best: 0 };
    s[bank].seen += seen;
    s[bank].right += right;
    s[bank].best = Math.max(s[bank].best, seen ? Math.round(100 * right / seen) : 0);
    set("quizStats", s);
  }

  /* Questions aux formateurs : [{id, name, lesson, text, date, replies: [{name, text, date}]}] */
  function questions() { return get("questions", []); }
  function saveQuestions(list) { set("questions", list); }

  /* Devoirs déposés : [{id, homeworkId, name, text, date, status, correction}] */
  function homeworks() { return get("homeworks", []); }
  function saveHomeworks(list) { set("homeworks", list); }

  /* Forum Fulẓe : [{id, title, author, date, body, replies: [{key, name, text, date}]}] */
  function forum() { return get("forum", []); }
  function saveForum(list) { set("forum", list); }

  /* Mode formateur (démo locale, sans serveur) */
  function trainerMode() { return get("trainerMode", false); }
  function setTrainerMode(v) { set("trainerMode", v); }

  /* Rôles et codes d'accès : learner / teacher / admin.
     L'administrateur gère le code admin et génère des codes enseignants. */
  const DEFAULT_ADMIN_CODE = "PULAR1987";
  function auth() {
    return get("auth", { adminCode: DEFAULT_ADMIN_CODE, codes: [] });
  }
  function saveAuth(a) { set("auth", a); }
  function role() {
    const r = get("role", "");
    if (r) return r;
    return trainerMode() ? "admin" : "learner";
  }
  function setRole(r) { set("role", r); }

  /* Contenus ajoutés par l'administrateur : {vocabulary: [], sessions: [],
     homeworks: [], corrections: {}, deletedVocab: [], deletedSessions: [],
     deletedHomeworks: []} */
  function content() {
    const defaults = {
      vocabulary: [], sessions: [], homeworks: [], courses: [], corrections: {},
      deletedVocab: [], deletedSessions: [], deletedHomeworks: [], deletedNews: [],
      news: [], audio: {}, dictFixes: {}, dictEdits: {}, pageNames: {}
    };
    const c = get("content", defaults);
    for (const k of Object.keys(defaults)) if (!(k in c)) c[k] = defaults[k];
    return c;
  }
  function saveContent(c) { set("content", c); }

  return { get, set, remove, reset, profile, progress, setProgress, quizStats,
           addQuizResult, questions, saveQuestions, homeworks, saveHomeworks, forum, saveForum,
           trainerMode, setTrainerMode, content, saveContent,
           DEFAULT_ADMIN_CODE, auth, saveAuth, role, setRole };
})();
