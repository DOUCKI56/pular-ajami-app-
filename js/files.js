/* Stockage des fichiers de cours (IndexedDB) — grande capacité, hors ligne.
   Les données binaires (base64) ne restent PAS dans localStorage : on y garde
   seulement les métadonnées. Repli sur mémoire si IndexedDB indisponible. */
const Files = (() => {
  "use strict";

  const NAME = "pular-ajami-files";
  const STORE = "files";
  let memory = {};
  let broken = (typeof indexedDB === "undefined");
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, 1);
      req.onupgradeneeded = () => {
        try { req.result.createObjectStore(STORE, { keyPath: "id" }); } catch (e) {}
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || "idb");
    });
    return dbp;
  }

  async function put(id, data) {
    if (broken) { memory[id] = data; return; }
    try {
      const db = await open();
      await new Promise((resolve, reject) => {
        const t = db.transaction(STORE, "readwrite");
        t.objectStore(STORE).put({ id: id, data: data });
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
      db.close();
    } catch (e) {
      broken = true;
      memory[id] = data;
    }
  }

  async function get(id) {
    if (broken) return memory[id] || "";
    try {
      const db = await open();
      const v = await new Promise((resolve, reject) => {
        const r = db.transaction(STORE).objectStore(STORE).get(id);
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
      db.close();
      return (v && v.data) || "";
    } catch (e) {
      return memory[id] || "";
    }
  }

  async function del(id) {
    delete memory[id];
    if (broken) return;
    try {
      const db = await open();
      await new Promise((resolve, reject) => {
        const t = db.transaction(STORE, "readwrite");
        t.objectStore(STORE).delete(id);
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
      db.close();
    } catch (e) {}
  }

  async function clear() {
    memory = {};
    if (broken) return;
    try {
      const db = await open();
      await new Promise((resolve, reject) => {
        const t = db.transaction(STORE, "readwrite");
        t.objectStore(STORE).clear();
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
      db.close();
    } catch (e) {}
  }

  /* Range les data URLs d'un contenu dans IndexedDB et les retire de l'objet
     (pour ne pas saturer localStorage). Retourne l'objet allégé. */
  async function detach(content) {
    if (!content) return content;
    if (content.courses) {
      for (const f of content.courses) {
        if (f.data) { await put(f.id, f.data); delete f.data; }
      }
    }
    if (content.audio) {
      for (const k of Object.keys(content.audio)) {
        const a = content.audio[k];
        if (a && a.data) { await put("audio:" + k, a.data); delete a.data; }
      }
    }
    if (content.images) { /* AJOUT IMAGES VOCABULAIRE */
      for (const k of Object.keys(content.images)) {
        const a = content.images[k];
        if (a && a.data) { await put("img:" + k, a.data); delete a.data; }
      }
    }
    for (const key of ["library", "media"]) {
      for (const f of content[key] || []) {
        if (f && f.data) { await put(f.id, f.data); delete f.data; }
      }
    }
    return content;
  }

  /* Réattache les data URLs (depuis IndexedDB) pour l'envoi/sync/export. */
  async function attach(content) {
    if (!content || !content.courses) return content;
    const courses = [];
    for (const f of content.courses) {
      if (f.data) { courses.push(f); continue; }
      const d = await get(f.id);
      courses.push(d ? Object.assign({}, f, { data: d }) : f);
    }
    let audio = content.audio;
    if (audio) {
      const out = {};
      for (const k of Object.keys(audio)) {
        const a = audio[k];
        if (a && a.data) { out[k] = a; continue; }
        const d = await get("audio:" + k);
        out[k] = d ? Object.assign({}, a, { data: d }) : a;
      }
      audio = out;
    }
    let images = content.images; /* AJOUT IMAGES VOCABULAIRE */
    if (images) {
      const out = {};
      for (const k of Object.keys(images)) {
        const a = images[k];
        if (a && a.data) { out[k] = a; continue; }
        const d = await get("img:" + k);
        out[k] = d ? Object.assign({}, a, { data: d }) : a;
      }
      images = out;
    }
    return Object.assign({}, content, { courses: courses, audio: audio, images: images });
  }

  return { put: put, get: get, del: del, clear: clear, attach: attach, detach: detach };
})();
