/* Salle de cours connectée — synchronisation via un petit serveur (Google Apps Script). */
const Sync = (function () {
  "use strict";

  const KEY = "pular-ajami.sync";
  const STATE = "pular-ajami.syncState";

  function get(k, d) {
    try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; }
    catch (e) { return d; }
  }
  function set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

  function cfg() {
    const c = get(KEY, {});
    return { url: String(c.url || "").trim(), key: String(c.key || "").trim() };
  }
  function state() {
    return get(STATE, { lastPull: "", lastPush: "", lastError: "" });
  }
  function saveState(patch) { set(STATE, Object.assign(state(), patch)); }
  function ready() { const c = cfg(); return !!(c.url && c.key); }
  function save(url, key) { set(KEY, { url: String(url || "").trim(), key: String(key || "").trim() }); }
  function disconnect() { localStorage.removeItem(KEY); localStorage.removeItem(STATE); }

  /* ---------- Fusion ---------- */

  function mergeContent(local, remote) {
    const out = local;
    const mergeList = (key, idOf) => {
      const ids = {};
      out[key].forEach((x) => { ids[idOf(x)] = true; });
      (remote[key] || []).forEach((x) => {
        const k = idOf(x);
        if (k && !ids[k]) { out[key].push(x); ids[k] = true; }
      });
    };
    mergeList("vocabulary", (w) => w.id || w.latin);
    mergeList("sessions", (s) => s.id);
    mergeList("homeworks", (h) => h.id);
    mergeList("courses", (f) => f.id);
    mergeList("news", (n) => n.id);
    ["deletedVocab", "deletedSessions", "deletedHomeworks", "deletedNews"].forEach((k) => {
      const seen = {};
      out[k].concat(remote[k] || []).forEach((x) => { seen[x] = true; });
      out[k] = Object.keys(seen);
    });
    const corr = remote.corrections || {};
    Object.keys(corr).forEach((k) => {
      if (!out.corrections[k] || corr[k].published) out.corrections[k] = corr[k];
    });
    const aud = remote.audio || {};
    Object.keys(aud).forEach((k) => { if (!out.audio[k]) out.audio[k] = aud[k]; });
    /* Corrections du dictionnaire (bouton ✏️ réservé admin/enseignants) : union, priorité au local */
    const dfx = remote.dictFixes || {};
    if (!out.dictFixes) out.dictFixes = {};
    Object.keys(dfx).forEach((k) => { if (!out.dictFixes[k]) out.dictFixes[k] = dfx[k]; });
    /* Éditions complètes du dictionnaire (latin, ajami, définition, ajouts, suppressions) : union, priorité au local */
    const ded = remote.dictEdits || {};
    if (!out.dictEdits) out.dictEdits = {};
    Object.keys(ded).forEach((k) => { if (!out.dictEdits[k]) out.dictEdits[k] = ded[k]; });
    /* Noms des pages personnalisés (Administration) : union, priorité au local */
    const pn = remote.pageNames || {};
    if (!out.pageNames) out.pageNames = {};
    Object.keys(pn).forEach((k) => { if (!out.pageNames[k]) out.pageNames[k] = pn[k]; });
    return out;
  }

  function replyKey(r) { return [r.name, r.date, r.text].join("|"); }

  function mergeQuestions(local, remote) {
    const map = {};
    local.forEach((q) => { map[q.id] = q; });
    let added = 0;
    remote.forEach((q) => {
      if (!map[q.id]) { map[q.id] = q; added++; return; }
      const cur = map[q.id];
      cur.replies = cur.replies || [];
      const seen = {};
      cur.replies.forEach((r) => { seen[replyKey(r)] = true; });
      (q.replies || []).forEach((r) => { if (!seen[replyKey(r)]) cur.replies.push(r); });
    });
    return { list: Object.keys(map).map((k) => map[k]), added: added };
  }

  function replyKey2(r) { return r.key || [r.name, r.date, r.text].join("|"); }

  /* Les suppressions circulent grâce à des marqueurs { deleted: true } :
     un sujet/réponse supprimé sur un appareil est effacé sur tous les autres,
     et ne peut pas réapparaître. */
  function mergeForum(local, remote) {
    const map = {};
    local.forEach((t) => { map[t.id] = t; });
    let added = 0;
    remote.forEach((t) => {
      if (!t || !t.id) return;
      const cur = map[t.id];
      if (t.deleted) { map[t.id] = t; return; }
      if (cur && cur.deleted) return;
      if (!cur) { map[t.id] = t; added++; return; }
      cur.replies = cur.replies || [];
      const byKey = {};
      cur.replies.forEach((r) => { byKey[replyKey2(r)] = r; });
      (t.replies || []).forEach((r) => {
        const k = replyKey2(r);
        if (!k) return;
        if (r.deleted) { byKey[k] = r; return; }
        if (byKey[k] && byKey[k].deleted) return;
        if (!byKey[k]) byKey[k] = r;
      });
      cur.replies = Object.keys(byKey).map((k) => byKey[k]);
    });
    return { list: Object.keys(map).map((k) => map[k]), added: added };
  }

  function mergeSubmissions(local, remote) {
    const map = {};
    local.forEach((s) => { map[s.id] = s; });
    let added = 0;
    remote.forEach((s) => {
      const cur = map[s.id];
      if (!cur) { map[s.id] = s; added++; }
      else if (s.corrected && !cur.corrected) map[s.id] = s;
    });
    return { list: Object.keys(map).map((k) => map[k]), added: added };
  }

  /* AJOUT CODES PARTAGES : fusion des codes enseignants (JAMAIS le code admin).
     Union par code ; le statut « utilisé » se propage pour garder l'usage unique ;
     les suppressions circulent via la liste deletedCodes. */
  function mergeAuth(local, remote) {
    const out = { adminCode: local.adminCode, codes: (local.codes || []).slice(), deletedCodes: (local.deletedCodes || []).slice() };
    let added = 0, updated = 0;
    (remote.deletedCodes || []).forEach((c) => {
      if (c && out.deletedCodes.indexOf(c) === -1) out.deletedCodes.push(c);
    });
    (remote.codes || []).forEach((e) => {
      if (!e || !e.code || out.deletedCodes.indexOf(e.code) !== -1) return;
      const cur = out.codes.find((x) => x.code === e.code);
      if (!cur) { out.codes.push(e); added++; return; }
      if (e.used && !cur.used) { cur.used = e.used; cur.by = e.by || cur.by; updated++; }
    });
    out.codes = out.codes.filter((x) => out.deletedCodes.indexOf(x.code) === -1);
    return { auth: out, added: added, updated: updated };
  }

  function applyRemote(d) {
    const summary = { content: 0, questions: 0, submissions: 0, forum: 0, auth: 0 };
    if (d.content) {
      if (typeof Files !== "undefined" && Files.detach) {
        return Files.detach(d.content).then((light) => {
          Store.saveContent(mergeContent(Store.content(), light));
          summary.content = 1;
          return restRemote(d, summary);
        });
      }
      Store.saveContent(mergeContent(Store.content(), d.content));
      summary.content = 1;
      return restRemote(d, summary);
    }
    return Promise.resolve(restRemote(d, summary));
  }

  function restRemote(d, summary) {
    if (d.questions && d.questions.length) {
      const m = mergeQuestions(Store.questions(), d.questions);
      Store.saveQuestions(m.list);
      summary.questions = m.added;
    }
    if (d.submissions && d.submissions.length) {
      const m = mergeSubmissions(Store.homeworks(), d.submissions);
      Store.saveHomeworks(m.list);
      summary.submissions = m.added;
    }
        if (d.forum && d.forum.length) {
      const m = mergeForum(Store.forum(), d.forum);
      Store.saveForum(m.list);
      summary.forum = m.added;
    }
    if (d.auth && typeof d.auth === "object") {
      const m = mergeAuth(Store.auth(), d.auth); /* AJOUT CODES PARTAGES */
      Store.saveAuth(m.auth);
      summary.auth = m.added + m.updated;
    }
    return summary;
  }

  /* ---------- Réseau ---------- */

  async function pull() {
    const c = cfg();
    if (!c.url || !c.key) return { ok: false, error: "config" };
    const u = c.url + (c.url.indexOf("?") === -1 ? "?" : "&") +
      "action=get&key=" + encodeURIComponent(c.key) + "&_=" + Date.now();
    try {
      const r = await fetch(u);
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "serveur");
      const summary = await applyRemote(d);
      saveState({ lastPull: now(), lastError: "" });
      return { ok: true, summary: summary, updatedAt: d.updatedAt || "" };
    } catch (e) {
      saveState({ lastError: String(e.message || e) });
      return { ok: false, error: String(e.message || e) };
    }
  }

  async function push(what) {
    const c = cfg();
    if (!c.url || !c.key) return { ok: false, error: "config" };
    const w = what || ["content", "questions", "submissions"];
    const body = { key: c.key };
    if (w.indexOf("content") !== -1) {
      body.content = (typeof Files !== "undefined" && Files.attach)
        ? await Files.attach(Store.content())
        : Store.content();
    }
    if (w.indexOf("questions") !== -1) body.questions = Store.questions();
    if (w.indexOf("submissions") !== -1) body.submissions = Store.homeworks();
    if (w.indexOf("forum") !== -1) body.forum = Store.forum();
    if (w.indexOf("auth") !== -1) { /* AJOUT CODES PARTAGES : codes enseignants uniquement, jamais le code admin */
      const a = Store.auth();
      body.auth = { codes: a.codes || [], deletedCodes: a.deletedCodes || [] };
    }
    try {
      const r = await fetch(c.url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(body)
      });
      const d = await r.json();
      if (!d.ok) throw new Error(d.error || "serveur");
      saveState({ lastPush: now(), lastError: "" });
      return { ok: true, updatedAt: d.updatedAt || "" };
    } catch (e) {
      saveState({ lastError: String(e.message || e) });
      return { ok: false, error: String(e.message || e) };
    }
  }

  function now() {
    return new Date().toISOString().slice(0, 16).replace("T", " ");
  }

  return { cfg: cfg, state: state, save: save, disconnect: disconnect, ready: ready,
           pull: pull, push: push, applyRemote: applyRemote,
           mergeContent: mergeContent, mergeQuestions: mergeQuestions, mergeSubmissions: mergeSubmissions,
           mergeForum: mergeForum, mergeAuth: mergeAuth };
})();
