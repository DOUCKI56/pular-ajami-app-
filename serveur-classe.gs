/**
 * SALLE DE COURS CONNECTÉE + FORUM FULƁE — Serveur Google Apps Script (version 2)
 * ---------------------------------------------------------------------------
 * Cette version ajoute le Forum Fulɓe : les sujets et les réponses circulent
 * entre tous les appareils connectés (même adresse + même clé de classe).
 *
 * DÉPLOIEMENT :
 *   1. script.google.com → ouvrez votre projet (ou créez-en un)
 *   2. Collez TOUT ce code à la place de l'ancien
 *   3. Enregistrer (icône disquette)
 *   4. Déployer → Gérer les déploiements → ✏️ Modifier →
 *      Version : « Nouvelle version » → Déployer
 *      (⚠️ sans cette étape, l'ancienne version continue de tourner !)
 *   5. Copiez l'adresse /exec dans l'application :
 *      ⚙️ Paramètres → 🫀 Salle de cours connectée → adresse + clé de classe
 *
 * NOTE : si vous remplacez un ancien script qui contenait déjà des cours ou
 * des devoirs, renvoyez-les depuis l'appareil principal (boutons d'envoi)
 * après la mise à jour.
 */

var PREFIX_ = "salle-classe:";

function doGet(e) {
  try {
    var key = param_(e, "key");
    if (!key) return json_({ ok: false, error: "cle manquante" });
    var st = readStore_(key);
    var out = { ok: true, updatedAt: st.updatedAt || "" };
    ["content", "questions", "submissions", "forum"].forEach(function (f) {
      if (st.data[f] !== undefined) out[f] = st.data[f];
    });
    return json_(out);
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    var key = body.key ? String(body.key) : "";
    if (!key) return json_({ ok: false, error: "cle manquante" });
    var st = readStore_(key);
    ["content", "questions", "submissions", "forum"].forEach(function (f) {
      if (body[f] !== undefined) st.data[f] = body[f];
    });
    st.updatedAt = new Date().toISOString().slice(0, 16).replace("T", " ");
    writeStore_(key, st);
    return json_({ ok: true, updatedAt: st.updatedAt });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

/* ---------- Stockage (une « salle » par clé de classe) ---------- */

function readStore_(key) {
  var raw = props_().getProperty(PREFIX_ + key);
  if (raw) {
    try {
      var st = JSON.parse(raw);
      if (st && st.data) return st;
      return { data: st, updatedAt: "" };
    } catch (e) {}
  }
  return { data: {}, updatedAt: "" };
}

function writeStore_(key, st) {
  props_().setProperty(PREFIX_ + key, JSON.stringify(st));
}

function props_() {
  return PropertiesService.getScriptProperties();
}

function param_(e, name) {
  return e && e.parameter ? String(e.parameter[name] || "").trim() : "";
}

function json_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/* Utilitaire facultatif : effacer une salle (à lancer dans l'éditeur)
function viderSalle(key) {
  props_().deleteProperty(PREFIX_ + key);
  return "Salle vidée : " + key;
}
*/
