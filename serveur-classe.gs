/**
 * SALLE DE COURS CONNECTÉE + FORUM FULƁE — Google Apps Script
 * Basé sur le script d'origine (stockage via fichier Google Drive
 * « pular-ajami-classe.json ») : AUCUNE donnée n'est perdue.
 * Les ajouts sont marqués « AJOUT FORUM » et « AJOUT CODES PARTAGES ».
 *
 * MISE À JOUR (obligatoire pour que le changement s'applique) :
 *   Enregistrer 💾 → Déployer → Gérer les déploiements → ✏️ Modifier →
 *   Version : « Nouvelle version » → Déployer.
 */

const CLE = "trewq-pular-";

const NOM_FICHIER = "pular-ajami-classe.json";

function fichier() {
  const it = DriveApp.getFilesByName(NOM_FICHIER);
  return it.hasNext() ? it.next()
    : DriveApp.createFile(NOM_FICHIER, "{}", "application/json");
}

function lire() {
  try {
    return JSON.parse(fichier().getBlob().getDataAsString("UTF-8"));
  } catch (e) {
    return {};
  }
}

function ecrire(d) {
  fichier().setContent(JSON.stringify(d));
}

function repondre(o) {
  return ContentService.createTextOutput(JSON.stringify(o))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  if ((p.key || "") !== CLE) return repondre({ ok: false, error: "cle" });
  if (p.action === "get") {
    const d = lire();
    return repondre({
      ok: true,
      content: d.content || null,
      questions: d.questions || [],
      submissions: d.submissions || [],
      forum: d.forum || [], // AJOUT FORUM : renvoyer les sujets du Forum Fulɓe
      auth: d.auth || null, // AJOUT CODES PARTAGES : codes enseignants uniquement (jamais le code admin)
      updatedAt: d.updatedAt || ""
    });
  }
  return repondre({ ok: false, error: "action" });
}

function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents); }
  catch (err) { return repondre({ ok: false, error: "json" }); }
  if ((b.key || "") !== CLE) return repondre({ ok: false, error: "cle" });
  const d = lire();
  if (b.content) d.content = b.content;
  if (b.questions) d.questions = b.questions;
  if (b.submissions) d.submissions = b.submissions;
  if (b.forum) d.forum = b.forum; // AJOUT FORUM : enregistrer les sujets du Forum Fulɓe
  if (b.auth) d.auth = b.auth; // AJOUT CODES PARTAGES : enregistrer les codes enseignants
  d.updatedAt = new Date().toISOString();
  ecrire(d);
  return repondre({ ok: true, updatedAt: d.updatedAt });
}
