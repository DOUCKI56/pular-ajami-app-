/* i18n — langue d'affichage optionnelle : français (par défaut), العربية, pular ajami.
 * Traduction des textes d'interface (menu, titres, boutons) par remplacement exact.
 * Deux variantes pular : "ff" en ajami à caractères harmonisés (alphabet de Bamako, 1987 —
 * règles 8 et 9 respectées : hamza sous إࣹ pour e, jamais de soukoun initial, prénasalisées directes)
 * et "fl" en fulfulde latin. Les leçons et contenus pédagogiques restent dans leur langue d'origine. */
const I18N = (function () {
  const DICT = {
    ar: {
      "Accueil": "الرئيسية",
      "Lire — l'alphabet": "قراءة — الحروف",
      "Fiches pédagogiques": "البطاقات التعليمية",
      "Écrire — atelier": "الكتابة — الورشة",
      "Parler — prononciation": "التحدّث — النطق",
      "Réviser — quiz": "المراجعة — اختبار",
      "Salle de cours": "قاعة الدرس",
      "Poser une question": "طرح سؤال",
      "Déposer un devoir": "إيداع الواجب",
      "Documents (PDF)": "الوثائق (PDF)",
      "Partager (QR)": "مشاركة (QR)",
      "À propos": "حول التطبيق",
      "Clavier ajami": "لوحة المفاتيح الأجَم",
      "Administration": "الإدارة",
      "Paramètres": "الإعدادات",
      "Lire": "قراءة",
      "Écrire": "كتابة",
      "Quiz": "اختبار",
      "Cours": "الدروس",
      "Installer": "تثبيت",
      "séances terminées": "دروس مكتملة",
      "lettres harmonisées": "حروف منسّقة",
      "quiz tentés": "اختبارات منجزة",
      "devoirs déposés": "واجبات مودَعة",
      "Commencer": "ابدأ",
      "Ouvrir": "افتح",
      "Se tester": "اختبر نفسك",
      "Entrer": "ادخل",
      "Télécharger": "تنزيل",
      "Découvrir": "اكتشف",
      "Partager": "مشاركة",
      "Enregistrer": "حفظ",
      "Apprenant": "المتعلّم",
      "Enseignant": "المعلّم",
      "Découvrez les lettres et les 4 consonnes prénasalisées de l'alphabet ajami harmonisé, leurs formes et leurs sons.": "اكتشف الحروف المنسّقة للأجَم والحروف الأنفية وأشكالها وأصواتها.",
      "Atelier d'écriture : entraînez-vous à tracer les lettres et les mots.": "ورشة الكتابة: تدرّب على رسم الحروف والكلمات.",
      "Écoutez la prononciation et enregistrez-vous.": "استمع إلى النطق وسجّل صوتك.",
      "Quiz de révision : alphabet, voyelles, vocabulaire.": "اختبارات مراجعة: الحروف، الحركات، المفردات.",
      "Posez vos questions aux formateurs.": "اطرح أسئلتك على المدرّبين.",
      "Déposez vos devoirs et consultez les corrections.": "أودع واجباتك واطّلع على التصحيحات.",
      "PDF et fichiers légers à télécharger.": "ملفات PDF خفيفة قابلة للتنزيل.",
      "Faites connaître l'ajami pulaar : envoyez l'application à vos contacts.": "عرِّف الناس بالأجَم البولاري: أرسل التطبيق إلى معارفك.",
      "Histoire de l'écriture ajami pulaar et mission de cette application.": "تاريخ كتابة الأجَم البولاري ورسالة هذا التطبيق.",
      "📥 Documents téléchargeables": "📥 الوثائق القابلة للتنزيل",
      "Fichiers légers (quelques Ko) consultables hors ligne. Les PDF sont aussi imprimables.": "ملفات خفيفة تعمل دون اتصال، والملفات PDF قابلة للطباعة.",
      "⚙️ Paramètres": "⚙️ الإعدادات",
      "Votre nom d'apprenant": "اسمك كمتعلّم",
      "Mon rôle": "دوري",
      "Vous êtes :": "أنت:",
      "Revenir en simple apprenant": "العودة إلى متعلّم بسيط",
      "Réinitialiser": "إعادة التهيئة",
      "Tout réinitialiser": "إعادة تهيئة كل شيء",
      "🏫 Salle de cours connectée": "🏫 قاعة الدرس المتصلة",
      "💾 Enregistrer la connexion": "💾 حفظ الاتصال",
      "⬇️ Recevoir les contenus de la classe": "⬇️ استقبال محتوى الصف",
      "🖨️ Imprimer l'affiche": "🖨️ طباعة الملصق",
      "📤 Partager le lien": "📤 مشاركة الرابط",
      "⌨️ Activer le clavier ajami": "⌨️ تفعيل لوحة المفاتيح الأجَم"
    },
    ff: {
      "Accueil": "گَلّࣹ",
      "Guide d'utilisation": "هُوتٝرْدࣹ",
      "Lire — l'alphabet": "جَنْنگُگٝلْ — أَلْكُلࣹ",
      "Fiches pédagogiques": "جَنْنگِرْطࣹ",
      "Écrire — atelier": "وِنْندُگٝلْ — گٝلّٝورْدࣹ",
      "Parler — prononciation": "وٝوْلُگٝلْ",
      "Réviser — quiz": "رࣹوْتَگٝلْ — لَنّدااجِ",
      "Salle de cours": "سُودُ جَنْنگِرْطࣹ",
      "Poser une question": "نُلَلْ",
      "Déposer un devoir": "هَكُّدࣹ گَلَّلْ",
      "Documents (PDF)": "بِنّدِ (PDF)",
      "Partager (QR)": "يَلْتِندࣹ (QR)",
      "À propos": "كٝ فࣹوْتِ إࣹ",
      "Clavier ajami": "ݧٝگِّرْدࣹ أَجَمْ",
      "Administration": "نݝُنࢠُّدِ",
      "Paramètres": "تࣹيْلْتُگٝلْ",
      "Lire": "جَنْنگُگٝلْ",
      "Écrire": "وِنْندُگٝلْ",
      "Quiz": "لَنّدااجِ",
      "Cours": "جَنْنگِرْطࣹ",
      "Installer": "أَافْدࣹ",
      "séances terminées": "جَنْنگِرْطࣹ طِمُّطࣹ",
      "lettres harmonisées": "أَلْكُلࣹ أَجَمْ",
      "quiz tentés": "لَنّدااجِ گَاݧِيطِ",
      "devoirs déposés": "گَلّࣹ نࣹلْدااطࣹ",
      "Commencer": "فُطَّا",
      "Ouvrir": "أُدِّتْ",
      "Entrer": "نَاتْ",
      "Télécharger": "أَادّٝ",
      "Découvrir": "أَنّدُ",
      "Partager": "يَلْتِندࣹ",
      "Enregistrer": "دَنّدُ",
      "Apprenant": "جَنّٝووٝ",
      "Enseignant": "جَنْنگِنٝووٝ"
    },
    fl: {
      "Accueil": "Galle",
      "Guide d'utilisation": "Hootorde",
      "Lire — l'alphabet": "Janngugol — Alkule",
      "Fiches pédagogiques": "Janngirɗe",
      "Écrire — atelier": "Windugol — Gollorde",
      "Parler — prononciation": "Wowlugol",
      "Réviser — quiz": "Rewtagol — Lanndaaji",
      "Salle de cours": "Suudu janngirde",
      "Poser une question": "Nulal",
      "Déposer un devoir": "Hokkude gollal",
      "Documents (PDF)": "Binndi (PDF)",
      "Partager (QR)": "Yaltinde (QR)",
      "À propos": "Ko fayti e",
      "Clavier ajami": "Ñoggirde ajami",
      "Administration": "Njuɓɓudi",
      "Paramètres": "Teeltugol",
      "Lire": "Janngugol",
      "Écrire": "Windugol",
      "Quiz": "Lanndaaji",
      "Cours": "Janngirɗe",
      "Installer": "Aafde",
      "séances terminées": "janngirɗe timmuɗe",
      "lettres harmonisées": "alkule ajami",
      "quiz tentés": "lanndaaji gaañiiɗi",
      "devoirs déposés": "golle neldaaɗe",
      "Commencer": "Fuɗɗaa",
      "Ouvrir": "Uddit",
      "Entrer": "Naat",
      "Télécharger": "Aaddo",
      "Découvrir": "Anndu",
      "Partager": "Yaltinde",
      "Enregistrer": "Danndu",
      "Apprenant": "Janngoowo",
      "Enseignant": "Jannginoowo"
    },
    en: {
      "Accueil": "Home",
      "Lire — l'alphabet": "Read — Alphabet",
      "Fiches pédagogiques": "Teaching cards",
      "Écrire — atelier": "Write — Workshop",
      "Parler — prononciation": "Speak — Pronunciation",
      "Réviser — quiz": "Revise — Quiz",
      "Salle de cours": "Classroom",
      "Poser une question": "Ask a question",
      "Déposer un devoir": "Submit homework",
      "Documents (PDF)": "Documents (PDF)",
      "Partager (QR)": "Share (QR)",
      "À propos": "About",
      "Clavier ajami": "Ajami keyboard",
      "Administration": "Administration",
      "Paramètres": "Settings",
      "Lire": "Read",
      "Écrire": "Write",
      "Quiz": "Quiz",
      "Cours": "Lessons",
      "Installer": "Install",
      "séances terminées": "lessons completed",
      "lettres harmonisées": "harmonized letters",
      "quiz tentés": "quizzes attempted",
      "devoirs déposés": "homework submitted",
      "Commencer": "Start",
      "Ouvrir": "Open",
      "Se tester": "Test yourself",
      "Entrer": "Enter",
      "Télécharger": "Download",
      "Découvrir": "Discover",
      "Partager": "Share",
      "Enregistrer": "Save",
      "Apprenant": "Learner",
      "Enseignant": "Teacher",
      "Découvrez les lettres et les 4 consonnes prénasalisées de l'alphabet ajami harmonisé, leurs formes et leurs sons.": "Discover the letters and the 4 prenasalized consonants of the harmonized Ajami alphabet, their shapes and their sounds.",
      "Atelier d'écriture : entraînez-vous à tracer les lettres et les mots.": "Writing workshop: practise tracing letters and words.",
      "Écoutez la prononciation et enregistrez-vous.": "Listen to the pronunciation and record yourself.",
      "Quiz de révision : alphabet, voyelles, vocabulaire.": "Revision quizzes: alphabet, vowels, vocabulary.",
      "Posez vos questions aux formateurs.": "Ask your questions to the trainers.",
      "Déposez vos devoirs et consultez les corrections.": "Submit your homework and view the corrections.",
      "PDF et fichiers légers à télécharger.": "Light PDF files to download.",
      "Faites connaître l'ajami pulaar : envoyez l'application à vos contacts.": "Spread the word about Pular Ajami: send the app to your contacts.",
      "Histoire de l'écriture ajami pulaar et mission de cette application.": "History of Pular Ajami writing and the mission of this app.",
      "📥 Documents téléchargeables": "📥 Downloadable documents",
      "Fichiers légers (quelques Ko) consultables hors ligne. Les PDF sont aussi imprimables.": "Light files (a few KB) usable offline. PDFs can also be printed.",
      "⚙️ Paramètres": "⚙️ Settings",
      "Votre nom d'apprenant": "Your learner name",
      "Mon rôle": "My role",
      "Vous êtes :": "You are:",
      "Revenir en simple apprenant": "Switch back to simple learner",
      "Réinitialiser": "Reset",
      "Tout réinitialiser": "Reset everything",
      "🏫 Salle de cours connectée": "🏫 Connected classroom",
      "💾 Enregistrer la connexion": "💾 Save the connection",
      "⬇️ Recevoir les contenus de la classe": "⬇️ Receive class content",
      "🖨️ Imprimer l'affiche": "🖨️ Print the poster",
      "📤 Partager le lien": "📤 Share the link",
      "⌨️ Activer le clavier ajami": "⌨️ Activate the Ajami keyboard",
      "Guide d'utilisation": "User guide"
    },
  };

  const VIEWS = {
    ar: { accueil: "الرئيسية", lire: "قراءة", fiches: "البطاقات", ecrire: "الكتابة", parler: "التحدّث",
          reviser: "المراجعة", cours: "قاعة الدرس", formateurs: "المدرّبون", devoirs: "الواجبات",
          documents: "الوثائق", qrcode: "مشاركة", apropos: "حول", clavier: "لوحة المفاتيح",
          admin: "الإدارة", parametres: "الإعدادات", seance: "درس" },
    ff: { accueil: "گَلّࣹ", lire: "جَنْنگُگٝلْ", fiches: "جَنْنگِرْطࣹ", ecrire: "وِنْندُگٝلْ", parler: "وٝوْلُگٝلْ",
          reviser: "رࣹوْتَگٝلْ", cours: "سُودُ جَنْنگِرْطࣹ", formateurs: "نُلَلْ", devoirs: "گَلّࣹ",
          documents: "بِنّدِ", qrcode: "يَلْتِندࣹ", apropos: "كٝ فࣹوْتِ إࣹ", clavier: "ݧٝگِّرْدࣹ",
          admin: "نݝُنࢠُّدِ", parametres: "تࣹيْلْتُگٝلْ", seance: "جَنْنگِرْطࣹ" },
    fl: { accueil: "Galle", lire: "Janngugol", fiches: "Janngirɗe", ecrire: "Windugol", parler: "Wowlugol",
          reviser: "Rewtagol", cours: "Suudu janngirde", formateurs: "Nulal", devoirs: "Golle",
          documents: "Binndi", qrcode: "Yaltinde", apropos: "Ko fayti e", clavier: "Ñoggirde",
          admin: "Njuɓɓudi", parametres: "Teeltugol", seance: "Janngirde" },
    en: { accueil: "Home", lire: "Read", fiches: "Cards", ecrire: "Write", parler: "Speak",
          reviser: "Revise", cours: "Classroom", formateurs: "Trainers", devoirs: "Homework",
          documents: "Documents", qrcode: "Share", apropos: "About", clavier: "Keyboard",
          admin: "Administration", parametres: "Settings", seance: "Lesson" }
  };

  function lang() {
    if (typeof Store === "undefined") return "fr";
    const l = Store.get("uiLang", "fr");
    return (l === "ar" || l === "en" || l === "ff" || l === "fl") ? l : "fr";
  }

  function walk(node, dict, ajami) {
    if (!node || !node.childNodes) return;
    node.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        const raw = child.nodeValue;
        const key = raw.trim();
        if (key && dict[key] !== undefined) {
          child.nodeValue = raw.replace(key, dict[key]);
          if (ajami) {
            const p = child.parentElement;
            if (p && p.classList && typeof p.classList.add === "function") {
              p.classList.add("ajami");
              if (p.tagName === "OPTION" && p.parentElement && p.parentElement.classList && typeof p.parentElement.classList.add === "function") {
                p.parentElement.classList.add("ajami");
              }
            }
          }
        }
      } else if (child.nodeType === 1) {
        if ((child.tagName === "INPUT" || child.tagName === "TEXTAREA") && child.placeholder && dict[child.placeholder] !== undefined) {
          child.placeholder = dict[child.placeholder];
        } else {
          walk(child, dict, ajami);
        }
      }
    });
  }

  function apply(root) {
    const l = lang();
    const d = DICT[l];
    if (d) walk(root, d, l === "ff");
    if (l === "ff") transcribeLatin(root);
  }

  function applyChrome() {
    if (typeof document === "undefined") return;
    const side = document.querySelector(".sidebar");
    const tab = document.querySelector(".tabbar");
    const top = document.querySelector(".topbar");
    if (side) apply(side);
    if (tab) apply(tab);
    if (top) apply(top);
  }

  function viewTitle(view) {
    const d = VIEWS[lang()];
    return (d && d[view]) || view;
  }

  function setLang(l) {
    if (typeof Store !== "undefined") Store.set("uiLang", (l === "ar" || l === "en" || l === "ff" || l === "fl") ? l : "fr");
  }

  /* ---- Transcription automatique latin -> ajami (mode « Pular ajami ») ----
   * Objectif : promouvoir l'ajami à caractères harmonisés. Quand la langue
   * d'affichage est « Pular ajami » (ff), tout terme pular écrit en lettres
   * latines harmonisées (menus, vocabulaire, exemples, titres de cours...)
   * est automatiquement affiché en ajami harmonisé.
   * Zones préservées : les choix de quiz (marquage des bonnes réponses par
   * comparaison de texte) et les leçons (paires latin <-> ajami délibérées). */
  const LAT_EXTRA = { "iskaaka na": "تَالِبَاجٝ", "hendu": "هࣹنْندُ" };
  let _latDict = null;
  let _latRe = null;

  function latDict() {
    if (_latDict) return _latDict;
    const d = {};
    /* pular latin de l'interface (valeurs DICT.fl) -> ajami (valeurs DICT.ff) */
    for (const k in DICT.fl) {
      const lat = DICT.fl[k], aja = DICT.ff[k];
      if (typeof lat === "string" && typeof aja === "string") {
        const key = lat.toLowerCase().trim();
        if (key.length >= 2) d[key] = aja;
      }
    }
    /* vocabulaire et exemples des prénasalisées (graphies validées) */
    if (typeof DATA !== "undefined") {
      (DATA.vocabulary || []).forEach((w) => {
        if (w && w.latin && w.aj) { const key = String(w.latin).toLowerCase().trim(); if (key.length >= 2) d[key] = w.aj; }
      });
      (DATA.digraphs || []).forEach((g) => {
        if (g && g.ex && g.ex.latin && g.ex.aj) { const key = String(g.ex.latin).toLowerCase().trim(); if (key.length >= 2) d[key] = g.ex.aj; }
      });
    }
    for (const k in LAT_EXTRA) d[k] = LAT_EXTRA[k];
    _latDict = d;
    return d;
  }

  function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  function latRe() {
    if (_latRe) return _latRe;
    const src = Object.keys(latDict()).map(escRe).sort((a, b) => b.length - a.length).join("|");
    if (!src) { _latRe = /\u0000\u0000\u0000/; return _latRe; }
    try {
      _latRe = new RegExp("(?<![\\p{L}\\p{N}_])(" + src + ")(?![\\p{L}\\p{N}_])", "giu");
    } catch (e) {
      _latRe = new RegExp("\\b(" + src + ")\\b", "g");
    }
    return _latRe;
  }

  function skipField(el) {
    const t = el.tagName;
    return t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || t === "OPTION";
  }

  function inProtected(el) {
    let p = el;
    while (p) {
      if (p.classList && typeof p.classList.contains === "function" &&
          (p.classList.contains("quiz-choices") || p.classList.contains("lesson-text"))) return true;
      p = p.parentElement;
    }
    return false;
  }

  function transcribeLatin(root) {
    if (lang() !== "ff" || !root || !root.childNodes) return;
    const re = latRe();
    if (!re) return;
    if (root.nodeType === 1 && (skipField(root) || inProtected(root))) return;
    root.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        const txt = child.nodeValue;
        if (!txt || txt.trim().length < 2) return;
        const r = new RegExp(re.source, re.flags);
        if (!r.test(txt)) return;
        r.lastIndex = 0;
        const parent = child.parentElement;
        if (!parent || !parent.insertBefore || !parent.removeChild) return;
        const segs = [];
        let last = 0, m;
        while ((m = r.exec(txt)) !== null) {
          if (m.index > last) segs.push({ t: txt.slice(last, m.index) });
          segs.push({ t: latDict()[m[0].toLowerCase()], ajami: true });
          last = m.index + m[0].length;
        }
        if (last < txt.length) segs.push({ t: txt.slice(last) });
        segs.forEach((s) => {
          let n;
          if (s.ajami && typeof document !== "undefined" && document.createElement) {
            n = document.createElement("span");
            n.className = "ajami";
            if (n.setAttribute) n.setAttribute("lang", "ar");
            n.textContent = s.t;
          } else if (typeof document !== "undefined" && document.createTextNode) {
            n = document.createTextNode(s.t);
          } else {
            n = { nodeType: 3, nodeValue: s.t };
          }
          parent.insertBefore(n, child);
        });
        parent.removeChild(child);
      } else if (child.nodeType === 1) {
        if (skipField(child) || inProtected(child)) return;
        transcribeLatin(child);
      }
    });
  }

  return { lang, apply, applyChrome, viewTitle, setLang, transcribeLatin };
})();
