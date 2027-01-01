/* Pular Ajami — application de apprentissage (PWA, sans backend). */
(function () {
  "use strict";

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const main = $("#main");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const aj = (s) => '<span class="ajami">' + esc(s) + "</span>";
  /* mode « Pular ajami » : l'ajami doit dominer l'affichage (lire, écrire...) */
  const isFf = () => (typeof I18N !== "undefined" && I18N.lang() === "ff");
  let SYL = []; // syllabaire complet (Lire) : [{aj, lat}, ...]
  /* liste partagée des 182 syllabes (26 lettres x 7 formes) : Lire + Administration (audio) */
  function sylFormsList() {
    const FORMS = [
      { d: "\u064e", v: "a" }, { d: "\u064f", v: "u" }, { d: "\u0650", v: "i" },
      { d: "\u065d", v: "o" }, { d: "\u08f9", v: "e" },
      { d: "\u0651", v: null }, { d: "\u0652", v: null },
    ];
    const out = [];
    D.alphabet.forEach((L) => {
      const base = L.latin;
      FORMS.forEach((f) => {
        const lat = f.v ? base + f.v : (f.d === "\u0651" ? (L.prenasal ? base[0] + base : base + base) : base);
        out.push({ aj: L.aj + f.d, lat: lat });
      });
    });
    return out;
  }
  const today = () => new Date().toISOString().slice(0, 10);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const ROLE_LABEL = { learner: "Apprenant", teacher: "Enseignant", admin: "Administrateur" };
  const genCode = () => {
    const cs = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    let out = "";
    for (let i = 0; i < 6; i++) out += cs[Math.floor(Math.random() * cs.length)];
    return out;
  };
  function applyAccessCode(code) {
    code = String(code || "").trim().toUpperCase();
    if (!code) return "empty";
    const a = Store.auth();
    if (code === a.adminCode) {
      const first = a.adminCode === Store.DEFAULT_ADMIN_CODE;
      Store.setRole("admin");
      if (first) alert("Bienvenue, administrateur ! Changez le code par défaut dans « Gestion des enseignants et administrateurs ».");
      return "admin";
    }
    const entry = a.codes.find((x) => x.code === code && !x.used);
    if (!entry) return "bad";
    entry.used = today();
    entry.by = Store.profile().name || "enseignant";
    Store.saveAuth(a);
    Store.setRole("teacher");
    /* AJOUT CODES PARTAGES : propager l'utilisation du code vers la Salle de cours */
    if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["auth"]);
    return "teacher";
  }

  /* ---------- Données fusionnées (base + contenus de l'administrateur) ---------- */
  let D = {};

  function buildData() {
    const c = Store.content();
    const applyCorrection = (h) => (c.corrections[h.id] ? Object.assign({}, h, { correction: c.corrections[h.id] }) : h);
    D = {
      alphabet: DATA.alphabet,
      vowels: DATA.vowels,
      digraphs: DATA.digraphs,
      rules: DATA.rules,
      meta: DATA.meta,
      numbers: DATA.numbers,
      practice: DATA.practice,
      library: c.library || [],
      media: c.media || [],
      docs: DATA.docs,
      trainers: DATA.trainers,
      vocabulary: DATA.vocabulary.filter((w) => !c.deletedVocab.includes(w.latin))
        .map((w) => c.vocabulary.find((x) => x.replaces === w.latin || (x.id || x.latin) === (w.id || w.latin)) || w)
        .concat(c.vocabulary.filter((x) => !x.replaces)),
      sessions: DATA.sessions.filter((s) => !c.deletedSessions.includes(s.id))
        .map((s) => c.sessions.find((x) => x.id === s.id) || s)
        .concat(c.sessions.filter((x) => !DATA.sessions.some((d) => d.id === x.id))),
      homeworks: DATA.homeworks.filter((h) => !c.deletedHomeworks.includes(h.id))
        .map(applyCorrection)
        .concat(c.homeworks.map(applyCorrection)),
      news: (c.news || []).filter((n) => !(c.deletedNews || []).includes(n.id))
    };
  }
  buildData();

  /* États d'édition (boutons ✏️ Modifier de l'administration) */
  let editSessionId = null, editVocabId = null;

  /* ---------- Navigation ---------- */
  const routes = {};
  const binders = {};

  function nav() {
    const hash = location.hash.replace(/^#\/?/, "") || "accueil";
    const view = routes[hash] ? hash : "accueil";
    $$(".sidebar a, .tabbar a").forEach((a) =>
      a.classList.toggle("active", a.dataset.nav === view));
    $$(".sidebar a[data-nav='admin'], .tabbar a[data-nav='admin']").forEach((a) => {
      if (a.parentElement) a.parentElement.style.display = Store.role() === "learner" ? "none" : "";
    });
    main.innerHTML = routes[view]();
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    if (innerWidth < 900) closeSidebar();
    if (binders[view]) binders[view]();
    if (typeof I18N !== "undefined") {
      I18N.apply(main);
      document.title = "Pular Ajami — " + I18N.viewTitle(view);
    } else {
      document.title = "Pular Ajami — " + view.charAt(0).toUpperCase() + view.slice(1);
    }
  }

  function closeSidebar() {
    $("#sidebar").classList.remove("open");
    $("#backdrop").hidden = true;
  }

  /* ---------- Synthèse vocale (approximation via la voix française) ---------- */
  function speak(text) {
    if (!("speechSynthesis" in window)) {
      alert("La synthèse vocale n'est pas disponible sur cet appareil.");
      return;
    }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "fr-FR";
    u.rate = 0.8;
    speechSynthesis.speak(u);
  }

  /* RÈGLE DIRECTION : en pular, le « e » se prononce « é » partout et pour tout.
     La voix robot (française) lit donc le pular via cette transcription : e → é, E → É.
     Appliquée UNIQUEMENT aux mots pular, jamais aux textes français d'accompagnement. */
  function pularTTS(t) {
    return String(t || "").replace(/e/g, "é").replace(/E/g, "É");
  }

  /* ---------- Écriture (canvas) ---------- */
  let drawing = false;
  function initBoard(canvas) {
    const ctx = canvas.getContext("2d");
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#0e7c66";
    let erasing = false; /* gomme : efface partiellement sans toucher au bouton Effacer (tout) */
    const ERASER_W = 22;
    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      return [((e.touches ? e.touches[0].clientX : e.clientX) - r.left) * (canvas.width / r.width),
              ((e.touches ? e.touches[0].clientY : e.clientY) - r.top) * (canvas.height / r.height)];
    };
    const start = (e) => {
      drawing = true;
      ctx.beginPath();
      ctx.moveTo(...pos(e));
      ctx.globalCompositeOperation = erasing ? "destination-out" : "source-over";
      ctx.lineWidth = erasing ? ERASER_W : 5;
      e.preventDefault();
    };
    const move = (e) => { if (!drawing) return; ctx.lineTo(...pos(e)); ctx.stroke(); e.preventDefault(); };
    const stop = () => { drawing = false; };
    canvas.addEventListener("mousedown", start);
    canvas.addEventListener("mousemove", move);
    canvas.addEventListener("mouseup", stop);
    canvas.addEventListener("mouseleave", stop);
    canvas.addEventListener("touchstart", start, { passive: false });
    canvas.addEventListener("touchmove", move, { passive: false });
    canvas.addEventListener("touchend", stop);
    const clear = $("#clearBoard");
    if (clear) clear.addEventListener("click", () => ctx.clearRect(0, 0, canvas.width, canvas.height));
    const save = $("#saveBoard");
    if (save) save.addEventListener("click", () => {
      const a = document.createElement("a");
      a.download = "ecriture-pular-ajami.png";
      a.href = canvas.toDataURL("image/png");
      a.click();
    });
    $$("#penRow [data-pen]").forEach((b) =>
      b.addEventListener("click", () => {
        ctx.strokeStyle = b.dataset.pen;
        erasing = false;
        canvas.style.cursor = "crosshair";
        $$("#penRow [data-pen]").forEach((x) => x.classList.remove("active"));
        b.classList.add("active");
      }));
    const eraser = $("#eraserBoard");
    if (eraser) eraser.addEventListener("click", () => {
      erasing = true;
      canvas.style.cursor = "cell";
      $$("#penRow [data-pen]").forEach((x) => x.classList.remove("active"));
      eraser.classList.add("active");
    });
  }

  /* ---------- Enregistrement audio ---------- */
  let mediaRecorder = null, chunks = [], recordUrl = null;
  async function toggleRecord() {
    const btn = $("#recordBtn"), player = $("#recordPlayer");
    if (!navigator.mediaDevices || !window.MediaRecorder) {
      alert("L'enregistrement n'est pas disponible sur cet appareil.");
      return;
    }
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorder = new MediaRecorder(stream);
      chunks = [];
      mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordUrl) URL.revokeObjectURL(recordUrl);
        recordUrl = URL.createObjectURL(new Blob(chunks, { type: "audio/webm" }));
        player.src = recordUrl;
        player.hidden = false;
        btn.textContent = "🎤 Enregistrer à nouveau";
        btn.classList.remove("recording");
      };
      mediaRecorder.start();
      btn.textContent = "⏹ Arrêter l'enregistrement";
      btn.classList.add("recording");
    } catch {
      alert("Impossible d'accéder au micro. Vérifiez les autorisations.");
    }
  }

  /* ---------- Quiz ---------- */
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const QUIZ_BANKS = {
    alphabet: {
      title: "Quiz — Alphabet harmonisé",
      make() {
        return DATA.alphabet.map((L) => {
          if (Math.random() < 0.5) {
            return {
              q: "Quelle lettre correspond au son « " + L.latin + " » ?",
              display: esc(L.latin), opts: shuffle(DATA.alphabet).filter((o) => o.aj !== L.aj).slice(0, 3).map((o) => o.aj).concat([L.aj]),
              answer: L.aj, isAjami: true, explain: L.latin + " = " + L.aj + " (" + L.name + ")"
            };
          }
          return {
            q: "Quel est le son de cette lettre ?",
            display: esc(L.aj), isAjami: true, answer: L.latin,
            opts: shuffle(DATA.alphabet).filter((o) => o.latin !== L.latin).slice(0, 3).map((o) => o.latin).concat([L.latin]),
            explain: L.aj + " se prononce « " + L.latin + " » (" + L.name + ")"
          };
        });
      }
    },
    voyelles: {
      title: "Quiz — Voyelles et diacritiques",
      make() {
        const qs = D.vowels.list.map((v) => ({
          q: "Quelle voyelle représente ce diacritique ?",
          display: esc(v.aj), isAjami: true, answer: v.sound,
          opts: shuffle(["a", "i", "u", "e (Teral)", "e (Nèènè)", "o (Toral ٝ)", "o (Toral ࣷ)"]).filter((o) => o !== v.sound).slice(0, 3).concat([v.sound]),
          explain: v.name + " = " + v.sound
        }));
        D.vowels.lengthening.rows.forEach((r) => {
          qs.push({
            q: "Quelle voyelle longue représente ce signe ?",
            display: esc(r.aj), isAjami: true, answer: r.latin,
            opts: shuffle(["aa", "ee", "ii", "oo", "uu", "èè"]).filter((o) => o !== r.latin).slice(0, 3).concat([r.latin]),
            explain: esc(r.aj) + " = " + r.latin
          });
        });
        return qs;
      }
    },
    vocabulaire: {
      title: "Quiz — Vocabulaire",
      make() {
        return D.vocabulary.map((w) => {
          if (Math.random() < 0.5) {
            return {
              q: "Que signifie ce mot ?",
              display: esc(w.aj), isAjami: true, answer: w.fr + " (" + w.latin + ")",
              opts: shuffle(D.vocabulary).filter((o) => o.fr !== w.fr).slice(0, 3).map((o) => o.fr + " (" + o.latin + ")").concat([w.fr + " (" + w.latin + ")"]),
              explain: esc(w.aj) + " = " + w.fr + " (" + w.latin + ")"
            };
          }
          return {
            q: "Comment écrit-on « " + w.fr + " » (" + w.latin + ") en ajami ?",
            display: esc(w.latin) + " — " + esc(w.fr), isAjami: false, answer: w.aj,
            opts: shuffle(D.vocabulary).filter((o) => o.aj !== w.aj).slice(0, 3).map((o) => o.aj).concat([w.aj]),
            explain: w.latin + " = " + esc(w.aj)
          };
        });
      }
    },
    mots: {
      title: "Quiz — Révision générale (mots)",
      make() {
        const qs = QUIZ_BANKS.vocabulaire.make();
        return qs.concat(QUIZ_BANKS.alphabet.make().slice(0, 8));
      }
    }
  };

  let quiz = null;
  function startQuiz(bankId) {
    const bank = QUIZ_BANKS[bankId];
    const items = shuffle(bank.make()).slice(0, 12);
    quiz = { bankId, items, index: 0, right: 0, answered: false, log: [] };
    renderQuiz();
  }

  function renderQuiz() {
    const total = quiz.items.length;
    if (quiz.index >= total) {
      Store.addQuizResult(quiz.bankId, total, quiz.right);
      const pct = Math.round(100 * quiz.right / total);
      main.innerHTML =
        '<h1>Résultat</h1>' +
        '<div class="card" style="text-align:center">' +
        '<div style="font-size:3rem;font-weight:800;color:var(--green-dark)">' + pct + " %</div>" +
        "<p>" + quiz.right + " bonnes réponses sur " + total + "</p>" +
        '<p class="muted">' + (pct >= 80 ? "Excellent ! Vous maîtrisez." : pct >= 50 ? "Continuez, revenez réviser." : "Relisez la leçon puis réessayez.") + "</p>" +
        '<div style="margin-top:14px"><button class="btn" id="retryQuiz">Recommencer</button> ' +
        '<a class="btn ghost" href="#/reviser">Choisir un autre quiz</a></div></div>' +
        (quiz.log.length ? '<h2>Détail des réponses</h2>' +
          quiz.log.map((l) =>
            '<div class="card list-item"><strong>' + l.q + "</strong><br>" +
            '<span class="' + (l.ok ? "badge ok" : "badge warn") + '">' + (l.ok ? "Correct" : "Incorrect") + "</span> " +
            "<span>" + (l.isAjami ? aj(l.given) : esc(l.given)) + "</span><br>" +
            '<span class="muted">' + l.explain + "</span></div>").join("") : "");
      $("#retryQuiz").addEventListener("click", () => startQuiz(quiz.bankId));
      return;
    }
    const item = quiz.items[quiz.index];
    main.innerHTML =
      '<h1>' + QUIZ_BANKS[quiz.bankId].title + "</h1>" +
      '<div class="progressbar"><div style="width:' + (100 * quiz.index / total) + '%"></div></div>' +
      '<p class="muted" style="margin:8px 0">' + (quiz.index + 1) + " / " + total + " — score : " + quiz.right + "</p>" +
      '<div class="card"><p>' + esc(item.q) + "</p>" +
      '<div class="' + (item.isAjami ? "quiz-ajami ajami" : "quiz-ajami") + '">' + item.display + "</div>" +
      '<div class="quiz-choices">' + item.opts.map((o, i) =>
        '<button data-i="' + i + '" class="' + (item.isAjami ? "ajami" : "") + '">' + esc(o) + "</button>").join("") +
      "</div></div>";
    $$(".quiz-choices button").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (quiz.answered) return;
        quiz.answered = true;
        const given = item.opts[+btn.dataset.i];
        const ok = given === item.answer;
        if (ok) quiz.right++;
        quiz.log.push({ q: item.q, given, ok, isAjami: item.isAjami, explain: item.explain });
        $$(".quiz-choices button").forEach((b) => {
          b.disabled = true;
          if (b.textContent === item.answer) b.classList.add("correct");
          else if (b === btn) b.classList.add("wrong");
        });
        setTimeout(() => { quiz.index++; quiz.answered = false; renderQuiz(); }, ok ? 600 : 1500);
      });
    });
  }

  /* ---------- Vues ---------- */

  routes.accueil = function () {
    const p = Store.profile();
    const prog = Store.progress();
    const done = Object.keys(prog).filter((k) => prog[k].done).length;
    const stats = Store.quizStats();
    const quizzes = Object.keys(stats).length;
    const nbQ = Store.questions().length;
    const nbH = Store.homeworks().length;
    /* Rappel de sauvegarde sur l'Accueil (administrateur, tous les 30 jours) */
    const lastExpA = (Store.role() === "admin") ? Store.get("lastExportAt", "") : "";
    const daysA = lastExpA ? Math.floor((Date.now() - new Date(lastExpA.replace(" ", "T")).getTime()) / 86400000) : null;
    const saveAlert = (Store.role() === "admin" && (!lastExpA || (daysA !== null && daysA >= 30)))
      ? '<div class="card" style="border-left:4px solid #e0a800"><h3>🛡️ Rappel de sauvegarde</h3><p class="muted">' + (!lastExpA ? "Vous n'avez encore jamais exporté vos contenus." : "Votre dernière sauvegarde date du " + esc(lastExpA) + " (il y a " + daysA + " jours).") + ' Exportez-les en un fichier et envoyez-le sur WhatsApp ou par e-mail pour ne rien perdre, même si vous changez de téléphone.</p><a class="btn small" href="#/admin">⬇️ Exporter maintenant dans 🔐 Administration</a></div>'
      : "";
    return (
      '<h1>Élève, ' + esc(p.name || "apprenant") + ' !</h1>' +
      '<p class="lead">Bienvenue dans votre application d\'apprentissage du <strong>pular</strong> écrit en <strong>ajami harmonisé</strong> (norme JCMWA 1998).</p>' +
      saveAlert +
      '<div class="stats">' +
      '<div class="stat"><div class="num">' + done + " / " + D.sessions.length + '</div><div class="lbl">séances terminées</div></div>' +
      '<div class="stat"><div class="num">' + DATA.alphabet.length + '</div><div class="lbl">lettres harmonisées</div></div>' +
      '<div class="stat"><div class="num">' + quizzes + '</div><div class="lbl">quiz tentés</div></div>' +
      '<div class="stat"><div class="num">' + nbH + '</div><div class="lbl">devoirs déposés</div></div>' +
      "</div>" +
      '<p class="muted" style="text-align:center">👁️ Visites du site : <strong class="visit-count">' + (visitCount === null ? "\u2026" : visitCount) + "</strong> <span class=\"muted\">(compteur anonyme et public)</span></p>" +
      '<div class="section grid cols2">' +
      '<div class="card"><h3>📖 Lire</h3><p class="muted">Découvrez les lettres et les 4 consonnes prénasalisées de l\'alphabet ajami harmonisé, leurs formes et leurs sons.</p><a class="btn small" href="#/lire">Commencer</a></div>' +
      '<div class="card"><h3>✍️ Écrire</h3><p class="muted">Atelier d\'écriture : entraînez-vous à tracer les lettres et les mots.</p><a class="btn small" href="#/ecrire">Ouvrir</a></div>' +
      '<div class="card"><h3>🗣️ Parler</h3><p class="muted">Écoutez la prononciation et enregistrez-vous.</p><a class="btn small" href="#/parler">Ouvrir</a></div>' +
      '<div class="card"><h3>🎯 Réviser</h3><p class="muted">Quiz de révision : alphabet, voyelles, vocabulaire.</p><a class="btn small" href="#/reviser">Se tester</a></div>' +
      '<div class="card"><h3>🏫 Salle de cours</h3><p class="muted">' + D.sessions.length + ' séances guidées, du débutant à l\'avancé.</p><a class="btn small" href="#/cours">Entrer</a></div>' +
      '<div class="card"><h3>📖 <span>Dictionnaire</span></h3><p class="muted">Le dictionnaire pular → ajami : ' + ((typeof DATA !== "undefined" && DATA.dictionnaire) ? DATA.dictionnaire.length : 0) + ' mots-entrées en caractères harmonisés.</p><a class="btn small" href="#/dictionnaire">Ouvrir</a></div>' +
      '<div class="card"><h3>📕 <span>Coran</span></h3><p class="muted">Le Coran en pular ajami harmonisé : ' + D.sessions.filter((s) => /Sourate|Coran/.test(s.title)).length + ' séances de lecture.</p><a class="btn small" href="#/coran">Ouvrir</a></div>' +
      '<div class="card"><h3>🕌 Les 40 Nawawi</h3><p class="muted">Les 40 hadiths d\'An-Nawawi et les additions d\'Ibn Rajab, en arabe et pular ajami — document imprimable (50 séances dans la Salle de cours).</p><a class="btn small" href="docs/Les_40_Nawawi_Pular_Ajami.html">Lire le document</a></div>' +
      '<div class="card"><h3>📗 Fiches pédagogiques</h3><p class="muted">Les fiches de la méthode, prêtes pour la classe.</p><a class="btn small" href="#/fiches">Ouvrir</a></div>' +
      '<div class="card"><h3>📚 Bibliothèque</h3><p class="muted">Toutes les séances et œuvres classées par niveau.</p><a class="btn small" href="#/bibliotheque">Ouvrir</a></div>' +
      '<div class="card"><h3>🎬 Médiathèque</h3><p class="muted">Audios, prononciations et médias de l\'application.</p><a class="btn small" href="#/mediatheque">Ouvrir</a></div>' +
      '<div class="card"><h3>🌍 Forum Fulɓe</h3><p class="muted">Le lieu d\'échange de tous les Fulɓe du monde.</p><a class="btn small" href="#/forum">Participer</a></div>' +
      '<div class="card"><h3>⌨️ Clavier ajami (CaramBolfubhe)</h3><p class="muted">Écrivez en pular ajami harmonisé, même sans clavier installé.</p><a class="btn small" href="#/clavier">Ouvrir</a></div>' +
      '<div class="card"><h3>💬 Formateurs</h3><p class="muted">' + (nbQ ? nbQ + " question(s) posée(s)." : "Posez vos questions aux formateurs.") + '</p><a class="btn small" href="#/formateurs">Poser une question</a></div>' +
      '<div class="card"><h3>📤 Devoirs</h3><p class="muted">Déposez vos devoirs et consultez les corrections.</p><a class="btn small" href="#/devoirs">Ouvrir</a></div>' +
      '<div class="card"><h3>📥 Documents</h3><p class="muted">PDF et fichiers légers à télécharger.</p><a class="btn small" href="#/documents">Télécharger</a></div>' +
      '<div class="card"><h3>📰 <span>Infos peuls</span></h3><p class="muted">Les actualités des Fulɓe, en pular ajami.</p><a class="btn small" href="#/kumpite">Lire les actualités</a></div>' +
      '<div class="card"><h3>📲 Partager</h3><p class="muted">Faites connaître l\'ajami pulaar : envoyez l\'application à vos contacts.</p><button class="btn gold" id="shareApp">📤 Partager</button></div>' +
      '<div class="card"><h3>ℹ️ À propos</h3><p class="muted">Histoire de l\'écriture ajami pulaar et mission de cette application.</p><a class="btn small" href="#/apropos">Découvrir</a></div>' +
      "</div>" +
      (!p.name ? '<div class="notice">💡 <a href="#/parametres">Indiquez votre nom</a> dans les paramètres pour personnaliser votre expérience.</div>' : "")
    );
  };

  binders.accueil = function () {
    const btn = $("#shareApp");
    if (btn) btn.addEventListener("click", shareApp);
  };

  routes.lire = function () {
    const cards = D.alphabet.map((L, i) =>
      '<div class="card letter-card" data-i="' + i + '">' +
      '<span class="aj">' + esc(L.aj) + "</span>" +
      '<div class="lt' + (isFf() ? " muted" : "") + '">' + esc(L.latin) + "</div>" +
      '<div class="tag">' +
      (L.unique ? '<span class="badge gold">sp\u00e9cifique pulaar</span>' : (L.prenasal ? '<span class="badge gold">pr\u00e9nasalis\u00e9e</span>' : '<span class="badge">standard</span>')) +
      "</div></div>").join("");
    const digraphs = D.digraphs.map((d) =>
      '<div class="card"><h3>' + aj(d.aj) + " = " + esc(d.latin) + "</h3>" +
      '<p>' + aj(d.ex.aj) + " \u2794 " + esc(d.ex.latin) + "</p></div>").join("");
    const vowels = D.vowels.list.map((v) =>
      '<tr><td>' + aj(v.aj) + "</td><td>" + aj(v.init) + "</td><td><strong>" + esc(v.sound) + "</strong></td><td>" + esc(v.name) + " \u2014 " + esc(v.desc) + "</td></tr>").join("");
    const rules = D.rules.map((r) =>
      '<div class="card list-item"><h3>' + esc(r.title) + "</h3><p>" + esc(r.text) + "</p></div>").join("");
    const vowelCards = D.vowels.list.map((v, i) =>
      '<div class="card letter-card" data-v="' + i + '">' +
      '<span class="aj">' + esc(v.aj) + "</span>" +
      '<div class="lt' + (isFf() ? " muted" : "") + '">' + esc(v.sound) + "</div>" +
      '<div class="tag"><span class="badge' + (v.variant ? "" : " gold") + '">' + esc(v.name) + (v.variant ? " — variante" : "") + "</span></div></div>").join("");
    const diacritics = DATA.diacritics.map((d, i) =>
      '<div class="card letter-card" data-d="' + i + '">' +
      '<span class="aj">' + esc(d.aj) + "</span>" +
      '<div class="lt' + (isFf() ? " muted" : "") + '">' + esc(d.sound) + "</div>" +
      '<div class="tag"><span class="badge gold">' + esc(d.name) + "</span></div></div>").join("");
    SYL = sylFormsList();
    const syllabary = D.alphabet.map((L, li) => {
      const base = L.latin;
      const btns = SYL.slice(li * 7, li * 7 + 7).map((s, fi) => {
        const idx = li * 7 + fi;
        return '<button type="button" class="syl-btn" data-syl="' + idx + '">' +
          '<span class="aj ajami">' + esc(s.aj) + "</span>" +
          '<span class="lt' + (isFf() ? " muted" : "") + '">' + esc(s.lat) + "</span></button>";
      }).join("");
      return '<div class="card syl-group">' +
        '<div class="syl-head"><span class="aj ajami">' + esc(L.aj) + "</span>" +
        '<span class="lt' + (isFf() ? " muted" : "") + '">' + esc(base) + "</span>" +
        (L.prenasal ? '<span class="badge gold">pr\u00e9nasalis\u00e9e</span>' : "") + "</div>" +
        '<div class="syl-row">' + btns + "</div></div>";
    }).join("");
    return (
      '<h1>\ud83d\udcd6 Lire \u2014 l\'alphabet ajami pulaar harmonis\u00e9</h1>' +
      '<p class="lead">15 consonnes standard, 7 consonnes sp\u00e9cifiques et 4 consonnes pr\u00e9nasalis\u00e9es, avec les voyelles et les r\u00e8gles valid\u00e9es. <span class="muted">R\u00e9f\u00e9rence : ' + esc(DATA.meta.reference) + '.</span> Touchez une lettre pour l\'\u00e9couter et voir son exemple.</p>' +
      '<div class="grid cols3">' + cards + vowelCards + diacritics + "</div>" +
      '<div id="letterDetail" class="section"></div>' +
      '<h2>D\u00e9tail des voyelles et si\u00e8ge du Hamza</h2>' +
      '<p class="muted">' + esc(D.vowels.intro) + "</p>" +
      '<p class="muted">🎤 Astuce : enregistrez votre propre voix pour les lettres, voyelles et syllabes dans 🔑 Administration → « 🎙️ Prononciations audio — votre voix » — elle remplace automatiquement la voix robot ici.</p>' +
      '<div class="card"><table class="simple"><tr><th>Signe</th><th>Sur Hamza (d\u00e9but)</th><th>Son</th><th>Nom</th></tr>' + vowels + "</table></div>" +
      '<div class="grid cols2">' +
      '<div class="card"><h3>' + esc(D.vowels.initial.title) + "</h3>" +
      '<p>Voyelles arri\u00e8re (hamza au-dessus \u0623) : ' + D.vowels.initial.back.map((r) => aj(r.aj) + (isFf() ? "" : " = " + esc(r.latin))).join(" \u00b7 ") + "</p>" +
      '<p>Voyelles avant (hamza en dessous \u0625) : ' + D.vowels.initial.front.map((r) => aj(r.aj) + (isFf() ? "" : " = " + esc(r.latin))).join(" \u00b7 ") + "</p></div>" +
      '<div class="card"><h3>' + esc(D.vowels.lengthening.title) + "</h3>" +
      '<p>' + D.vowels.lengthening.rows.map((r) => aj(r.aj) + (isFf() ? "" : " = " + esc(r.latin))).join(" \u00b7 ") + "</p></div>" +
      "</div>" +
      '<h2>Consonnes pr\u00e9nasalis\u00e9es (toujours avec Noun)</h2>' + digraphs +
      '<h2>Syllabaire complet \u2014 toutes les voyelles, Chadda et Sukun</h2>' +
      '<p class="muted">Touchez une syllabe pour \u00e9couter sa prononciation : consonne + voyelles par d\u00e9faut (a, u, i, o \u065d, e \u08f9), puis Chadda \u0651 (doublement) et Sukun \u0652 (consonne seule).</p>' +
      '<div class="grid cols2">' + syllabary + "</div>" +
      '<h2>R\u00e8gles orthographiques majeures</h2>' + rules +
      '<p><a class="btn gold" href="' + esc(DATA.meta.rulesDoc) + '">\ud83d\udce5 T\u00e9l\u00e9charger le manuel complet</a></p>'
    );
  };

  binders.lire = function () {
    function showDetail(L) {
      $("#letterDetail").innerHTML =
        '<div class="card letter-detail">' +
        '<div class="big ajami">' + esc(L.aj) + "</div>" +
        '<h3 style="text-align:center">' + esc(L.name) + " \u2014 \u00ab " + esc(isFf() ? L.aj : L.latin) + " \u00bb</h3>" +
        (L.desc ? '<p style="text-align:center" class="muted">' + esc(L.desc) + "</p>" : "") +
        '<div class="forms"><div class="form-box"><span class="faj ajami">' + esc(L.ex.aj) + '</span><span class="flbl">' + esc(L.ex.latin) + "</span></div></div>" +
        (L.note ? '<p class="muted">' + esc(L.note) + "</p>" : "") +
        ((Store.content().audio || {})["L:" + L.latin] ?
          '<p style="text-align:center;margin:6px 0" class="muted">\ud83c\udfa4 Votre voix enregistr\u00e9e sera jou\u00e9e.</p>' :
          '<p style="text-align:center;margin:6px 0" class="muted">\ud83e\udd16 Voix robot (votre voix n\u2019est pas encore enregistr\u00e9e sur cet appareil \u2014 voir \ud83d\udd11 Administration).</p>') +
        '<div style="text-align:center;margin-top:10px">' +
        '<button class="btn small" id="hearLetter">\ud83d\udd0a \u00c9couter \u00ab ' + esc(isFf() ? L.ex.aj : L.ex.latin) + ' \u00bb</button></div></div>';
      $("#hearLetter").addEventListener("click", async () => { const ok = await playAudioKey("L:" + L.latin); if (!ok) speak("Lettre " + L.latin + ", exemple : " + pularTTS(L.ex.latin)); });
      $("#letterDetail").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    function showVowel(v) {
      $("#letterDetail").innerHTML =
        '<div class="card letter-detail">' +
        '<div class="big ajami">' + esc(v.init) + "</div>" +
        '<h3 style="text-align:center">' + esc(v.name) + " \u2014 \u00ab " + esc(v.sound) + " \u00bb</h3>" +
        '<p style="text-align:center" class="muted">' + esc(v.desc) + "</p>" +
        '<div class="forms">' +
        '<div class="form-box"><span class="faj ajami">' + esc(v.aj) + '</span><span class="flbl">sur une consonne</span></div>' +
        '<div class="form-box"><span class="faj ajami">' + esc(v.init) + '</span><span class="flbl">en d\u00e9but de mot (Hamza)</span></div>' +
        "</div>" +
        ((Store.content().audio || {})["W:" + v.sound[0]] ?
          '<p style="text-align:center;margin:6px 0" class="muted">\ud83c\udfa4 Votre voix enregistr\u00e9e sera jou\u00e9e.</p>' :
          '<p style="text-align:center;margin:6px 0" class="muted">\ud83e\udd16 Voix robot (votre voix n\u2019est pas encore enregistr\u00e9e sur cet appareil \u2014 voir \ud83d\udd11 Administration).</p>') +
        '<div style="text-align:center;margin-top:10px">' +
        '<button class="btn small" id="hearVowel">\ud83d\udd0a \u00c9couter \u00ab ' + esc(isFf() ? v.init : v.sound) + ' \u00bb</button></div></div>';
      $("#hearVowel").addEventListener("click", async () => { const ok = await playAudioKey("W:" + v.sound[0]); if (!ok) speak("Voyelle " + pularTTS(v.sound) + ", " + pularTTS(v.name)); });
      $("#letterDetail").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    $$(".letter-card[data-i]").forEach((card) =>
      card.addEventListener("click", () => showDetail(D.alphabet[+card.dataset.i])));
    function showDiacritic(d) {
      $("#letterDetail").innerHTML =
        '<div class="card letter-detail">' +
        '<div class="big ajami">' + esc(d.aj) + "</div>" +
        '<h3 style="text-align:center">' + esc(d.name) + "</h3>" +
        '<p style="text-align:center" class="muted">' + esc(d.desc) + "</p>" +
        '<div class="forms"><div class="form-box"><span class="faj ajami">' + esc(d.ex.aj) + '</span><span class="flbl">' + esc(d.ex.latin) + "</span></div></div>" +
        "</div>";
      $("#letterDetail").scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    $$(".letter-card[data-v]").forEach((card) =>
      card.addEventListener("click", () => showVowel(D.vowels.list[+card.dataset.v])));
    $$(".letter-card[data-d]").forEach((card) =>
      card.addEventListener("click", () => showDiacritic(DATA.diacritics[+card.dataset.d])));
    $$(".syl-btn").forEach((b) =>
      b.addEventListener("click", async () => {
        const f = SYL[+b.dataset.syl];
        if (!f) return;
        /* CORRECTION VOIX VOYELLES : la voix enregistrée des 5 voyelles (W:) ne sert
           QUE pour écouter les voyelles elles-mêmes. Dans la grille des syllabes,
           on joue uniquement l'enregistrement complet de la syllabe (S:) s'il
           existe, sinon la synthèse vocale lit la syllabe — jamais la voix des
           voyelles, et donc jamais la voix du formateur sur les consonnes. */
        const ok = await playAudioKey("S:" + f.lat);
        if (!ok) speak(pularTTS(f.lat));
      }));
  };

  routes.ecrire = function () {
    const pens = [["#111111", "noir"], ["#d93025", "rouge"], ["#188038", "vert"], ["#1a73e8", "bleu"]];
    const pensHtml = pens.map((c) =>
      '<button type="button" class="pen-btn' + (c[0] === "#188038" ? " active" : "") + '" data-pen="' + c[0] +
      '" style="background:' + c[0] + '" title="Stylo ' + c[1] + '" aria-label="Stylo ' + c[1] + '"></button>').join(" ");
    const options = DATA.alphabet.map((L) =>
      '<option value="' + esc(L.aj) + '">' + (isFf() ? esc(L.aj) + " \u2014 " + esc(L.latin) : esc(L.aj) + " \u2014 " + esc(L.name) + " (" + esc(L.latin) + ")") + "</option>").join("");
    const TAT = "ـ";
    const posForms = (a, joins) => {
      const out = [[joins ? a + TAT : a, "début"]];
      if (joins) out.push([TAT + a + TAT, "milieu"]);
      out.push([TAT + a, joins ? "fin" : "milieu / fin"]);
      return out;
    };
    const formsOptions = DATA.alphabet.concat([
      { aj: "ند", latin: "nd", joins: false },
      { aj: "نب", latin: "nb", joins: true },
      { aj: "نگ", latin: "ng", joins: true },
      { aj: "نج", latin: "nj", joins: true }
    ]).map((L) => posForms(L.aj, L.joins).map((p) =>
      '<option value="' + esc(p[0]) + '">' + esc(p[0]) + " — " + esc(L.latin) + " — " + esc(p[1]) + "</option>").join("")).join("");
    const sylOptions = sylFormsList().map((sy) =>
      '<option value="' + esc(sy.aj) + '">' + (isFf() ? esc(sy.aj) + " — " + esc(sy.lat) : esc(sy.lat) + " — " + esc(sy.aj)) + "</option>").join("");
    const words = D.vocabulary.map((w) =>
      '<option value="' + esc(w.aj) + '">' + esc(w.aj) + " — " + esc(w.latin) + " — " + esc(w.fr) + "</option>").join("");
    const practice = (D.practice || []).map((w) =>
      '<option value="' + esc(w.aj) + '">' + esc(w.aj) + " — " + esc(w.latin) + " — " + esc(w.fr) + "</option>").join("");
    return (
      '<h1>✍️ Écrire — atelier</h1>' +
      '<p class="lead">Choisissez une lettre, une syllabe ou un mot, observez le modèle à droite, puis tracez-le sur le tableau. <span class="muted">(Sens d\'écriture : de droite à gauche.)</span></p>' +
      '<div class="card">' +
      '<label for="pickLetter">Lettre ou syllabe</label><select id="pickLetter">' +
      '<optgroup label="Lettres">' + options + "</optgroup>" +
      '<optgroup label="Formes selon la position (début, milieu, fin)">' + formsOptions + "</optgroup>" +
      '<optgroup label="Syllabes (lettre + voyelles, Chadda, Sukun)">' + sylOptions + "</optgroup>" +
      "</select>" +
      '<label for="pickWord">… ou mot complet</label><select id="pickWord"><option value="">— choisir un mot —</option>'  + '<optgroup label="Vocabulaire">' + words + "</optgroup>" +
      '<optgroup label="Mots d\'entraînement">' + practice + "</optgroup>" + "</select>" +
      '<div class="write-ref ajami" id="writeRef">' + esc(DATA.alphabet[0].aj) + "</div>" +
      '<div id="penRow" style="text-align:center;margin:6px 0"><span class="muted">\uD83D\uDDA5\uFE0F Stylo :</span> ' + pensHtml +
      '<button type="button" class="pen-btn eraser" id="eraserBoard" title="Gomme (efface partiellement)" aria-label="Gomme">\ud83e\uddfd</button> <span class="muted small">Gomme</span></div>' +
      '<canvas id="board" width="560" height="260"></canvas>' +
      '<div style="text-align:center">' +
      '<button class="btn small ghost" id="clearBoard">🧽 Effacer</button> ' +
      '<button class="btn small ghost" id="saveBoard">💾 Enregistrer en PNG</button></div>' +
      "</div>" +
      '<div class="notice">💡 Astuce : les lettres ' + DATA.alphabet.filter((L) => !L.joins).map((L) => aj(L.aj)).join(" ") +
      " ne se relient pas à la lettre suivante. Les 4 lettres propres au fulfulde sont " +
      DATA.alphabet.filter((L) => L.unique).map((L) => aj(L.aj)).join(" ") + ".</div>"
    );
  };

  binders.ecrire = function () {
    initBoard($("#board"));
    const ref = $("#writeRef");
    $("#pickLetter").addEventListener("change", (e) => {
      ref.textContent = e.target.value;
      $("#pickWord").value = "";
    });
    $("#pickWord").addEventListener("change", (e) => {
      if (e.target.value) ref.textContent = e.target.value;
    });
  };

  routes.parler = function () {
    const phrases = D.vocabulary.filter((w) => w.cat === "Salutations").concat(D.vocabulary.slice(4)).map((w, i) =>
      '<div class="card list-item"><h3>' + aj(w.aj) + '</h3>' + vocabImgHtml(w) + /* AJOUT IMAGES VOCABULAIRE */
      '<p><strong>' + esc(w.latin) + '</strong> — ' + esc(w.fr) + '</p>' +
      '<button class="btn small gold" data-speak="' + esc(w.latin) + '" data-vkey="V:' + esc(w.id || w.latin) + '">🔊 Écouter</button></div>').join("");
    return (
      '<h1>🗣️ Parler — prononciation</h1>' +
      '<p class="lead">Écoutez la prononciation, puis enregistrez-vous et comparez. <span class="muted">La voix de synthèse lit la transcription latine : elle est une approximation pour s\'entraîner.</span></p>' +
      '<div class="card"><h3>🎤 Enregistrement</h3>' +
      '<p class="muted">Enregistrez-vous en lisant : <strong>' + esc("a jaraama · jam wa? · jam tan · ndiyam · hendu") + '</strong></p>' +
      '<button class="btn" id="recordBtn">🎤 Enregistrer</button>' +
      '<audio id="recordPlayer" controls hidden style="width:100%;margin-top:10px"></audio></div>' +
      '<h2>Phrases et mots à répéter</h2>' + phrases
    );
  };

  binders.parler = function () {
    $("#recordBtn").addEventListener("click", toggleRecord);
    fillVocabImages(); /* AJOUT IMAGES VOCABULAIRE */
    $$("[data-speak]").forEach((b) =>
      b.addEventListener("click", async () => { const ok = await playAudioKey(b.dataset.vkey); if (!ok) speak(pularTTS(b.dataset.speak)); }));
  };

  /* ---------- Dictionnaire pular → ajami (BROUILLON à valider) ---------- */
  routes.dictionnaire = function () {
    const dict = (typeof DATA !== "undefined" && DATA.dictionnaire) || [];
    const canEdit = Store.role() !== "learner"; /* réservé administrateurs et enseignants */
    const E = Store.content().dictEdits || {};
    let n = dict.length;
    Object.keys(E).forEach((k) => { if (E[k].del) n--; else if (k.indexOf("new:") === 0) n++; });
    const nf = Object.keys(Store.content().dictFixes || {}).length + Object.keys(E).length;
    return (
      '<h1>📖 <span class="ajami" lang="ar">سَگِّتْرْدࣹ</span> <span class="muted">Dictionnaire pular → ajami</span></h1>' +
      '<p class="lead">' + n + ' mots-entrées transcrits en caractères harmonisés (norme de Bamako 1987). ' +
      '<span class="muted">⚠️ Brouillon — transcription et définitions de l\'auteur (Raja SHAHED) en cours de validation par la direction. ' +
      'Le document imprimable complet est dans 📥 Documents.</span>' +
      (canEdit ? '<span class="muted"> Vous pouvez ✏️ modifier chaque mot ci-dessous (mot latin, écriture ajami et définition), ➕ ajouter de nouveaux mots et 🗑 supprimer des entrées : tout est enregistré et envoyé à la Salle de cours (visible sur tous les appareils). Modifications : ' + nf + '.</span>' : '') +
      '</p>' +
      '<div class="card"><input type="search" id="dictSearch" placeholder="Rechercher un mot (latin, ajami ou définition)…" style="width:100%" autocomplete="off">' +
      (canEdit ? '<button id="dictAdd" class="btn small" style="margin-top:8px">➕ Ajouter un mot</button>' : '') +
      '<p class="muted" id="dictCount" style="margin-bottom:0"></p></div>' +
      '<div id="dictResults"></div>'
    );
  };

  binders.dictionnaire = function () {
    const inp = $("#dictSearch"), res = $("#dictResults"), cnt = $("#dictCount");
    let editing = null; /* clé d'origine de l'entrée en cours de modification, ou "NEW" */
    function eff(dict) {
      /* Fusionne : dictionnaire de base + anciennes corrections (dictFixes, ajami seul)
         + éditions complètes (dictEdits : latin, ajami, définition, suppression, ajouts). */
      const E = Store.content().dictEdits || {}, fixes = Store.content().dictFixes || {}, out = [];
      for (const p0 of dict) {
        const e = E[p0[0]];
        if (e && e.del) continue;
        if (e) out.push([e.latin || p0[0], (e.aj != null && e.aj !== "") ? e.aj : (fixes[p0[0]] || p0[1] || ""), (e.def != null) ? e.def : (p0[2] || ""), p0[0]]);
        else out.push([p0[0], fixes[p0[0]] || p0[1] || "", p0[2] || "", p0[0]]);
      }
      Object.keys(E).forEach((k) => {
        if (k.indexOf("new:") === 0 && !E[k].del) out.push([E[k].latin || "(sans nom)", E[k].aj || "", E[k].def || "", k]);
      });
      return out;
    }
    function render() {
      const q = (inp.value || "").trim().toLowerCase();
      const dict = (typeof DATA !== "undefined" && DATA.dictionnaire) || [];
      const canEdit = Store.role() !== "learner"; /* réservé administrateurs et enseignants */
      const all = eff(dict);
      let form = "";
      if (editing) {
        const isNew = editing === "NEW";
        let cur = ["", "", ""];
        if (!isNew) { const hit = all.find((p) => p[3] === editing); if (hit) cur = [hit[0], hit[1], hit[2]]; }
        form = '<div class="card" style="border:2px solid #1b5e20">' +
          '<h3>' + (isNew ? '➕ Nouveau mot' : '✏️ Modifier « ' + esc(editing) + ' »') + '</h3>' +
          '<p><label class="muted">Mot (latin)<br><input id="dEdLatin" style="width:100%" value="' + esc(cur[0]) + '"></label></p>' +
          '<p><label class="muted">Écriture ajami<br><input id="dEdAj" dir="rtl" lang="ar" style="width:100%" value="' + esc(cur[1]) + '"></label></p>' +
          '<p><label class="muted">Définition (français, synonymes, exemples…)<br><textarea id="dEdDef" rows="4" style="width:100%">' + esc(cur[2]) + '</textarea></label></p>' +
          '<button class="btn small gold" data-dsave="1">💾 Enregistrer</button> ' +
          '<button class="btn small" data-dcancel="1">Annuler</button>' +
          (!isNew ? ' <button class="btn small" data-ddel="1" style="color:#b71c1c">🗑 Supprimer cette entrée</button>' : '') +
          '</div>';
      }
      if (!q) {
        res.innerHTML = form + '<p class="muted">Tapez au moins une lettre pour afficher les mots — en latin (exemple : ndiyam, nagge), en ajami (exemple : نگَارِ) ou dans la définition.</p>';
        cnt.textContent = all.length + " entrées au total.";
        bindButtons();
        return;
      }
      const isAr = /[\u0600-\u08FF]/.test(q);
      const hits = [];
      for (const p of all) {
        const ok = isAr
          ? (String(p[1] || "").indexOf(q) !== -1)
          : (String(p[0] || "").toLowerCase().indexOf(q) !== -1 || String(p[2] || "").toLowerCase().indexOf(q) !== -1);
        if (ok) { hits.push(p); if (hits.length >= 200) break; }
      }
      cnt.textContent = hits.length >= 200
        ? "200 premiers résultats affichés — précisez la recherche."
        : hits.length + " résultat(s) trouvé(s).";
      res.innerHTML = form + hits.map((p) => {
        const isNewEntry = String(p[3]).indexOf("new:") === 0;
        return '<div class="card list-item"><h3 class="ajami" lang="ar" dir="rtl">' + aj(p[1] || "") + '</h3>' +
          '<p><strong>' + esc(p[0]) + '</strong>' + (isNewEntry ? ' <span class="muted">(ajouté)</span>' : '') + '</p>' +
          (p[2] ? '<p class="muted" style="margin:.25em 0 0;font-size:.92em;line-height:1.45">' + esc(p[2]) + '</p>' : '') +
          '<button class="btn small gold" data-dspeak="' + esc(p[0]) + '">🔊 Écouter</button>' +
          (canEdit ? ' <button class="btn small" data-dedit="' + esc(p[3]) + '">✏️ Modifier</button>' : '') +
          '</div>';
      }).join("");
      bindButtons();
    }
    function bindButtons() {
      const canEdit = Store.role() !== "learner";
      $$("[data-dspeak]").forEach((b) => b.addEventListener("click", () => speak(pularTTS(b.dataset.dspeak))));
      if (!canEdit) return;
      const add = $("#dictAdd");
      if (add) add.addEventListener("click", () => { editing = "NEW"; render(); window.scrollTo(0, 0); });
      $$("[data-dedit]").forEach((b) => b.addEventListener("click", () => { editing = b.dataset.dedit; render(); window.scrollTo(0, 0); }));
      const sv = $("[data-dsave]");
      if (sv) sv.addEventListener("click", () => {
        const vLatin = ($("#dEdLatin").value || "").trim();
        const vAj = ($("#dEdAj").value || "").trim();
        const vDef = ($("#dEdDef").value || "").trim();
        if (!vLatin && !vAj) { alert("Écrivez au moins le mot (latin) ou l'écriture ajami."); return; }
        const c = Store.content();
        c.dictEdits = c.dictEdits || {};
        if (editing === "NEW") c.dictEdits["new:" + Date.now()] = { latin: vLatin, aj: vAj, def: vDef };
        else c.dictEdits[editing] = { latin: vLatin, aj: vAj, def: vDef };
        Store.saveContent(c);
        if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["content"]);
        editing = null; render();
      });
      const cc = $("[data-dcancel]");
      if (cc) cc.addEventListener("click", () => { editing = null; render(); });
      const dd = $("[data-ddel]");
      if (dd) dd.addEventListener("click", () => {
        if (!confirm("Supprimer définitivement l'entrée « " + editing + " » du dictionnaire ?")) return;
        const c = Store.content();
        c.dictEdits = c.dictEdits || {};
        c.dictEdits[editing] = { del: true };
        Store.saveContent(c);
        if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["content"]);
        editing = null; render();
      });
    }
    inp.addEventListener("input", render);
    render();
  };

  routes.reviser = function () {
    const stats = Store.quizStats();
    const banks = Object.keys(QUIZ_BANKS).map((id) => {
      const s = stats[id];
      return '<div class="card"><h3>' + esc(QUIZ_BANKS[id].title) + "</h3>" +
        (s ? '<p class="muted">Meilleur score : <strong>' + s.best + " %</strong> — " + s.right + " / " + s.seen + " réponses justes au total.</p>" : '<p class="muted">Pas encore tenté.</p>') +
        '<button class="btn small" data-bank="' + id + '">Commencer</button></div>';
    }).join("");
    return (
      '<h1>🎯 Réviser — quiz</h1>' +
      '<p class="lead">12 questions tirées au hasard à chaque partie. Objectif : 80 % partout !</p>' +
      '<div id="quizArea"><div class="grid cols2">' + banks + "</div></div>"
    );
  };

  binders.reviser = function () {
    $$("[data-bank]").forEach((b) =>
      b.addEventListener("click", () => startQuiz(b.dataset.bank)));
  };

  /* ---------- Prononciations audio enregistrées (voix du formateur) ---------- */

  async function playAudioKey(key) {
    const meta = (Store.content().audio || {})[key];
    if (!meta) return false;
    const d = meta.data || (await Files.get("audio:" + key));
    if (!d) return false;
    try { await new Audio(d).play(); return true; } catch { return false; }
  }

  /* AJOUT IMAGES VOCABULAIRE : chaque mot peut porter une image.
     w.img est soit une adresse (fichier de l'App), soit une clé "IMG:..." dont
     les données (data URL) sont dans content.images / IndexedDB. */
  function vocabImgHtml(w) {
    if (!w || !w.img) return "";
    const alt = esc(w.latin || "");
    if (/^(data:|https?:|\/|img\/)/.test(w.img))
      return '<img class="vocab-img" src="' + esc(w.img) + '" alt="' + alt + '" loading="lazy">';
    return '<img class="vocab-img" data-imgkey="' + esc(w.img) + '" alt="' + alt + '" loading="lazy">';
  }

  function fillVocabImages() {
    $$("[data-imgkey]").forEach(async (el) => {
      const meta = (Store.content().images || {})[el.dataset.imgkey];
      const d = (meta && meta.data) || (typeof Files !== "undefined" && Files.get ? await Files.get("img:" + el.dataset.imgkey) : "");
      if (d) el.src = d;
    });
  }

  /* Réduit une image choisie (data URL) pour ne pas alourdir le stockage. */
  function shrinkImage(dataURL, maxSide) {
    return new Promise((resolve) => {
      const im = new Image();
      im.onload = () => {
        try {
          const sc = Math.min(1, maxSide / Math.max(im.width, im.height));
          const cv = document.createElement("canvas");
          cv.width = Math.max(1, Math.round(im.width * sc));
          cv.height = Math.max(1, Math.round(im.height * sc));
          cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height);
          resolve(cv.toDataURL("image/jpeg", 0.85));
        } catch (e) { resolve(dataURL); }
      };
      im.onerror = () => resolve(dataURL);
      im.src = dataURL;
    });
  }

  function audioLabel(key) {
    if (key.startsWith("V:")) {
      const k = key.slice(2);
      const w = D.vocabulary.find((x) => (x.id || x.latin) === k);
      return w ? w.latin + " (" + w.fr + ")" : k;
    }
    if (key.startsWith("L:")) {
      const l = D.alphabet.find((x) => x.latin === key.slice(2));
      return l ? "lettre " + l.latin + " (" + l.name + ")" : key.slice(2);
    }
    if (key.startsWith("W:")) {
      const k = key.slice(2);
      const v = (D.vowels.list || []).find((x) => x.sound[0] === k && !x.variant);
      return v ? "voyelle " + v.sound + " (" + v.name + ")" : "voyelle " + k;
    }
    if (key.startsWith("S:")) {
      const l = key.slice(2);
      const sy = sylFormsList().find((x) => x.lat === l);
      return sy ? "syllabe " + sy.lat + " \u2014 " + sy.aj : l;
    }
    return key;
  }

  /* Titre HTML d'un enregistrement : ajami en gras + latin, partout. */
  function ajSpan(txt) {
    return '<span class="ajami" lang="ar" dir="rtl">' + esc(txt) + "</span>";
  }
  function audioLabelHtml(key) {
    if (key.startsWith("V:")) {
      const k = key.slice(2);
      const w = D.vocabulary.find((x) => (x.id || x.latin) === k);
      return w ? (w.aj ? ajSpan(w.aj) + " — " : "") + esc(w.latin + " (" + w.fr + ")") : esc(k);
    }
    if (key.startsWith("L:")) {
      const l = D.alphabet.find((x) => x.latin === key.slice(2));
      return l ? (l.aj ? ajSpan(l.aj) + " — " : "") + esc("lettre " + l.latin + " (" + l.name + ")") : esc(key.slice(2));
    }
    if (key.startsWith("W:")) {
      const k = key.slice(2);
      const v = (D.vowels.list || []).find((x) => x.sound[0] === k && !x.variant);
      const aj = v && (v.init || v.aj);
      return v ? ajSpan(aj) + " — " + esc("voyelle " + v.sound + " (" + v.name + ")") : ajSpan(k) + " — " + esc("voyelle " + k);
    }
    if (key.startsWith("S:")) {
      const l = key.slice(2);
      const sy = sylFormsList().find((x) => x.lat === l);
      return sy ? esc("syllabe " + sy.lat + " — ") + ajSpan(sy.aj) : esc(l);
    }
    return esc(key);
  }

  /* ---------- Cours en fichiers (PDF / Word) ---------- */

  function dataURLtoBlob(dataURL) {
    const parts = String(dataURL).split(",");
    const mime = (parts[0].match(/data:([^;]+)/) || [])[1] || "application/octet-stream";
    const bin = atob(parts[1] || "");
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
  }

  const MAX_FILE = 100 * 1024 * 1024;

  function compressImage(file) {
    return new Promise((resolve) => {
      if (!/^image\//.test(file.type) || /gif|svg/.test(file.type)) { resolve(file); return; }
      if (typeof document === "undefined") { resolve(file); return; }
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const max = 1600;
        const scale = Math.min(1, max / Math.max(img.width || 1, img.height || 1));
        if (scale === 1 && file.size < 400 * 1024) { resolve(file); return; }
        const cv = document.createElement("canvas");
        cv.width = Math.max(1, Math.round(img.width * scale));
        cv.height = Math.max(1, Math.round(img.height * scale));
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        cv.toBlob((b) => {
          if (b && b.size < file.size) {
            resolve(new File([b], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }));
          } else resolve(file);
        }, "image/jpeg", 0.72);
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  }

  function mo(size) {
    return (Math.round(size / 1024 / 1024 * 10) / 10) + " Mo";
  }

  async function migrateCourseFiles() {
    if (typeof Files === "undefined" || !Files.detach) return;
    try { await Files.detach(Store.content()); Store.saveContent(Store.content()); } catch (e) {}
  }

  async function openStoredCourse(id, download) {
    const f = (Store.content().courses || []).find((x) => x.id === id);
    if (!f) { alert("Fichier introuvable sur cet appareil."); return; }
    const data = f.data || (typeof Files !== "undefined" && Files.get ? await Files.get(id) : "");
    if (!data) { alert("Fichier introuvable sur cet appareil."); return; }
    const url = URL.createObjectURL(dataURLtoBlob(data));
    const isPdf = /pdf/.test(f.type || "") || /\.pdf$/i.test(f.fileName || "");
    const a = document.createElement("a");
    a.href = url;
    if (download || !isPdf) { a.download = f.fileName || "cours"; a.click(); }
    else { window.open(url, "_blank"); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  routes.cours = function () {
    const prog = Store.progress();
    const levels = ["Débutant", "Intermédiaire", "Avancé"];
    const sessions = levels.map((lv) => {
      const list = D.sessions.filter((s) => s.level === lv);
      if (!list.length) return "";
      return "<h2>" + esc(lv) + "</h2>" + list.map((s) => {
        const st = prog[s.id];
        return '<div class="card list-item"><div class="session-head">' +
          "<h3>" + esc(s.title) + "</h3>" +
          (st && st.done ? '<span class="badge ok">✓ terminée le ' + esc(st.date) + "</span>" : '<span class="badge gold">à faire</span>') +
          "</div>" +
          '<p class="meta">⏱ ' + esc(s.duration) + " — " + esc(s.level) + "</p>" +
          '<a class="btn small" href="#/seance-' + s.id + '">Ouvrir la séance</a></div>';
      }).join("");
    }).join("");
    const files = (Store.content().courses || []).map((f) =>
      '<div class="card list-item"><strong>' + esc(f.title) + '</strong>' +
      '<span class="meta"> 📎 ' + esc(f.fileName) + ' · ' + Math.max(1, Math.round(f.size / 1024)) + ' Ko</span>' +
      '<div style="margin-top:6px">' +
      (/pdf/.test(f.type || "") || /\.pdf$/i.test(f.fileName || "") ? '<button class="btn small" data-open-course="' + esc(f.id) + '">📖 Ouvrir le PDF</button> ' : "") +
      '<button class="btn small gold" data-dl-course="' + esc(f.id) + '">⬇️ Télécharger</button></div></div>').join("");
    return (
      '<h1>🏫 Salle de cours</h1>' +
      '<p class="lead">Votre programme complet : ' + D.sessions.length + ' séances guidées, chacune avec objectifs, leçon, quiz et devoir associé.</p>' +
      '<div class="card"><h3>🤝 Plusieurs enseignants, plusieurs salles</h3>' +
      '<p class="muted">Les enseignants et les apprenants d\'une même classe entrent la <strong>même clé de classe</strong> dans ⚙️ Paramètres → « 🏫 Salle de cours connectée » : cours, devoirs et corrections circulent entre tous. Pour ouvrir une nouvelle salle (autre école, autre ville, autre groupe), créez une <strong>nouvelle clé</strong> côté Google Apps Script et partagez-la uniquement à ce groupe — chaque clé forme une classe indépendante.</p></div>' +
      sessions +
      (files ? '<h2>📄 Cours en fichiers (PDF / Word)</h2>' + files : "")
    );
  };

  binders.cours = function () {
    $$('[data-open-course]').forEach((b) =>
      b.addEventListener("click", () => openStoredCourse(b.dataset.openCourse)));
    $$('[data-dl-course]').forEach((b) =>
      b.addEventListener("click", () => openStoredCourse(b.dataset.dlCourse, true)));
  };

  /* ---------- PAGE DÉDIÉE CORAN (pular ajami harmonisé) ----------
     Rassemble toutes les séances du Coran ; elles restent également
     publiées dans la Salle de cours (publications antérieures conservées). */
  routes.coran = function () {
    const prog = Store.progress();
    const list = D.sessions.filter((s) => /Sourate|Coran/.test(s.title) || /^quran-/.test(s.id));
    const done = list.filter((s) => prog[s.id] && prog[s.id].done).length;
    return (
      '<h1>📕 <span class="ajami" lang="ar">اَلْقُرْآنُ الْكَرِيمُ</span></h1>' +
      '<p class="lead">Le Coran en pular ajami harmonisé (norme de Bamako 1987) — <strong>' + list.length + ' séances</strong>, dont ' + done + ' terminée(s). ' +
      '⚠️ Copie de travail en cours de correction : merci de signaler toute erreur 🙏<br>📖 Les 114 sourates sont lisibles directement ici, sans Excel ni téléchargement (en bas de page).</p>' +
      '<div class="card" style="background:#fffdf5">' +
      '<p class="ajami" lang="ar" dir="rtl" style="margin:4px 0;font-size:1.6em;text-align:center">﷽</p>' +
      '<p class="muted" style="text-align:center;margin-bottom:0">Le Coran complet compte 6 236 آيَة — les sourates s\'enrichissent leçon après leçon.</p></div>' +
      '<div class="card">' +
      '<h3>📥 Télécharger le Coran en Excel (Classeurs complets)</h3>' +
      '<p class="muted" style="margin:4px 0">Les deux classeurs Excel avec la traduction ajami verset par verset :</p>' +
      '<p style="margin:8px 0"><a class="btn small" href="docs/Coran_pular_ajami_complet_6236_versets.xlsx" download>📗 Coran pular ajami complet — 114 sourates, 6 236 آيَة</a></p>' +
      '<p style="margin:8px 0"><a class="btn small" href="docs/Coran_Juz_Amma_Malal_Barry.xlsx" download>📕 Juz Amma — Cheikh Malal Barry (sourates 78-114)</a></p>' +
      '<p class="muted" style="margin:4px 0;font-size:0.9em">💡 Sur téléphone : le fichier se télécharge dans le dossier Téléchargements — ouvrez-le avec Excel, WPS Office ou Google Sheets.</p></div>' +
      '<div class="card">' +
      '<h3>📕 Coran complet en un seul fichier (PDF · Word · HTML)</h3>' +
      '<p class="muted" style="margin:4px 0">Les 114 sourates compilées (642 pages) : chaque verset arabe est suivi de sa traduction ajami, avec le même numéro pour le verset et sa traduction.</p>' +
      '<p style="margin:8px 0"><a class="btn small" href="docs/Coran_pular_ajami_complet_6236_versets.pdf" download>📄 PDF — 642 pages, prêt à imprimer (12 Mo)</a></p>' +
      '<p style="margin:8px 0"><a class="btn small" href="docs/Coran_pular_ajami_complet_6236_versets.docx" download>📝 Word — modifiable</a></p>' +
      '<p style="margin:8px 0"><a class="btn small" href="docs/Coran_pular_ajami_complet_6236_versets.html" download>🌐 HTML — marche partout, même sans internet</a></p>' +
      '<p class="muted" style="margin:4px 0;font-size:0.9em">💡 Le HTML est idéal à partager par WhatsApp : la police est déjà intégrée, rien à installer.</p></div>' +
      '<p class="muted">📖 Ces séances restent également disponibles dans 🏫 Salle de cours (niveau Avancé) — publications antérieures conservées.</p>' +
      list.map((s) => {
        const st = prog[s.id];
        return '<div class="card list-item"><div class="session-head">' +
          "<h3>" + esc(s.title) + "</h3>" +
          (st && st.done ? '<span class="badge ok">✓ terminée le ' + esc(st.date) + "</span>" : '<span class="badge gold">à lire</span>') +
          "</div>" +
          '<p class="meta">⏱ ' + esc(s.duration) + " — " + esc(s.level) + "</p>" +
          '<a class="btn small" href="#/seance-' + s.id + '">Ouvrir la séance</a></div>';
      }).join("")
    );
  };

  routes["seance"] = function (id) {
    const s = D.sessions.find((x) => x.id === id);
    if (!s) return routes.cours();
    const prog = Store.progress();
    const hw = D.homeworks.find((h) => h.session === s.id);
    const st = prog[s.id];
    const next = D.sessions[D.sessions.indexOf(s) + 1];
    const scale = [1, 1.15, 1.3, 1.5][Math.max(0, Math.min(3, Store.get("lessonScale", 1) | 0))];
    return (
      '<a href="#/cours" class="muted">← Salle de cours</a>' +
      '<h1>' + esc(s.title) + "</h1>" +
      '<p class="meta">⏱ ' + esc(s.duration) + " — " + esc(s.level) + "</p>" +
      '<div class="card"><h3>Objectifs</h3><ul class="objectives">' +
      s.objectives.map((o) => "<li>" + esc(o) + "</li>").join("") + "</ul></div>" +
      (s.content.indexOf("Version de TEST") !== -1 ? '<div class="test-warning" role="alert">⚠ <strong>Phase de test</strong> — Le Coran en pular ajami (caractères harmonisés) est une <strong>copie de travail NON CORRIGÉE</strong> : des erreurs peuvent subsister. Ne pas l\'utiliser comme référence définitive — merci de signaler toute erreur pour correction 🙏</div>' : "") +
      '<div class="card lesson-text" style="--lesson-scale:' + scale + '"><div class="text-size-bar">' +
      '<span class="muted">Taille du texte :</span> ' +
      '<button type="button" class="btn small ghost" id="tsMinus" title="Réduire le texte">A−</button> ' +
      '<button type="button" class="btn small ghost" id="tsReset" title="Taille normale">A</button> ' +
      '<button type="button" class="btn small ghost" id="tsPlus" title="Agrandir le texte">A+</button></div>' +
      '<h3>Leçon</h3>' + s.content.split("\n").map((p) => {
        /* MULTILINGUE : les lignes en caractères arabes/ajami s'affichent en RTL avec la police harmonisée.
           VERSETS : le numéro de début est isolé dans une pastille dorée (toujours visible). */
        if (!/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(p)) return "<p>" + esc(p) + "</p>";
        const m = p.match(/^\s*([0-9]+|[\u0660-\u0669]+)\s+(.*)$/);
        if (m) return '<p class="ajami" lang="ar" dir="rtl" style="margin:8px 0"><span class="verse-num">' + m[1] + "</span> " + esc(m[2]) + "</p>";
        return '<p class="ajami" lang="ar" dir="rtl" style="margin:8px 0">' + esc(p) + "</p>";
      }).join("") + "</div>" +
      '<div class="card"><h3>Entraînement</h3>' +
      /* CORRECTION : certaines séances (ex. 40 Nawawi) n'ont pas de quiz — ne pas planter */
      (s.quiz && QUIZ_BANKS[s.quiz]
        ? '<a class="btn small" href="#/reviser">🎯 Quiz « ' + esc(QUIZ_BANKS[s.quiz].title) + ' »</a> '
        : "") +
      '<a class="btn small ghost" href="#/ecrire">✍️ Atelier d\'écriture</a></div>' +
      (hw ? '<div class="card"><h3>📤 Devoir associé : ' + esc(hw.title) + "</h3><p class='muted'>" + esc(hw.due) + "</p><a class=\"btn small gold\" href=\"#/devoirs\">Voir le devoir</a></div>" : "") +
      '<div style="margin-top:14px">' +
      (st && st.done
        ? '<button class="btn ghost" id="markDone">✓ Séance terminée le ' + esc(st.date) + "</button>"
        : '<button class="btn" id="markDone">Marquer la séance comme terminée</button>') +
      (next ? ' <a class="btn gold" href="#/seance-' + next.id + '">Séance suivante →</a>' : "") +
      "</div>"
    );
  };

  binders["seance"] = function () {
    const sizeBtn = (delta) => {
      const cur = Math.max(0, Math.min(3, Store.get("lessonScale", 1) | 0));
      Store.set("lessonScale", Math.max(0, Math.min(3, cur + delta)));
      nav();
    };
    const tsm = $("#tsMinus"), tsr = $("#tsReset"), tsp = $("#tsPlus");
    if (tsm) tsm.addEventListener("click", () => sizeBtn(-1));
    if (tsr) tsr.addEventListener("click", () => sizeBtn(0));
    if (tsp) tsp.addEventListener("click", () => sizeBtn(1));
    const btn = $("#markDone");
    if (!btn) return;
    btn.addEventListener("click", () => {
      const id = location.hash.replace(/^#\/seance-/, "");
      const p = Store.progress();
      if (p[id] && p[id].done) {
        Store.setProgress(id, { done: false, date: null });
      } else {
        Store.setProgress(id, { done: true, date: today() });
      }
      nav();
    });
  };

  routes.formateurs = function () {
    const tMode = Store.role() !== "learner";
    const qs = Store.questions().slice().reverse();
    const list = qs.length ? qs.map((q) => {
      const replies = (q.replies || []).map((r) =>
        '<div class="answer-box qa-item reply"><strong>💬 ' + esc(r.name) + "</strong> <span class='muted'>" + esc(r.date) + "</span><p>" + esc(r.text) + "</p></div>").join("");
      return '<div class="card list-item qa-item"><strong>' + esc(q.name) + "</strong> <span class='muted'>le " + esc(q.date) +
        (q.lesson ? " — " + esc(q.lesson) : "") + "</span><p>" + esc(q.text) + "</p>" + replies +
        (tMode ? '<div style="margin-top:8px"><button class="btn small gold" data-reply="' + q.id + '">↩️ Répondre (mode formateur)</button></div>' : "") +
        "</div>";
    }).join("") : '<p class="muted">Aucune question pour le moment. Posez la première !</p>';
    return (
      '<h1>💬 Poser une question aux formateurs</h1>' +
      '<p class="lead">Vos questions partent vers les formateurs : si la salle de cours connectée est configurée (⚙️ Paramètres), elles sont envoyées automatiquement ; sinon elles restent sur cet appareil.</p>' +
      '<div class="card">' +
      '<label for="qName">Votre nom</label><input type="text" id="qName" value="' + esc(Store.profile().name) + '" placeholder="Ex : Mariama D.">' +
      '<label for="qLesson">Séance concernée (facultatif)</label><select id="qLesson"><option value="">— aucune —</option>' +
      D.sessions.map((s) => '<option value="' + esc(s.title) + '">' + esc(s.title) + "</option>").join("") + "</select>" +
      '<label for="qText">Votre question</label><textarea id="qText" placeholder="Ex : Pourquoi le mot « a jaraama » commence-t-il par ع et non par ا ?"></textarea>' +
      '<p style="margin-top:10px"><button class="btn" id="qSend">Envoyer la question</button></p></div>' +
      '<h2>Questions et réponses (' + qs.length + ")</h2>" + list
    );
  };

  binders.formateurs = function () {
    $("#qSend").addEventListener("click", () => {
      const text = $("#qText").value.trim();
      const name = $("#qName").value.trim() || "Anonyme";
      if (!text) { alert("Écrivez votre question d'abord."); return; }
      const list = Store.questions();
      list.push({ id: uid(), name, lesson: $("#qLesson").value, text, date: today(), replies: [] });
      Store.saveQuestions(list);
      syncSilent(["questions", "submissions"]);
      nav();
    });
    $$("[data-reply]").forEach((b) => {
      b.addEventListener("click", () => {
        const id = b.dataset.reply;
        const text = prompt("Votre réponse :");
        if (!text) return;
        const list = Store.questions();
        const q = list.find((x) => x.id === id);
        q.replies.push({ name: "Formateur", text, date: today() });
        Store.saveQuestions(list);
        syncSilent(["questions", "submissions"]);
        nav();
      });
    });
  };

  routes.devoirs = function () {
    const tMode = Store.role() !== "learner";
    const subs = Store.homeworks();
    const cards = D.homeworks.map((h) => {
      const mine = subs.filter((s) => s.homeworkId === h.id);
      const corr = h.correction;
      const corrHtml = (corr && corr.published) || tMode
        ? '<div class="answer-box"><strong>📝 Correction</strong><p>' + esc(corr.text) + "</p></div>"
        : '<p class="muted">Correction non encore publiée.</p>';
      const mineHtml = mine.length
        ? mine.map((m) => '<div class="answer-box"><strong>' + esc(m.name) + "</strong> <span class='muted'>le " + esc(m.date) +
            (tMode ? ' — <span class="badge gold">' + esc(m.status || "déposé") + "</span>" : "") + "</span><p>" + esc(m.text) + "</p>" +
            (tMode ? '<button class="btn small gold" data-grade="' + m.id + '">✅ Corriger / noter</button>' : "") + "</div>").join("")
        : '<p class="muted">Aucun dépôt sur cet appareil.</p>';
      return '<div class="card list-item hw-item"><div class="session-head"><h3>' + esc(h.title) + "</h3>" +
        '<span class="badge">' + esc(h.due) + "</span></div>" +
        "<p>" + esc(h.instructions) + "</p>" +
        '<button class="btn small" data-hw="' + h.id + '">📤 Déposer mon travail</button>' +
        corrHtml +
        "<h4>Dépôts</h4>" + mineHtml + "</div>";
    }).join("");
    return (
      '<h1>📤 Déposer un devoir</h1>' +
      '<p class="lead">Déposez votre travail (texte, description ou dictée des lettres) puis consultez la correction et les dépôts.</p>' + cards
    );
  };

  binders.devoirs = function () {
    $$("[data-hw]").forEach((b) => {
      b.addEventListener("click", () => {
        const text = prompt("Collez ou décrivez votre travail :");
        if (!text) return;
        const subs = Store.homeworks();
        subs.push({
          id: uid(), homeworkId: b.dataset.hw,
          name: Store.profile().name || "Apprenant", text, date: today(), status: "déposé"
        });
        Store.saveHomeworks(subs);
        syncSilent(["submissions"]);
        nav();
      });
    });
    $$("[data-grade]").forEach((b) => {
      b.addEventListener("click", () => {
        const status = prompt("Correction / note (ex : « Bien, 8/10 — attention au sukun ») :");
        if (!status) return;
        const subs = Store.homeworks();
        const s = subs.find((x) => x.id === b.dataset.grade);
        s.status = status;
        s.corrected = today();
        Store.saveHomeworks(subs);
        syncSilent(["submissions"]);
        nav();
      });
    });
  };

  routes.fiches = function () {
    const F = DATA.fiches;
    const card = (f) =>
      '<div class="card"><h3>Fiche ' + f.n + " \u2014 " + esc(f.title) + "</h3>" +
      (f.lead ? "<p class='muted'>" + esc(f.lead) + "</p>" : "") +
      '<div class="grid cols3">' +
      f.items.map((it) =>
        '<div class="letter-card">' +
        (it.aj ? '<span class="aj ajami">' + esc(it.aj) + "</span>" : "") +
        '<div class="lt' + (isFf() ? " muted" : "") + '">' + esc(it.latin) + "</div>" +
        (it.note ? '<div class="nm">' + esc(it.note) + "</div>" : "") +
        "</div>").join("") +
      "</div></div>";
    return (
      '<h1>\ud83d\udcd7 Fiches p\u00e9dagogiques (support compl\u00e9mentaire)</h1>' +
      '<div class="notice">' + esc(F.notice) + "</div>" +
      '<p class="lead">' + esc(F.header) + "</p>" +
      '<p style="text-align:center;font-size:1.6rem"><span class="ajami">' + esc(F.motto) + "</span></p>" +
      (F.motto2 ? '<p style="text-align:center;font-size:1.25rem"><span class="ajami">' + esc(F.motto2) + "</span></p>" : "") +
      F.list.map(card).join("") +
      '<div class="card"><h3>Cr\u00e9dits</h3>' +
      '<p>Support con\u00e7u par <strong>Baba Ibrahim Barry (Ayouba Barry)</strong> \u2014 concepteur du clavier CaramBolfubhe \u00b7 cr\u00e9ateur du Labo4.</p>' +
      '<p>Clavier pulaar ajami : <a href="https://keyman.com/keyboards/carambolfulbhe" target="_blank" rel="noopener">keyman.com/keyboards/carambolfulbhe</a></p></div>'
    );
  };

  routes.documents = function () {
    const docs = DATA.docs.map((d) =>
      '<div class="card list-item"><h3>' + esc(d.label) + "</h3><p class='muted'>" + esc(d.note) + "</p>" +
      '<a class="btn small" href="' + esc(d.file) + '" download>⬇️ Télécharger</a></div>').join("");
    return (
      '<h1>📥 Documents téléchargeables</h1>' +
      '<p class="lead">Fichiers légers (quelques Ko) consultables hors ligne. Les PDF sont aussi imprimables.</p>' + docs
    );
  };

  /* ---------- Bibliothèque mondiale ---------- */

  async function openStoredLibrary(id, download) {
    const f = (Store.content().library || []).find((x) => x.id === id);
    if (!f) { alert("Œuvre introuvable sur cet appareil."); return; }
    const data = f.data || (typeof Files !== "undefined" && Files.get ? await Files.get(id) : "");
    if (!data) { alert("Fichier introuvable sur cet appareil."); return; }
    const url = URL.createObjectURL(dataURLtoBlob(data));
    const isPdf = /pdf/.test(f.type || "") || /\.pdf$/i.test(f.fileName || "");
    const a = document.createElement("a");
    a.href = url;
    if (download || !isPdf) { a.download = f.fileName || "oeuvre"; a.click(); }
    else { window.open(url, "_blank"); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  routes.bibliotheque = function () {
    const lib = D.library || [];
    const levels = ["D\u00e9butant", "Interm\u00e9diaire", "Avanc\u00e9"];
    const oeuvres = levels.map((lv) => {
      const list = D.sessions.filter((s) => s.level === lv);
      if (!list.length) return "";
      return "<h2>" + esc(lv) + "</h2>" + list.map((s) =>
        '<div class="card list-item"><h3>' + esc(s.title) + "</h3>" +
        '<p class="meta">\u23f1 ' + esc(s.duration) + " \u2014 " + esc(s.level) + "</p>" +
        '<a class="btn small" href="#/seance-' + s.id + '">Ouvrir la s\u00e9ance</a></div>').join("");
    }).join("");
    const docs = DATA.docs.map((d) =>
      '<div class="card list-item"><h3>' + esc(d.label) + "</h3><p class='muted'>" + esc(d.note) + "</p>" +
      '<a class="btn small" href="' + esc(d.file) + '" download>\u2b07\ufe0f T\u00e9l\u00e9charger</a></div>').join("");
    const canManage = Store.role() !== "learner";
    const depots = lib.map((f) =>
      '<div class="card list-item"><strong>' + esc(f.title) + "</strong>" +
      (f.author ? ' <span class="meta">\u2014 ' + esc(f.author) + "</span>" : "") +
      '<span class="meta"> \ud83d\udcce ' + esc(f.fileName) + " \u00b7 " + Math.max(1, Math.round(f.size / 1024)) + " Ko \u00b7 " + esc(f.date || "") + "</span>" +
      (f.desc ? '<p class="muted">' + esc(f.desc) + "</p>" : "") +
      '<div style="margin-top:6px">' +
      '<button class="btn small" data-open-lib="' + esc(f.id) + '">\ud83d\udcd6 Ouvrir</button> ' +
      '<button class="btn small ghost" data-dl-lib="' + esc(f.id) + '">\u2b07\ufe0f T\u00e9l\u00e9charger</button>' +
      (canManage ? ' <button class="btn small danger" data-del-lib="' + esc(f.id) + '" style="float:right">\ud83d\uddd1\ufe0f</button>' : "") +
      "</div></div>").join("") ||
      '<p class="muted">Aucune \u0153uvre d\u00e9pos\u00e9e pour le moment. Les administrateurs peuvent d\u00e9poser les tr\u00e9sors de la biblioth\u00e8que ci-dessous.</p>';
    const addForm = canManage ?
      "<h2>\u2795 D\u00e9poser une \u0153uvre dans la biblioth\u00e8que</h2>" +
      '<div class="card">' +
      '<label for="libTitle">Titre de l\'œuvre</label><input type="text" id="libTitle" placeholder="Ex : Qasida de...">' +
      '<label for="libAuthor">Auteur / transmetteur</label><input type="text" id="libAuthor" placeholder="Ex : Baba Ibrahim Barry">' +
      '<label for="libDesc">Description (facultatif)</label><textarea id="libDesc" rows="2" placeholder="De quoi s\'agit-il ?"></textarea>' +
      '<label for="libFile">Fichier (PDF, Word, image \u2014 100 Mo max)</label><input type="file" id="libFile">' +
      '<p style="margin-top:10px"><button class="btn" id="addLibraryFile">\ud83d\udcda D\u00e9poser dans la biblioth\u00e8que</button></p></div>' : "";
    return (
      "<h1>\ud83c\udf0d Biblioth\u00e8que mondiale des Ful\u0253e</h1>" +
      '<p class="lead">Le grand projet d\'échange : rassembler tous les trésors écrits en <strong>ajami pular à caractères harmonisés</strong> \u2014 poèmes, qasidas, leçons, documents \u2014 pour les transmettre aux Fulɓe du monde entier. <span class="muted">(Le Syllabaire جِنْكِنْ پُلَّر de Baba Ibrahim Barry en est la première contribution.)</span></p>' +
      "<h2>\ud83d\udcdc Les textes et leçons publiés (" + D.sessions.length + ")</h2>" + oeuvres +
      "<h2>\ud83d\udcc4 Les documents imprimables (" + DATA.docs.length + ")</h2>" + docs +
      "<h2>\ud83d\udcda Les œuvres déposées (" + lib.length + ")</h2>" + depots +
      addForm
    );
  };

  binders.bibliotheque = function () {
    $$("[data-open-lib]").forEach((b) =>
      b.addEventListener("click", () => openStoredLibrary(b.dataset.openLib, false)));
    $$("[data-dl-lib]").forEach((b) =>
      b.addEventListener("click", () => openStoredLibrary(b.dataset.dlLib, true)));
    $$("[data-del-lib]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Retirer cette œuvre de la bibliothèque ?")) return;
        const c = Store.content();
        c.library = (c.library || []).filter((x) => x.id !== b.dataset.delLib);
        if (typeof Files !== "undefined" && Files.del) Files.del(b.dataset.delLib);
        await persistContent(c);
      }));
    const addBtn = $("#addLibraryFile");
    if (addBtn) addBtn.addEventListener("click", async () => {
      const input = $("#libFile");
      const file = input.files && input.files[0];
      if (!file) { alert("Choisissez d'abord un fichier (PDF, Word ou image)."); return; }
      if (file.size > MAX_FILE) { alert("Fichier trop lourd (" + mo(file.size) + "). Limite : 100 Mo par fichier."); return; }
      const title = $("#libTitle").value.trim() || file.name.replace(/\.[^.]+$/, "");
      const src = await compressImage(file);
      if (src.size > MAX_FILE) { alert("Fichier trop lourd même après compression (" + mo(src.size) + "). Limite : 100 Mo par fichier."); return; }
      const reader = new FileReader();
      reader.onload = async () => {
        const c = Store.content();
        if (!c.library) c.library = [];
        c.library.push({ id: uid(), title, author: $("#libAuthor").value.trim(), desc: $("#libDesc").value.trim(),
          fileName: src.name, type: src.type, size: src.size, date: today(), data: reader.result });
        await persistContent(c);
        alert("Œuvre déposée dans la bibliothèque \u2705");
      };
      reader.readAsDataURL(src);
    });
  };

  /* ---------- M\u00e9diath\u00e8que des Ful\u0253e ---------- */

  async function openStoredMedia(id, download) {
    const f = (Store.content().media || []).find((x) => x.id === id);
    if (!f) { alert("M\u00e9dia introuvable sur cet appareil."); return; }
    const data = f.data || (typeof Files !== "undefined" && Files.get ? await Files.get(id) : "");
    if (!data) { alert("Fichier introuvable sur cet appareil."); return; }
    const url = URL.createObjectURL(dataURLtoBlob(data));
    const a = document.createElement("a");
    a.href = url;
    if (download) { a.download = f.fileName || "media"; a.click(); }
    else { window.open(url, "_blank"); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  routes.mediatheque = function () {
    const medias = D.media || [];
    const canManage = Store.role() !== "learner";
    const audioStore = Store.content().audio || {};
    const voices = Object.keys(audioStore).map((k) =>
      '<div class="card list-item"><strong>\ud83d\udd0a ' + audioLabelHtml(k) + "</strong>" +
      '<span class="meta"> enregistr\u00e9 le ' + esc((audioStore[k] || {}).date || "") + "</span>" +
      '<div style="margin-top:6px"><audio controls preload="none" data-src-rec="' + esc(k) + '"></audio></div></div>').join("") ||
      '<p class="muted">Aucun enregistrement de voix pour le moment. Les formateurs peuvent enregistrer leur voix dans l\u2019Administration (mots, lettres et 182 syllabes).</p>';
    const items = medias.map((f) => {
      const t = f.type || "";
      const player = /^audio\//.test(t) ?
          '<audio controls preload="none" style="width:100%" data-src-media="' + esc(f.id) + '"></audio>' :
          /^video\//.test(t) ?
          '<video controls preload="none" style="max-width:100%" data-src-media="' + esc(f.id) + '"></video>' : "";
      return '<div class="card list-item"><strong>\ud83c\udfac ' + esc(f.title) + "</strong>" +
        (f.author ? ' <span class="meta">\u2014 ' + esc(f.author) + "</span>" : "") +
        '<span class="meta"> \ud83d\udcce ' + esc(f.fileName) + " \u00b7 " + Math.max(1, Math.round(f.size / 1024)) + " Ko \u00b7 " + esc(f.date || "") + "</span>" +
        (f.desc ? '<p class="muted">' + esc(f.desc) + "</p>" : "") +
        (player ? '<div style="margin-top:6px">' + player + "</div>" : "") +
        '<div style="margin-top:6px">' +
        '<button class="btn small" data-open-med="' + esc(f.id) + '">\u25b6\ufe0f Ouvrir</button> ' +
        '<button class="btn small ghost" data-dl-med="' + esc(f.id) + '">\u2b07\ufe0f T\u00e9l\u00e9charger</button>' +
        (canManage ? ' <button class="btn small danger" data-del-med="' + esc(f.id) + '" style="float:right">\ud83d\uddd1\ufe0f</button>' : "") +
        "</div></div>";
    }).join("") ||
      '<p class="muted">Aucun m\u00e9dia d\u00e9pos\u00e9 pour le moment. Les administrateurs peuvent d\u00e9poser ici chants, qasidas r\u00e9cit\u00e9es, po\u00e8mes, le\u00e7ons audio et vid\u00e9os ci-dessous.</p>';
    const addForm = canManage ?
      "<h2>\u2795 D\u00e9poser un m\u00e9dia dans la m\u00e9diath\u00e8que</h2>" +
      '<div class="card">' +
      '<label for="mediaTitle">Titre du m\u00e9dia</label><input type="text" id="mediaTitle" placeholder="Ex : Qasida r\u00e9cit\u00e9e par...">' +
      '<label for="mediaAuthor">Auteur / voix</label><input type="text" id="mediaAuthor" placeholder="Ex : Baba Ibrahim Barry">' +
      '<label for="mediaDesc">Description (facultatif)</label><textarea id="mediaDesc" rows="2" placeholder="De quoi s\u2019agit-il ?"></textarea>' +
      '<label for="mediaFile">Fichier (audio, vid\u00e9o ou image \u2014 100 Mo max)</label><input type="file" id="mediaFile">' +
      '<p style="margin-top:10px"><button class="btn" id="addMediaFile">\ud83c\udfac D\u00e9poser dans la m\u00e9diath\u00e8que</button></p></div>' : "";
    return (
      "<h1>\ud83c\udfac M\u00e9diath\u00e8que des Ful\u0253e</h1>" +
      '<p class="lead">\u00c9coutez et regardez les tr\u00e9sors parl\u00e9s des Ful\u0253e : voix des lettres et syllabes, chants, qasidas r\u00e9cit\u00e9es, po\u00e8mes, le\u00e7ons enregistr\u00e9es \u2014 tout ce qui fait vivre la <strong>langue pular \u00e0 caract\u00e8res harmonis\u00e9s</strong>.</p>' +
      "<h2>\ud83d\udd0a Les voix enregistr\u00e9es (" + Object.keys(audioStore).length + ")</h2>" + voices +
      "<h2>\ud83c\udfac Les m\u00e9dias d\u00e9pos\u00e9s (" + medias.length + ")</h2>" + items +
      addForm
    );
  };

  binders.mediatheque = function () {
    $$("[data-src-rec]").forEach(async (el) => {
      const meta = (Store.content().audio || {})[el.dataset.srcRec];
      const data = meta && (meta.data || (typeof Files !== "undefined" && Files.get ? await Files.get("audio:" + el.dataset.srcRec) : ""));
      if (data) el.src = data;
    });
    $$("[data-src-media]").forEach(async (el) => {
      const f = (Store.content().media || []).find((x) => x.id === el.dataset.srcMedia);
      const data = f && (f.data || (typeof Files !== "undefined" && Files.get ? await Files.get(el.dataset.srcMedia) : ""));
      if (data) el.src = URL.createObjectURL(dataURLtoBlob(data));
    });
    $$("[data-open-med]").forEach((b) =>
      b.addEventListener("click", () => openStoredMedia(b.dataset.openMed, false)));
    $$("[data-dl-med]").forEach((b) =>
      b.addEventListener("click", () => openStoredMedia(b.dataset.dlMed, true)));
    $$("[data-del-med]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Retirer ce m\u00e9dia de la m\u00e9diath\u00e8que ?")) return;
        const c = Store.content();
        c.media = (c.media || []).filter((x) => x.id !== b.dataset.delMed);
        if (typeof Files !== "undefined" && Files.del) Files.del(b.dataset.delMed);
        await persistContent(c);
      }));
    const addBtn = $("#addMediaFile");
    if (addBtn) addBtn.addEventListener("click", async () => {
      const input = $("#mediaFile");
      const file = input.files && input.files[0];
      if (!file) { alert("Choisissez d'abord un fichier (audio, vid\u00e9o ou image)."); return; }
      if (file.size > MAX_FILE) { alert("Fichier trop lourd (" + mo(file.size) + "). Limite : 100 Mo par fichier."); return; }
      const title = $("#mediaTitle").value.trim() || file.name.replace(/\.[^.]+$/, "");
      const src = await compressImage(file);
      if (src.size > MAX_FILE) { alert("Fichier trop lourd m\u00eame apr\u00e8s compression (" + mo(src.size) + "). Limite : 100 Mo par fichier."); return; }
      const reader = new FileReader();
      reader.onload = async () => {
        const c = Store.content();
        if (!c.media) c.media = [];
        c.media.push({ id: uid(), title, author: $("#mediaAuthor").value.trim(), desc: $("#mediaDesc").value.trim(),
          fileName: src.name, type: src.type, size: src.size, date: today(), data: reader.result });
        await persistContent(c);
        alert("M\u00e9dia d\u00e9pos\u00e9 dans la m\u00e9diath\u00e8que \u2705");
      };
      reader.readAsDataURL(src);
    });
  };

  /* ---------- Forum Ful\u0253e \u2014 le grand plateau d'\u00e9change ---------- */

  function forumNow() {
    return new Date().toISOString().slice(0, 16).replace("T", " ");
  }

  routes.forum = function () {
    const threads = (Store.forum() || []).filter((t) => !t.deleted).slice().sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const canModerate = Store.role() !== "learner";
    const syncOk = typeof Sync !== "undefined" && Sync.ready();
    const list = threads.map((t) => {
      const replies = (t.replies || []).filter((r) => !r.deleted).map((r) =>
        '<div class="list-item" style="margin:6px 0;padding-left:10px;border-left:3px solid var(--ok)">' +
        "<strong>" + esc(r.name) + "</strong>" +
        '<span class="meta"> \u00b7 ' + esc(r.date || "") + "</span>" +
        (canModerate ? ' <button class="btn small danger" data-del-reply="' + esc(r.key || "") + '" data-tid="' + esc(t.id) + '" style="float:right">\ud83d\uddd1\ufe0f</button>' : "") +
        "<p style=\"margin:4px 0 0\">" + esc(r.text) + "</p></div>").join("");
      return '<div class="card list-item"><strong>\ud83d\udde3\ufe0f ' + esc(t.title) + "</strong>" +
        '<span class="meta"> \u2014 ' + esc(t.author) + " \u00b7 " + esc(t.date || "") + "</span>" +
        (canModerate ? ' <button class="btn small danger" data-del-thread="' + esc(t.id) + '" style="float:right">\ud83d\uddd1\ufe0f</button>' : "") +
        '<p style="margin:6px 0">' + esc(t.body) + "</p>" +
        "<details><summary>R\u00e9ponses (" + (t.replies || []).length + ")</summary>" + replies +
        '<div style="margin-top:8px">' +
        '<input type="text" id="rname-' + esc(t.id) + '" placeholder="Votre nom">' +
        '<input type="text" id="rtext-' + esc(t.id) + '" placeholder="Votre r\u00e9ponse\u2026" style="margin-top:6px">' +
        '<p style="margin-top:6px"><button class="btn small" data-reply="' + esc(t.id) + '">\u2795 R\u00e9pondre</button></p></div>' +
        "</details></div>";
    }).join("") ||
      '<p class="muted">Aucun sujet pour le moment. Ouvrez le premier sujet du grand plateau d\u2019\u00e9change des Ful\u0253e ci-dessous !</p>';
    const syncBar =
      '<div class="card" style="margin:14px 0"><strong>\ud83c\udf10 \u00c9changes entre appareils et entre pays</strong>' +
      (syncOk ?
        '<p class="muted" style="margin:6px 0">D\u00e8s qu\u2019un appareil publie, les autres re\u00e7oivent automatiquement les nouveaux \u00e9changes \u00e0 l\u2019ouverture du forum (ou avec le bouton ci-dessous).</p>' +
        '<p style="margin:6px 0"><button class="btn small" id="forumPull">\u2b07\ufe0f Recevoir les \u00e9changes du monde</button> ' +
        '<button class="btn small ghost" id="forumPush">\u2b06\ufe0f Publier mes \u00e9changes</button></p>' :
        '<p class="muted" style="margin:6px 0">Pour \u00e9changer entre appareils, connectez la salle de cours (menu \ud83c\udfeb Salle de cours \u2192 adresse et cl\u00e9 de classe). Sans connexion, les \u00e9changes restent sur cet appareil.</p>') +
      "</div>";
    const form =
      "<h2>\u2795 Ouvrir un nouveau sujet</h2>" +
      '<div class="card">' +
      '<label for="thName">Votre nom</label><input type="text" id="thName" placeholder="Ex : Baba Ibrahim Barry">' +
      '<label for="thTitle">Titre du sujet</label><input type="text" id="thTitle" placeholder="Ex : La place de l\u2019ajami dans l\u2019\u00e9cole coranique">' +
      '<label for="thText">Votre message</label><textarea id="thText" rows="3" placeholder="Partagez votre r\u00e9flexion avec les Ful\u0253e du monde\u2026"></textarea>' +
      '<p style="margin-top:10px"><button class="btn" id="addThread">\ud83d\udde3\ufe0f Publier le sujet</button></p>' +
      '<p class="muted">Courtoisie et respect obligatoires : les administrateurs et enseignants veillent au bon d\u00e9roulement des \u00e9changes et peuvent retirer tout message inadapt\u00e9.</p></div>';
    return (
      "<h1>\ud83c\udf0d Forum Ful\u0253e</h1>" +
      '<p class="lead">Le grand plateau d\u2019\u00e9change de tous les Ful\u0253e du monde : ici, chacun peut ouvrir un sujet, r\u00e9pondre, transmettre le savoir des anc\u00eatres et faire vivre la <strong>langue pular \u00e0 caract\u00e8res harmonis\u00e9s</strong>. <span class="ajami" lang="ar">\u062c\u064e\u0627\u0680\u065d\u0646\u0652\u062f\u0650\u0626\u065d\u0631\u064e\u0644\u0652</span></p>' +
      "<h2>\ud83d\udde3\ufe0f Les sujets d'\u00e9change (" + threads.length + ")</h2>" + list +
      syncBar + form
    );
  };

  binders.forum = function () {
    const addBtn = $("#addThread");
    if (addBtn) addBtn.addEventListener("click", async () => {
      const name = $("#thName").value.trim() || (Store.profile() || {}).name || "";
      const title = $("#thTitle").value.trim();
      const text = $("#thText").value.trim();
      if (!name) { alert("Indiquez votre nom pour participer au forum."); return; }
      if (!title || !text) { alert("\u00c9crivez le titre ET le message du sujet."); return; }
      const list = Store.forum() || [];
      list.unshift({ id: uid(), title, author: name, date: forumNow(), body: text, replies: [] });
      Store.saveForum(list);
      let msg = "Sujet publi\u00e9 dans le Forum Ful\u0253e \u2705";
      if (typeof Sync !== "undefined" && Sync.ready()) {
        const r = await Sync.push(["forum"]).catch(() => null);
        if (r && r.ok) msg += "\n\ud83c\udf10 Vos \u00e9changes ont \u00e9t\u00e9 envoy\u00e9s vers la classe connect\u00e9e.";
        else msg += "\n\u26a0\ufe0f Non envoy\u00e9 vers la classe connect\u00e9e (r\u00e9essayez avec \u2b06\ufe0f Publier).";
      }
      alert(msg);
      nav();
    });
    $$("[data-reply]").forEach((b) =>
      b.addEventListener("click", async () => {
        const tid = b.dataset.reply;
        const name = ($("#rname-" + tid) || {}).value;
        const text = (($("#rtext-" + tid) || {}).value || "").trim();
        const who = (name || "").trim() || (Store.profile() || {}).name || "";
        if (!who) { alert("Indiquez votre nom pour r\u00e9pondre."); return; }
        if (!text) { alert("\u00c9crivez votre r\u00e9ponse."); return; }
        const t = (Store.forum() || []).find((x) => x.id === tid);
        if (!t) return;
        t.replies = t.replies || [];
        t.replies.push({ key: uid(), name: who, text, date: forumNow() });
        Store.saveForum(Store.forum());
        if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["forum"]).catch(() => {});
        alert("R\u00e9ponse publi\u00e9e \u2705");
        nav();
      }));
    $$("[data-del-thread]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Supprimer ce sujet du forum ?")) return;
        Store.saveForum((Store.forum() || []).map((x) => x.id === b.dataset.delThread
          ? { id: x.id, deleted: true, title: x.title, date: x.date }
          : x));
        if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["forum"]).catch(() => {});
        nav();
      }));
    $$("[data-del-reply]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Supprimer cette r\u00e9ponse ?")) return;
        const t = (Store.forum() || []).find((x) => x.id === b.dataset.tid);
        if (t) {
          t.replies = (t.replies || []).map((r) => (r.key || "") === b.dataset.delReply
            ? { key: r.key, deleted: true, name: r.name, date: r.date, text: r.text }
            : r);
          Store.saveForum(Store.forum());
          if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["forum"]).catch(() => {});
        }
        nav();
      }));
    const pullBtn = $("#forumPull");
    if (pullBtn) pullBtn.addEventListener("click", async () => {
      const r = await Sync.pull();
      alert(r.ok ? "\u00c9changes re\u00e7us du monde \u2705 (" + ((r.summary || {}).forum || 0) + " nouveaux)" : "\u00c9chec de la r\u00e9ception : " + (r.error || "?"));
      nav();
    });
    const pushBtn = $("#forumPush");
    if (pushBtn) pushBtn.addEventListener("click", async () => {
      const r = await Sync.push(["forum"]);
      alert(r.ok ? "Vos \u00e9changes ont \u00e9t\u00e9 publi\u00e9s \u2705" : "\u00c9chec de la publication : " + (r.error || "?"));
      nav();
    });
    // R\u00e9ception automatique : quand on ouvre le forum, on va chercher les \u00e9changes du monde
    if (typeof Sync !== "undefined" && Sync.ready()) {
      Sync.pull().then((r) => {
        if (r && r.ok && (r.summary || {}).forum > 0) nav();
      }).catch(() => {});
    }
  };

  /* ---------- Kumpite Ful\u0253e — espace d'actualit\u00e9 ---------- */

  routes.kumpite = function () {
    const officialNews = (typeof DATA !== "undefined" && DATA.officialNews) || [];
    const items = officialNews
      .concat(D.news || [])
      .filter((n) => !(D.deletedNews || []).includes(n.id))
      .slice()
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const canPublish = Store.role() !== "learner";
    const syncOk = typeof Sync !== "undefined" && Sync.ready();
    const list = items.map((n) => {
      const paras = String(n.body || "").split(/\n+/).map((p) => p.trim()).filter(Boolean)
        /* MULTILINGUE : un paragraphe sans caractères arabes/ajami (français, anglais…)
           s'affiche en lecture normale gauche→droite ; un paragraphe ajami reste en RTL. */
        .map((p) => /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(p)
          ? '<p class="ajami" lang="ar" style="margin:8px 0">' + esc(p) + "</p>"
          : '<p lang="fr" dir="ltr" style="margin:8px 0">' + esc(p) + "</p>").join("");
      return '<div class="card list-item"><strong class="ajami" lang="ar" dir="rtl">📰 ' + esc(n.title) + "</strong>" +
        '<span class="meta"> \u2014 ' + esc(n.author || "") + " \u00b7 " + esc(n.date || "") + "</span>" +
        (canPublish ? ' <button class="btn small danger" data-del-news="' + esc(n.id) + '" style="float:right">🗑️</button>' : "") +
        paras + "</div>";
    }).join("") ||
      '<p class="ajami" lang="ar" style="margin:8px 0">كُنْپِتࣹ مَ هِࢠࣹ ٴَامْندٝ. كُنْپِتࣹ فُلْࢠࣹ پٝنُيَاگَلْ هِࢠࣹ إࣹ أَبَجَدَ پُلَرْ.</p>' +
      '<p class="muted">Aucune actualit\u00e9 pour le moment. Les administrateurs et enseignants publieront ici les nouvelles et faits divers des Ful\u0253e, en pular \u00e0 caract\u00e8res harmonis\u00e9s.</p>';
    const syncBar =
      '<div class="card" style="margin:14px 0"><strong>🌐 <span class="ajami" lang="ar">كُنْپِتࣹ إࣹ مَࢠّࣹ فٝدّٝ إࣹ لٝيْدِ فٝدّٝ</span></strong>' +
      '<p class="muted" style="margin:4px 0 0">Actualit\u00e9s entre appareils et entre pays.</p>' +
      (syncOk ?
        '<p class="muted" style="margin:6px 0">D\u00e8s qu\u2019un appareil publie une actualit\u00e9, les autres la re\u00e7oivent en ouvrant cette page (ou avec le bouton ci-dessous).</p>' +
        '<p style="margin:6px 0"><button class="btn small" id="kumpitePull">\u2b07\uFE0F Recevoir les actualit\u00e9s</button> ' +
        '<button class="btn small ghost" id="kumpitePush">\u2b06\uFE0F Envoyer mes actualit\u00e9s</button></p>' :
        '<p class="muted" style="margin:6px 0">Pour partager les actualit\u00e9s entre appareils, connectez la salle de cours (menu 🎓 Salle de cours \u2192 adresse et cl\u00e9 de classe). Sans connexion, les actualit\u00e9s restent sur cet appareil.</p>') +
      "</div>";
    const form = canPublish ?
      "<h2>\u2795 Publier une actualit\u00e9</h2>" +
      '<div class="card">' +
      '<label for="newsTitle"><span class="ajami" lang="ar">كُنْپِتࣹ فُلْࢠࣹ</span> — titre de l\u2019actualit\u00e9 (ajami harmonis\u00e9)</label>' +
      '<input type="text" id="newsTitle" dir="rtl" placeholder="\u0643\u064f\u0646\u0652\u067e\u0650\u062a\u08f9 \u0641\u064f\u0644\u0652\u08a0\u08f9">' +
      '<label for="newsBody" style="margin-top:10px"><span class="ajami" lang="ar">كُنْپِتࣹ فُلْࢠࣹ</span> — texte de l\u2019actualit\u00e9 (ajami harmonis\u00e9, un paragraphe par ligne)</label>' +
      '<textarea id="newsBody" rows="6" dir="rtl" style="font-size:1.15em"></textarea>' +
      '<p style="margin-top:10px"><button class="btn" id="addNews">📰 Publier l\u2019actualit\u00e9 <span class="ajami" lang="ar">كُنْپِتࣹ</span></button></p>' +
      '<p class="muted">L\u2019actualit\u00e9 part ensuite vers tous les appareils connect\u00e9s \u00e0 la classe (\u2b06\uFE0F Envoyer mes contenus, ou automatiquement ci-dessus).</p></div>' : "";
    return (
      "<h1>📰 <span class=\"ajami\" lang=\"ar\">\u0643\u064f\u0646\u0652\u067e\u0650\u062a\u08f9 \u0641\u064f\u0644\u0652\u08a0\u08f9</span></h1>" +
      '<p class="muted" style="margin-top:6px">« Kumpite Fulɓe » signifie <strong>« actualité Fulɓe »</strong>.</p>' +
      '<p class="lead ajami" lang="ar" dir="rtl">هِࢠࣹ كَنْكٝ وٝنِ كُنْپِتࣹ فُلْࢠࣹ : كُنْپِتࣹ مَࢠّࣹ فٝدّٝ، يِمْࢠࣹ فٝدّٝ وٝنَالِ إࣹ أَبَجَدَ پُلَرْ.</p>' +
      '<p class="lead muted">L\u2019espace des <strong>actualit\u00e9s des Ful\u0253e</strong> : informations, faits divers et nouvelles du monde, \u00e9crits en <strong>pular \u00e0 caract\u00e8res harmonis\u00e9s</strong> pour que chaque passionn\u00e9 d\u2019ajami lise dans sa propre langue, avec attention et passion.</p>' +
      "<h2>📰 <span class=\"ajami\" lang=\"ar\">\u0643\u064f\u0646\u0652\u067e\u0650\u062a\u08f9</span> (" + items.length + ")</h2>" + list +
      syncBar + form
    );
  };

  binders.kumpite = function () {
    const addBtn = $("#addNews");
    if (addBtn) addBtn.addEventListener("click", async () => {
      const title = $("#newsTitle").value.trim();
      const body = $("#newsBody").value.trim();
      if (!title || !body) { alert("\u00c9crivez le titre ET le texte de l\u2019actualit\u00e9."); return; }
      const c = Store.content();
      c.news = c.news || [];
      c.news.unshift({ id: uid(), title, author: (Store.profile() || {}).name || "Administration", date: forumNow(), body });
      await persistContent(c);
      if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["content"]).catch(() => {});
      alert("Actualit\u00e9 publi\u00e9e dans Kumpite Ful\u0253e \u2705");
      nav();
    });
    $$("[data-del-news]").forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Supprimer cette actualit\u00e9 ?")) return;
        const c = Store.content();
        c.news = (c.news || []).filter((n) => n.id !== b.dataset.delNews);
        c.deletedNews = c.deletedNews || [];
        if (!c.deletedNews.includes(b.dataset.delNews)) c.deletedNews.push(b.dataset.delNews);
        await persistContent(c);
        if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["content"]).catch(() => {});
      }));
    const pullBtn = $("#kumpitePull");
    if (pullBtn) pullBtn.addEventListener("click", async () => {
      const r = await Sync.pull();
      alert(r.ok ? "Actualit\u00e9s re\u00e7ues du monde \u2705" : "\u00c9chec de la r\u00e9ception : " + (r.error || "?"));
      nav();
    });
    const pushBtn = $("#kumpitePush");
    if (pushBtn) pushBtn.addEventListener("click", async () => {
      const r = await Sync.push(["content"]);
      alert(r.ok ? "Vos actualit\u00e9s ont \u00e9t\u00e9 publi\u00e9es \u2705" : "\u00c9chec de la publication : " + (r.error || "?"));
      nav();
    });
    // R\u00e9ception automatique : \u00e0 l'ouverture de Kumpite, on va chercher les actualit\u00e9s du monde
    // (on ne rafra\u00eechit la page que si de nouvelles actualit\u00e9s sont vraiment arriv\u00e9es)
    if (typeof Sync !== "undefined" && Sync.ready()) {
      const before = (Store.content().news || []).length;
      Sync.pull().then((r) => {
        const after = (Store.content().news || []).length;
        if (r && r.ok && after > before) nav();
      }).catch(() => {});
    }
  };
  /* ---------- Partage et promotion ---------- */

  const APP_URL = "https://doucki56.github.io/pular-ajami-app-/";

  function shareApp() {
    const text = "Apprenez le pular (fulfulde) en \u00e9criture ajami harmonis\u00e9e \u2014 gratuit et hors ligne : ";
    if (navigator.share) {
      navigator.share({ title: "Pular Ajami", text: text, url: APP_URL }).catch(() => {});
    } else {
      window.open("https://wa.me/?text=" + encodeURIComponent(text + APP_URL), "_blank");
    }
  }

  function socialLinks() {
    const t = encodeURIComponent("Apprenez le pular (fulfulde) en écriture ajami harmonisée — gratuit et hors ligne : " + APP_URL);
    const u = encodeURIComponent(APP_URL);
    return (
      '<p class="muted" style="margin-top:8px">Ou partager directement :</p>' +
      '<p>' +
      '<a class="btn small" href="https://wa.me/?text=' + t + '" target="_blank" rel="noopener">💬 WhatsApp</a> ' +
      '<a class="btn small" href="https://t.me/share/url?url=' + u + '&text=' + t + '" target="_blank" rel="noopener">✈️ Telegram</a> ' +
      '<a class="btn small" href="https://www.facebook.com/sharer/sharer.php?u=' + u + '" target="_blank" rel="noopener">📘 Facebook</a> ' +
      '<a class="btn small" href="https://twitter.com/intent/tweet?url=' + u + '&text=' + t + '" target="_blank" rel="noopener">🐦 X</a></p>'
    );
  }

  routes.qrcode = function () {
    let qr = "";
    try { qr = (typeof QR !== "undefined") ? QR.svg(APP_URL, 260) : ""; } catch (e) { qr = ""; }
    return (
      '<h1>📱 Partager l\'application (QR)</h1>' +
      '<p class="lead">Imprimez cette affiche et affichez-la \u00e0 l\'\u00e9cole, la mosqu\u00e9e, le march\u00e9 : chaque personne peut scanner le code avec la cam\u00e9ra du t\u00e9l\u00e9phone pour ouvrir l\'application.</p>' +
      '<div class="poster">' +
      '<div class="poster-brand"><span class="poster-ajami ajami">\u062c\u064e\u0645\u0652</span><strong>Pular Ajami</strong></div>' +
      '<p class="poster-title">Apprenez le pular en \u00e9criture ajami harmonis\u00e9e</p>' +
      (qr ? '<div class="poster-qr">' + qr + "</div>" : '<p class="muted">Code QR indisponible sur cet appareil.</p>') +
      '<p class="poster-url">' + esc(APP_URL) + "</p>" +
      '<p class="poster-note">Lire \u00b7 \u00c9crire \u00b7 Parler \u00b7 R\u00e9viser \u2014 gratuit, hors ligne</p>' +
      "</div>" +
      '<div class="no-print" style="margin-top:15px">' +
      '<button class="btn gold" id="printPoster">🖨️ Imprimer l\'affiche</button> ' +
      '<button class="btn" id="shareFromQr">📤 Partager le lien</button></div>' +
      '<div class="no-print">' + socialLinks() + "</div>"
    );
  };

  binders.qrcode = function () {
    const pr = $("#printPoster");
    if (pr) pr.addEventListener("click", () => window.print());
    const sh = $("#shareFromQr");
    if (sh) sh.addEventListener("click", shareApp);
  };

  const PROPOS = {
    fr: {
      h1: "\u2139\ufe0f \u00c0 propos",
      cards: [
        { t: "\ud83d\udcdc Une \u00e9criture ancienne et pleine",
          b: `<p>Le pular (fulfulde) s\u2019\u00e9crit en <strong>ajami</strong> \u2014 caract\u00e8res arabes adapt\u00e9s \u2014 depuis plusieurs si\u00e8cles. Les manuscrits peuls en ajami sont parmi les plus anciens \u00e9crits de la r\u00e9gion : bien des textes que nous lisons aujourd\u2019hui en latin ou en adlam ont d\u2019abord \u00e9t\u00e9 r\u00e9dig\u00e9s en ajami.</p><p>L\u2019ajami harmonis\u00e9 peut tout exprimer en pular : r\u00e9cits, sciences, po\u00e9sie, enseignements religieux et vie quotidienne.</p>` },
        { t: "\ud83e\udd1d L\u2019harmonisation",
          b: `<p>Pour que tous \u00e9crivent de la m\u00eame fa\u00e7on, les sp\u00e9cialistes ont harmonis\u00e9 l\u2019alphabet ajami (r\u00e9f\u00e9rence : <strong>alphabet harmonis\u00e9 de Bamako, 1987</strong>, norme ISESCO / UNESCO). Cette application suit le <strong>Manuel de transcription Ajami Pulaar \u21c4 Latin harmonis\u00e9</strong> et le support p\u00e9dagogique de <strong>Baba Ibrahim Barry (Ayouba Barry)</strong>, concepteur du clavier CaramBolfubhe.</p><p>Clavier pulaar ajami : <a href="https://keyman.com/keyboards/carambolfulbhe" target="_blank" rel="noopener">keyman.com/keyboards/carambolfulbhe</a></p>` },
        { t: "\ud83c\udfaf La mission de cette application",
          b: `<p>L\u2019\u00e9criture ajami pulaar est menac\u00e9e de disparition. Cette application aide \u00e0 la <strong>p\u00e9renniser</strong> et \u00e0 la <strong>faire conna\u00eetre</strong> : lire, \u00e9crire, parler, r\u00e9viser, avec une salle de cours connect\u00e9e, des devoirs corrig\u00e9s et des documents imprimables.</p><p>Elle est <strong>gratuite</strong>, fonctionne <strong>hors ligne</strong> apr\u00e8s la premi\u00e8re visite, et s\u2019installe sur Android, iPhone, Windows, macOS et Linux.</p>` }
      ]
    },
    fl: {
      h1: "\u2139\ufe0f Fii mun",
      cards: [
        { t: "\ud83d\udcdc Winndugol \u0253ooyngol e heewngol",
          b: `<p>Pulaar (fulfulde) winndirtee ko e <strong>ajami</strong> \u2014 alkule aarabu \u0253eydaa\u0257e \u2014 gila e teemedde duu\u0253i \u0257uu\u0257\u0253i. Binndan\u0257e Ful\u0253e e ajami ko gooto e binndan\u0257e \u0253ur\u0257e \u0253ooyde e nokku hee : ko \u0257uu\u0253i e binndan\u0257e \u0257e en ndayngata hannde e latin walla adlam, ko e ajami \u0253e cosi \u0257e. <strong>Ajami harmonis\u00e9</strong> waawi humpitaade fof e pulaar : t\u00e2riikaaji, ganndal, yimre, ja\u014bde diina e nguurndam \u00f1alnde kala.</p>` },
        { t: "\ud83e\udd1d Jaa\u0253ondiral",
          b: `<p>Fii yo fof winndu e laawol gootol, karallo'en \u0253en harmonisasiima alkule ajami (e wiyde : <strong>alkule harmonis\u00e9 Bamako, 1987</strong>, sariya ISESCO / UNESCO). Oo app (application) jokki <strong>Deftere winndugol Ajami Pulaar \u21c4 Latin harmonis\u00e9</strong> e ka\u0253ir\u0257e janngingol <strong>Baba Ibrahim Barry (Ayouba Barry)</strong>, cosoowo Winndirgal CaramBolfubhe.</p><p>Winndirgal pulaar ajami : <a href="https://keyman.com/keyboards/carambolfulbhe" target="_blank" rel="noopener">keyman.com/keyboards/carambolfulbhe</a></p>` },
        { t: "\ud83c\udfaf Gollal oo app",
          b: `<p>Winndugol ajami pulaar ina woni e bone majjere. Oo app ina walla fii \u0253uum yo \u0253um <strong>duum e anndee</strong> : tarugol, winndugol, haalugol, \u0257emmbindingol, e suudu janngirdu jokkondirndu, golle galle \u0257e ndewtaa, e binndan\u0257e \u0257e mbaawi winnditeede. Ko \u0257um meere, ina golla <strong>e nder internet</strong> (hors ligne) \u0253aawo njillu gadano, ina waawi wa\u0257eede e Android, iPhone, Windows, macOS e Linux.</p>` }
      ]
    },
    ff: {
      h1: "\u2139\ufe0f فِي مُنْ",
      cards: [
        { t: "\ud83d\udcdc وِنَّدُگٝلْ ࢠٝيْنْگٝلْ إࣹ هࣹيْنْگٝلْ",
          b: `<p>پُلَرْ (فُلْفُلْدࣹ) وِنِّرْتࣹيْ كٝ إࣹ <strong>عَجَمِي</strong> \u2014 أَلْكُلࣹ عَرَبُ ࢠࣹيْدَاطࣹ \u2014 گِلَ إࣹ تࣹيْمࣹدّࣹ دُوࢠِ طُّطِّ. بِنْدَنْطࣹ فُلْࢠࣹ إࣹ عَجَمِي كٝ گٝوتٝ إࣹ بِنْدَنْطࣹ ࢠُرْطࣹ ࢠٝيْدࣹ إࣹ نٝكُّ هࣹيْ : كٝ طُّطِّ إࣹ بِنْدَنْطࣹ طࣹ إࣹنْ نْدَيْيْنْگَتَا هَنْدࣹ إࣹ لَتِنْ وَلَّ أَدْلَمْ، كٝ إࣹ عَجَمِي ࢠࣹ ݖٝسِ طࣹ. <strong>عَجَمِي هَرْمٝنِيزࣹ</strong> وَاوِي هُمْپِتَادࣹ فٝفْ إࣹ پُلَرْ : تَارِيكَاجِ، گَنَّدَلْ، يِمْرࣹ، جَنْدࣹ دِينَا إࣹ نْگُورْنْدَمْ ݧَلْنْدࣹ كَلَ.</p>` },
        { t: "\ud83e\udd1d جَاࢠٝندِرَلْ",
          b: `<p>فِي يٝ فٝفْ وِنْدُ إࣹ لَاوٝلْ گٝوتٝلْ، كَرَلّٝءࣹنْ ࢠࣹنْ هَرْمٝنِيزَاسِيمَ أَلْكُلࣹ عَجَمِي (إࣹ وِيدࣹ : <strong>أَلْكُلࣹ هَرْمٝنِيزࣹ بَمَكٝ، ١٩٨٧</strong>، سَرِيَ إِيسِسْكٝ / يُونࣹسْكٝ). أٝوْ أَبْ جٝكِّ <strong>دࣹفْتࣹرࣹ وِنَّدُگٝلْ عَجَمِي پُلَرْ ⇄ لَتِنْ هَرْمٝنِيزࣹ</strong> إࣹ كَࢠِرْطࣹ جَنِّنْگٝلْ <strong>بَابَ إِبْرَاهِيمْ بَارِّ (أَيُوبَ بَارِّ)</strong>، ݖٝسٝوْوٝ وِنْندِرْگَلْ كَرَامْبٝلْفُبْهࣹ.</p><p>وِنْندِرْگَلْ پُلَرْ عَجَمِي : <a href="https://keyman.com/keyboards/carambolfulbhe" target="_blank" rel="noopener">keyman.com/keyboards/carambolfulbhe</a></p>` },
        { t: "\ud83c\udfaf گٝلَّلْ أٝو app",
          b: `<p>وِنَّدُگٝلْ عَجَمِي پُلَرْ إِنَ وٝنِ إࣹ بٝنࣹ مَجِّرࣹ. أٝوْ أَبْ إِنَ وَلَّ فِي طُّمْ يٝ <strong>طُمْ دُومْ إࣹ أَنْدࣹيْ</strong> : تَرُگٝلْ، وِنَّدُگٝلْ، هَالُگٝلْ، طࣹمِّنْدِنْگٝلْ، إࣹ سُودُ جَنِّرْدُ جٝكّٝنْدِرْنْدُ، گٝلّࣹ گَلّࣹ طࣹ نْدࣹوْتَ، إࣹ بِنْدَنْطࣹ طࣹ مْبَاوِي وِنِّتࣹيْدࣹ. <strong>كٝ طُمْ مࣹيْرࣹ</strong>، إِنَ گٝلَّ <strong>إࣹ نْدࣹرْ إِنْتࣹرْنࣹتْ</strong> (هٝرْ لِينْيࣹ) ࢠَّوْوٝ نْجِلُّ گَدَنٝ، إِنَ وَاوِي وَطࣹيْدࣹ إࣹ أَنْدْرٝيِيدْ، إِيفٝونْ، وِنْدٝوْسْ، مَاكْٝئٝسْ إࣹ لِينُوكْسْ.</p>` }
      ]
    }
  };

  routes.apropos = function () {
    const l = (typeof I18N !== "undefined") ? I18N.lang() : "fr";
    const P = PROPOS[l] || PROPOS.fr;
    const aj = l === "ff";
    const at = aj ? ' class="ajami" lang="ar"' : "";
    return (
      "<h1" + at + ">" + P.h1 + "</h1>" +
      P.cards.map((c) =>
        '<div class="card"><h3' + at + ">" + c.t + "</h3>" +
        "<div" + at + ">" + c.b + "</div></div>"
      ).join("") +
      '<p class="muted" style="text-align:center">\ud83d\udc41\ufe0f Visites du site : <strong class="visit-count">' + (visitCount === null ? "\u2026" : visitCount) + "</strong></p>" +
      '<p><button class="btn gold" id="shareFromApropos">\ud83d\udce4 Partager l\u2019application</button></p>' +
      '<div class="no-print">' + socialLinks() + "</div>"
    );
  };

  binders.apropos = function () {
    const sh = $("#shareFromApropos");
    if (sh) sh.addEventListener("click", shareApp);
  };

  /* ---------- Clavier ajami (KeymanWeb - CaramBolfubhe) ---------- */

  const KMW_VER = "18.0.249";
  const KMW_KBD = "Keyboard_carambolfulbhe";
  const KMW_LANG = "ff-arab";
  let kmwState = "idle";

  function kmwStatusHtml() {
    if (kmwState === "loading")
      return '<p class="muted">\u23f3 Chargement du clavier ajami\u2026 (connexion internet n\u00e9cessaire)</p>';
    if (kmwState === "active")
      return '<p>\u2705 <strong>Clavier CaramBolfubhe activ\u00e9 !</strong> Touchez n\'importe quel champ de texte de l\'application (questions, devoirs, administration) : le clavier ajami appara\u00eet.</p>';
    if (kmwState === "error")
      return '<p class="muted">\u26a0\ufe0f Impossible de charger le clavier (pas de connexion internet ?). Le clavier web fonctionne en ligne. Pour \u00e9crire hors ligne, installez CaramBolfubhe sur votre appareil : <a href="https://keyman.com/keyboards/carambolfulbhe" target="_blank" rel="noopener">keyman.com/keyboards/carambolfulbhe</a>.</p>';
    return "";
  }

  function kmwRefreshStatus() {
    const st = $("#kmwStatus");
    if (st) st.innerHTML = kmwStatusHtml();
  }

  function loadKmwScript(src) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = src;
      tag.onload = resolve;
      tag.onerror = reject;
      document.head.appendChild(tag);
    });
  }

  async function loadKmw() {
    if (kmwState === "loading" || kmwState === "active") return;
    kmwState = "loading";
    kmwRefreshStatus();
    const base = "https://s.keyman.com/kmw/engine/" + KMW_VER + "/";
    try {
      await loadKmwScript(base + "keymanweb.js");
      try { await loadKmwScript(base + "kmwuitoggle.js"); } catch (e) {}
      await window.keyman.init({ attachType: "auto" });
      window.keyman.addKeyboards("carambolfulbhe");
      let tries = 0;
      await new Promise((resolve, reject) => {
        const timer = setInterval(() => {
          tries++;
          let found = false;
          try {
            const kbs = window.keyman.getKeyboards ? window.keyman.getKeyboards() : [];
            found = kbs.some((k) => (k.internalName || k.id || "").indexOf("carambolfulbhe") !== -1);
          } catch (e) { found = false; }
          if (found) { clearInterval(timer); resolve(); }
          else if (tries > 40) { clearInterval(timer); reject(new Error("clavier introuvable")); }
        }, 250);
      });
      window.keyman.setActiveKeyboard(KMW_KBD, KMW_LANG);
      kmwState = "active";
      kmwRefreshStatus();
      const demo = $("#kmwDemo");
      if (demo) demo.focus();
    } catch (e) {
      kmwState = "error";
      kmwRefreshStatus();
    }
  }

  routes.clavier = function () {
    return (
      '<h1>\u2328\ufe0f Clavier ajami (CaramBolfubhe)</h1>' +
      '<p class="lead">\u00c9crivez directement en <strong>pular ajami harmonis\u00e9</strong> dans l\'application, m\u00eame sans avoir install\u00e9 le clavier CaramBolfubhe sur votre ordinateur ou votre tablette.</p>' +
      '<div class="card"><h3>\ud83e\udd47 Le clavier CaramBolfubhe \u2014 la meilleure solution</h3>' +
      '<p class="muted">Pour \u00e9crire en poular arabic \u00e0 caract\u00e8res harmonis\u00e9s ajami, le clavier CaramBolfubhe est la meilleure solution \u2014 texte valid\u00e9 par Baba Ibrahim Barry (Ayouba Barry), cr\u00e9ateur du Labo4 et du clavier CaramBolfubhe.</p>' +
      '<p class="ajami" lang="ar" dir="rtl" style="font-size:1.15rem">\u0641\u0650\u064a \u0648\u0650\u0646\u0652\u0646\u062f\u08f9\u062f\u08f9 \u0625\u08f9 \u067e\u064f\u0644\u064e\u0631\u0652 \u0625\u08f9 \u0623\u064e\u0644\u0652\u0643\u064f\u0644\u08f9 \u0639\u064e\u062c\u064e\u0645\u0650\u064a (\u0623\u064e\u0644\u0652\u0643\u064f\u0644\u08f9 \u0639\u064e\u0631\u064e\u0628\u064f \u0647\u064e\u0631\u0652\u0645\u065d\u0646\u0650\u064a\u0632\u08f9)\u060c \u0644\u064e\u0627\u0648\u065d\u0644\u0652 \u08a0\u064f\u0631\u0652\u0646\u0652\u06af\u065d\u0644\u0652 \u0641\u064e\u0627\u0637\u08f9 \u0625\u08f9 \u0647\u065d\u0648\u0652\u0644\u0652\u0646\u064f\u062f\u08f9 \u0643\u065d \u0647\u064f\u0648\u062a\u065d\u0631\u064e\u0627\u062f\u08f9 \u06af\u065d\u0648\u062a\u065d \u0625\u08f9 \u0648\u0650\u0646\u0652\u062f\u0650\u0631\u0652\u0637\u08f9 \u0637\u08f9 \u0767\u065d\u0633\u064e\u0627 \u0625\u08f9 \u062f\u065d\u0648\u0652 \u0625\u0650\u067e\u0652\u0644\u064e\u0627\u062a\u0652\u0641\u065d\u0645\u0652 \u0643\u08f9\u064a\u0652\u0645\u064e\u0646\u0652. \u0637\u08f9\u064a\u0652 \u0643\u065d \u0767\u064f\u08a0\u08f9 \u08a0\u064f\u0631\u0652\u0637\u08f9 \u0641\u065d\u062a\u0652\u062f\u08f9 \u0625\u08f9 \u0646\u064e\u0627\u0645\u0652\u0646\u064e\u0644\u0652 \u0645\u064e\u0627.</p>' +
      '<p><strong>\ud83c\udfc1 \u0767\u064f\u08a0\u064e\u0644\u0652 \u08a0\u064f\u0631\u0652\u0646\u064e\u0644\u0652 \u0644\u064e\u062a\u08a0\u064e\u0644\u0652 : \u0648\u0650\u0646\u0652\u062f\u0650\u0631\u0652\u06af\u064e\u0644\u0652 "Carambolfulbhe"</strong></p>' +
      '<p class="ajami" lang="ar" dir="rtl" style="font-size:1.15rem">\u0643\u065d \u0637\u064f\u0645\u0652 \u0648\u0650\u0646\u0652\u062f\u0650\u0631\u0652\u06af\u064e\u0644\u0652 \u08a0\u064f\u0631\u0652\u0646\u0652\u06af\u064e\u0644\u0652 \u0641\u065d\u062a\u0652\u062f\u08f9 \u0625\u08f9 \u064a\u08f9\u064a\u0633\u065d \u0646\u064e\u0627\u0645\u0652\u0646\u064e\u0644\u0652 \u0645\u064e\u0627 "\u0623\u064e\u0644\u0652\u0643\u064f\u0644\u08f9 \u0647\u064e\u0631\u0652\u0645\u065d\u0646\u0650\u064a\u0632\u08f9". \u0625\u0650\u0646\u064e \u0633\u0650\u0641\u065d\u0631\u064e \u08a0\u064f\u0631\u0650 \u0644\u064e\u062a\u08a0\u0652\u062f\u08f9 \u0648\u065d\u0646\u0652\u062f\u08f9 \u0643\u065d "\u0648\u0650\u0646\u0652\u062f\u0650\u0631\u0652\u06af\u064e\u0644\u0652 \u067e\u064f\u0644\u064e\u0631\u0652 \u0647\u064e\u0631\u0652\u0645\u065d\u0646\u0650\u064a\u0632\u08f9 \u0641\u0650\u064a \u0648\u0650\u0646\u0652\u062f\u064f\u062f\u08f9 \u0625\u08f9 \u067e\u064f\u0644\u064e\u0631\u0652 \u0625\u08f9 \u0623\u064e\u0644\u0652\u0643\u064f\u0644\u08f9 \u067e\u064f\u0644\u064e\u0631\u0652 \u08a0\u064f\u0631\u0652\u0637\u08f9 \u08a0\u065d\u0648\u064a\u0652\u062f\u08f9 \u0625\u08f9 \u08a0\u064f\u0631\u0652\u0637\u08f9 \u0623\u064e\u0646\u0652\u0646\u064f\u062f\u064f\u062f\u08f9".</p>' +
      '<p class="ajami" lang="ar" dir="rtl" style="font-size:1.1rem">\u00b7 \u0637\u08f9\u0645\u0652\u0646\u0652\u06af\u064e\u0644\u0652 : \u0767\u065d\u0633\u064e\u0627 \u0641\u0650\u064a \u067e\u064f\u0644\u064e\u0631\u0652 (\u0625\u08f9 \u0641\u064f\u0644\u0652\u0641\u064f\u0644\u0652\u0637\u08f9 \u0641\u065d\u0641\u0652 \u0625\u08f9 \u06af\u065d\u0637\u064f\u0651\u0645\u0652).<br>\u00b7 \u0625\u0650\u067e\u0652\u0644\u064e\u0627\u062a\u0652\u0641\u065d\u0645\u0652 : \u0625\u0650\u0646\u064e \u0647\u08f9\u08a0\u08f9\u064a\u0652 \u0625\u08f9 \u0625\u0650\u067e\u0652\u0644\u064e\u0627\u062a\u0652\u0641\u065d\u0645\u0652 \u0637\u064f\u0651\u0637\u0650\u0651 \u0643\u064e\u062f\u0650 \u0625\u0650\u0646\u064e \u06af\u065d\u0644\u064e\u0651 \u0625\u08f9 Windows, macOS, Linux\u060c Android\u060c \u0643\u064e\u0645\u0652 \u0625\u08f9 iPhone \u0625\u08f9 iPad.<br>\u00b7 \u0625\u0650\u0633\u0652\u062a\u064e\u062a\u064f\u062a\u0652 : \u0648\u0650\u0646\u0652\u062f\u0650\u0631\u0652\u06af\u064e\u0644\u0652 \u0646\u06af\u064e\u0644\u0652 \u0625\u0650\u0646\u064e \u0645\u064e\u0627\u0646\u0652\u062f\u0650\u0646\u064e\u0627\u0621\u064e "Exp\u00e9rimental" \u0625\u08f9 \u062f\u065d\u0648\u0652 Keyman\u060c \u0643\u065d\u0646\u065d \u0625\u0650\u0646\u064e \u0648\u065d\u0646\u0650 \u0625\u08f9 \u0647\u08f9\u0633\u0652\u0637\u0650\u062a\u0650\u0646\u08f9\u064a\u0652\u062f\u08f9 (\u0647\u08f9\u0633\u0652\u0637\u0650\u062a\u0650\u0646\u064e\u0644\u0652 \u0767\u064e\u0643\u0651\u0650\u062a\u0650\u064a\u0652\u0646\u0652\u06af\u064e\u0644\u0652 \u0643\u065d \u0625\u08f9 \u0645\u064e\u0627\u0631\u0652\u0633\u0652 \u0662\u0660\u0662\u0666).</p>' +
      '<p class="muted" style="margin-top:8px">Texte valid\u00e9 par Baba Ibrahim Barry (Ayouba Barry) \u00b7 Cr\u00e9ateur du Labo4 et du clavier CaramBolfubhe \u00b7 <a href="https://keyman.com/keyboards/carambolfulbhe" target="_blank" rel="noopener">keyman.com/keyboards/carambolfulbhe</a></p></div>' +
      '<div class="card"><h3>Activer le clavier</h3>' +
      '<p class="muted">Le clavier se charge une fois par session, depuis le service KeymanWeb (SIL). Une fois activ\u00e9, il fonctionne dans tous les champs de texte de l\'application : questions aux formateurs, devoirs, ajout de cours et de vocabulaire.</p>' +
      '<p><button class="btn gold" id="kmwActivate">\u2328\ufe0f Activer le clavier ajami</button></p>' +
      '<div id="kmwStatus">' + kmwStatusHtml() + "</div></div>" +
      '<div class="card"><h3>Essayer tout de suite</h3>' +
      '<p class="muted">Touchez le cadre puis \u00e9crivez : essayez ndiyam, mbeewa, ngaari\u2026</p>' +
      '<textarea id="kmwDemo" rows="4" placeholder="\u00c9crivez ici en ajami\u2026" style="direction:rtl"></textarea></div>' +
      '<div class="card"><h3>Installer le clavier sur votre appareil</h3>' +
      '<p>Pour \u00e9crire en ajami <strong>partout</strong> (WhatsApp, documents, hors ligne), installez le clavier CaramBolfubhe :</p>' +
      '<p><a class="btn small" href="https://keyman.com/keyboards/carambolfulbhe" target="_blank" rel="noopener">\u2b07\ufe0f T\u00e9l\u00e9charger CaramBolfubhe (Keyman)</a></p>' +
      '<p class="muted">Sur Android et iPhone, installez d\'abord l\'application Keyman, puis ajoutez le clavier CaramBolfubhe. Vous pouvez aussi l\'essayer en ligne : <a href="https://keymanweb.com/#ff-arab,Keyboard_carambolfulbhe" target="_blank" rel="noopener">keymanweb.com</a>.</p></div>'
    );
  };

  binders.clavier = function () {
    const btn = $("#kmwActivate");
    if (btn) btn.addEventListener("click", loadKmw);
  };

  routes.parametres = function () {
    const p = Store.profile();
    const role = Store.role();
    return (
      '<h1>⚙️ Paramètres</h1>' +
      /* VERSION 1.0 : première version officielle de la plateforme, construite brique par brique */
      '<div class="card"><h3>ℹ️ À propos</h3>' +
      '<p><strong>Version 1.0</strong> <span class="badge ok">première version officielle</span></p>' +
      '<p class="muted">كُنْپِتࣹ فُلْࢠࣹ — Apprendre le pular en écriture ajami harmonisée (norme de Bamako 1987). Le plus grand plateau d\'échange de tous les Fulɓe du monde.</p></div>' +
      '<div class="card">' +
      '<label for="setName">Votre nom d\'apprenant</label>' +
      '<input type="text" id="setName" value="' + esc(p.name) + '" placeholder="Ex : Mamadou B.">' +
      '<p style="margin-top:10px"><button class="btn" id="saveName">Enregistrer</button></p></div>' +
      '<div class="card"><h3>Mon rôle</h3>' +
      '<p>Vous êtes : <strong>' + ROLE_LABEL[role] + '</strong>' +
      (role !== "learner" ? ' <span class="badge ok">accès formateur</span>' : '') + '</p>' +
      (role === "learner"
        ? '<label for="roleCode">Code enseignant ou administrateur</label><input type="text" id="roleCode" placeholder="Ex : ABC123">' +
          '<p style="margin-top:10px"><button class="btn gold" id="useTeacherCode">👤 Devenir enseignant</button> ' +
          '<button class="btn" id="useAdminCode">🔐 Devenir administrateur</button></p>' +
          '<p class="muted">Les codes sont délivrés par l\'administrateur de l\'application.</p>'
        : '<p><button class="btn danger" id="leaveRole">Revenir en simple apprenant</button></p>') +
      '</div>' +
      '<div class="card"><h3>🌐 Langue d\'affichage / لغة العرض</h3>' +
      '<p>' +
      '<button class="btn small' + (Store.get("uiLang", "fr") === "fr" ? " gold" : "") + '" data-setlang="fr">Français</button> ' +
      '<button class="btn small' + (Store.get("uiLang", "fr") === "ar" ? " gold" : "") + '" data-setlang="ar">العربية</button> ' +
      '<button class="btn small' + (Store.get("uiLang", "fr") === "ff" ? " gold" : "") + '" data-setlang="ff">Pular ajami</button> ' +
      '<button class="btn small' + (Store.get("uiLang", "fr") === "fl" ? " gold" : "") + '" data-setlang="fl">Pular latin</button> ' +
      '<button class="btn small' + (Store.get("uiLang", "fr") === "en" ? " gold" : "") + '" data-setlang="en">English</button></p>' +
      '<p class="muted">Le menu, les titres et les boutons changent de langue. <strong>Pular ajami</strong> affiche l\'interface en écriture arabe harmonisée (گَلّࣹ, سُودُ جَنْنگِرْطࣹ…), <strong>Pular latin</strong> en lettres latines (Galle, Suudu janngirde…). Les leçons, textes et hadiths restent en arabe et en pular ajami (c\'est le cœur de l\'application). <strong>English</strong> : interface en anglais pour les Fulɓe des pays anglophones (Nigeria, Ghana, Cameroun, Sierra Leone…).</p></div>' +
      syncCardHtml() +
      '<div class="card"><h3>Réinitialiser</h3>' +
      '<p class="muted">Efface progression, questions et devoirs stockés sur cet appareil.</p>' +
      '<p><button class="btn danger" id="resetAll">Tout réinitialiser</button></p></div>' +
      '<div class="card"><h3>À propos</h3>' +
      "<p>Application PWA d'apprentissage du pular en écriture ajami harmonisée (JCMWA/MICCAO, Ngaoundéré 1998 — 33 lettres).</p>" +
      "<p class='muted'>Fonctionne hors ligne après la première visite. Installez-la depuis votre navigateur (menu → « Installer » / « Ajouter à l'écran d'accueil ») sur Android, iOS, Windows, macOS ou Linux.</p></div>"
    );
  };

  /* ---------- Salle de cours connectée ---------- */

  function syncStateText() {
    if (typeof Sync === "undefined") return "";
    const s = Sync.state();
    const parts = [];
    if (s.lastPull) parts.push("reçu le " + esc(s.lastPull));
    if (s.lastPush) parts.push("envoyé le " + esc(s.lastPush));
    if (s.lastError) parts.push('dernière erreur : ' + esc(s.lastError));
    /* AJOUT CODES PARTAGES : diagnostic du partage des codes enseignants */
    try {
      const nc = (Store.auth().codes || []).length;
      parts.push('codes enseignants sur cet appareil : ' + nc);
    } catch (e) {}
    return parts.length ? '<p class="muted">' + parts.join(" · ") + "</p>" : "";
  }

  const GAS_SERVEUR_CODE = `/**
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
`;;

  function syncCardHtml() {
    if (typeof Sync === "undefined") return "";
    const c = Sync.cfg();
    return '<div class="card"><h3>🏫 Salle de cours connectée</h3>' +
      '<p class="muted">Collez l\'adresse et la clé de classe données par l\'administrateur pour recevoir les contenus, questions, devoirs et codes enseignants de la classe.</p>' +
      '<label for="syncUrl">Adresse de la classe (URL)</label>' +
      '<input type="text" id="syncUrl" value="' + esc(c.url) + '" placeholder="https://script.google.com/…/exec">' +
      '<label for="syncKey">Clé de classe</label>' +
      '<input type="text" id="syncKey" value="' + esc(c.key) + '" placeholder="Ex : MA-CLASSE-2026">' +
      '<p style="margin-top:10px"><button class="btn" id="syncSave">💾 Enregistrer la connexion</button> ' +
      '<button class="btn gold" id="syncPull">⬇️ Recevoir les contenus de la classe</button></p>' +
      (Sync.ready() ? '' : '<p class="muted">Non connecté : les boutons ⬇️ resteront sans effet tant que l\'adresse et la clé ne sont pas enregistrées.</p>') +
      syncStateText() + '</div>';
  }

  function syncSilent(what) {
    if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(what).catch(() => {});
  }

  binders.parametres = function () {
    $$("[data-setlang]").forEach((b) =>
      b.addEventListener("click", () => {
        if (typeof I18N !== "undefined") {
          I18N.setLang(b.dataset.setlang);
          I18N.applyChrome();
        }
        nav();
      }));
    $("#saveName").addEventListener("click", () => {
      Store.set("profile", { name: $("#setName").value.trim(), joined: Store.profile().joined });
      nav();
    });
    const useTeacher = $("#useTeacherCode");
    if (useTeacher) {
      const submitCode = async () => {
        let res = applyAccessCode($("#roleCode").value);
        if (res === "bad" && typeof Sync !== "undefined" && Sync.ready()) {
          await Sync.pull(); /* AJOUT CODES PARTAGES : récupérer les codes de la classe puis réessayer */
          res = applyAccessCode($("#roleCode").value);
        }
        if (res === "empty") { alert("Entrez un code."); return; }
        if (res === "bad") { alert("Code inconnu sur cet appareil ou déjà utilisé. Si l\'administrateur vient de créer ce code, connectez l\'App à la Salle de cours (⚙️ Paramètres) puis appuyez sur « Recevoir », et réessayez."); return; }
        nav();
      };
      useTeacher.addEventListener("click", submitCode);
      $("#useAdminCode").addEventListener("click", submitCode);
    } else {
      $("#leaveRole").addEventListener("click", () => { Store.setRole("learner"); nav(); });
    }
    if ($("#syncSave")) $("#syncSave").addEventListener("click", () => {
      Sync.save($("#syncUrl").value, $("#syncKey").value);
      if (!Sync.ready()) { alert("Renseignez l'adresse ET la clé de classe."); return; }
      alert("Connexion enregistrée. Utilisez « Recevoir » pour récupérer les contenus de la classe.");
      nav();
    });
    if ($("#syncPull")) $("#syncPull").addEventListener("click", async () => {
      const btn = $("#syncPull");
      btn.disabled = true;
      btn.textContent = "⏳ Récupération…";
      const res = await Sync.pull();
      if (!res.ok) {
        alert("Récupération impossible : " + (res.error === "config"
          ? "enregistrez d'abord l'adresse et la clé de classe."
          : res.error) + "");
        nav();
        return;
      }
      const s = res.summary || {};
      const bits = [];
      if (s.content) bits.push("contenus de la classe");
      if (s.questions) bits.push(s.questions + " nouvelle(s) question(s)");
      if (s.submissions) bits.push(s.submissions + " nouveau(x) dépôt(s)");
      alert(bits.length ? "Reçu : " + bits.join(", ") + "."
        : "Vous êtes déjà à jour.");
      buildData();
      nav();
    });
    $("#resetAll").addEventListener("click", () => {
      if (confirm("Tout réinitialiser ? Cette action est définitive.")) {
        Store.reset();
        nav();
      }
    });
  };

  /* ---------- Administration ---------- */

  async function persistContent(c) {
    if (typeof Files !== "undefined" && Files.detach) await Files.detach(c);
    Store.saveContent(c);
    buildData();
    nav();
  }

  function removeContentItem(kind, key) {
    const c = Store.content();
    if (kind === "vocabulary") {
      if (c.vocabulary.some((w) => (w.id || w.latin) === key)) {
        c.vocabulary = c.vocabulary.filter((w) => (w.id || w.latin) !== key);
      } else {
        const w = D.vocabulary.find((x) => (x.id || x.latin) === key);
        if (w && !c.deletedVocab.includes(w.latin)) c.deletedVocab.push(w.latin);
      }
    } else if (kind === "sessions") {
      if (c.sessions.some((s) => s.id === key)) {
        c.sessions = c.sessions.filter((s) => s.id !== key);
        if (DATA.sessions.some((s) => s.id === key) && !c.deletedSessions.includes(key)) c.deletedSessions.push(key);
      } else if (!c.deletedSessions.includes(key)) {
        c.deletedSessions.push(key);
      }
    } else if (kind === "homeworks") {
      if (c.homeworks.some((h) => h.id === key)) {
        c.homeworks = c.homeworks.filter((h) => h.id !== key);
      } else if (!c.deletedHomeworks.includes(key)) {
        c.deletedHomeworks.push(key);
      }
    }
    persistContent(c);
  }

  /* Liste des pages personnalisables (Administration → ✏️ Noms des pages) :
     id = data-nav du menu, label = nom par défaut affiché. */
  const PAGES_LIST = [
    { id: "accueil", label: "🏠 Accueil" },
    { id: "guide", label: "📖 Guide d'utilisation" },
    { id: "lire", label: "📖 Lire — l'alphabet" },
    { id: "fiches", label: "📘 Fiches pédagogiques" },
    { id: "ecrire", label: "✍️ Écrire — atelier" },
    { id: "parler", label: "🗣️ Parler — prononciation" },
    { id: "reviser", label: "🎯 Réviser — quiz" },
    { id: "cours", label: "🏫 Salle de cours" },
    { id: "formateurs", label: "💬 Poser une question" },
    { id: "devoirs", label: "📤 Déposer un devoir" },
    { id: "documents", label: "📥 Documents (PDF)" },
    { id: "bibliotheque", label: "📚 Bibliothèque" },
    { id: "dictionnaire", label: "📖 Dictionnaire" },
    { id: "coran", label: "📕 Coran" },
    { id: "mediatheque", label: "🎬 Médiathèque" },
    { id: "forum", label: "🌍 Forum Fulɓe" },
    { id: "kumpite", label: "📰 Infos peuls (Kumpite)" },
    { id: "qrcode", label: "📱 Partager (QR)" },
    { id: "apropos", label: "ℹ️ À propos" },
    { id: "clavier", label: "⌨️ Clavier ajami" },
    { id: "admin", label: "🔐 Administration" },
    { id: "parametres", label: "⚙️ Paramètres" }
  ];

  routes.admin = function () {
    const c = Store.content();
    const a = Store.auth();
    /* Rappel automatique de sauvegarde (tous les 30 jours) */
    const lastExp = Store.get("lastExportAt", "");
    const days = lastExp ? Math.floor((Date.now() - new Date(lastExp.replace(" ", "T")).getTime()) / 86400000) : null;
    const saveBanner = !lastExp
      ? '<div class="notice">⏰ Rappel de sauvegarde : vous n\'avez encore jamais exporté vos contenus. Appuyez sur « Exporter les contenus (JSON) » ci-dessous, puis envoyez le fichier sur WhatsApp ou par e-mail pour le garder en sécurité.</div>'
      : (days !== null && days >= 30
        ? '<div class="notice">⏰ Rappel de sauvegarde : votre dernière sauvegarde date du ' + esc(lastExp) + ' (il y a ' + days + ' jours). Pensez à exporter à nouveau et à envoyer le fichier sur WhatsApp ou par e-mail.</div>'
        : '<div class="notice" style="background:#eefaf0">✅ Dernière sauvegarde : ' + esc(lastExp) + ' (il y a ' + (days === null ? "0" : days) + ' jour(s)). Tout est en ordre.</div>');
    if (Store.role() === "learner") {
      return '<h1>🔐 Administration</h1>' +
        '<div class="notice">🛡️ Accès réservé aux enseignants et administrateurs. Entrez votre code d\'accès.</div>' +
        '<div class="card"><label for="gateCode">Code enseignant ou administrateur</label>' +
        '<input type="text" id="gateCode" placeholder="Ex : ABC123">' +
        '<p style="margin-top:10px"><button class="btn gold" id="gateTeacher">👤 Entrer comme enseignant</button> ' +
        '<button class="btn" id="gateAdmin">🔐 Entrer comme administrateur</button></p>' +
        '<p class="muted">Pas de code ? Demandez-le à l\'administrateur de l\'application.</p></div>';
    }
    const isAdmin = Store.role() === "admin";
    const vocabList = D.vocabulary.map((w) =>
      '<div class="card list-item"><strong>' + aj(w.aj) + '</strong> — ' + esc(w.latin) +
      ' <span class="muted">(' + esc(w.fr) + ' · ' + esc(w.cat) + ')</span>' +
      (c.vocabulary.some((x) => x.replaces === w.latin) ? ' <span class="badge gold">✏️ modifié</span>' : '') +
      '<span style="float:right">' +
      '<button class="btn small gold" data-edit-vocab="' + esc(w.id || w.latin) + '">✏️</button> ' +
      '<button class="btn small danger" data-del-vocab="' + esc(w.id || w.latin) + '">🗑️</button></span></div>').join("") ||
      '<p class="muted">Aucun mot.</p>';
    const sessionList = D.sessions.map((s) => {
      const isCustom = c.sessions.some((x) => x.id === s.id);
      const isStatic = DATA.sessions.some((d) => d.id === s.id);
      return '<div class="card list-item"><strong>' + esc(s.title) + '</strong> <span class="badge">' + esc(s.level) + '</span>' +
        '<span class="meta"> ⏱ ' + esc(s.duration) +
        (isCustom ? (isStatic ? ' · <span class="badge gold">✏️ modifiée</span>' : ' · <span class="badge gold">ajoutée par vous</span>') : '') + '</span>' +
        '<span style="float:right">' +
        (isCustom && isStatic ? '<button class="btn small" data-restore-session="' + esc(s.id) + '">↺ Restaurer</button> ' : '') +
        '<button class="btn small gold" data-edit-session="' + esc(s.id) + '">✏️</button> ' +
        '<button class="btn small danger" data-del-session="' + esc(s.id) + '">🗑️</button></span></div>';
    }).join("");
    const homeworkList = D.homeworks.map((h) => {
      const pub = h.correction && h.correction.published;
      return '<div class="card list-item"><strong>' + esc(h.title) + '</strong>' +
        (pub ? ' <span class="badge ok">correction publiée</span>' : ' <span class="badge warn">sans correction</span>') +
        '<span class="meta"> ' + esc(h.due) + '</span>' +
        '<div style="margin-top:6px"><button class="btn small gold" data-corr="' + esc(h.id) + '">📝 Corriger / publier la correction</button> ' +
        '<button class="btn small danger" data-del-hw="' + esc(h.id) + '">🗑️ Supprimer</button></div></div>';
    }).join("");
    const sessionOptions = D.sessions.map((s) =>
      '<option value="' + esc(s.id) + '">' + esc(s.title) + '</option>').join("");
    const quizOptions = Object.keys(QUIZ_BANKS).map((id) =>
      '<option value="' + id + '">' + esc(QUIZ_BANKS[id].title) + '</option>').join("");
    const levels = ["Débutant", "Intermédiaire", "Avancé"].map((lv) =>
      '<option value="' + lv + '">' + lv + '</option>').join("");
    const cats = ["Salutations", "Famille", "Nature", "Actions", "Base", "Vie quotidienne", "Autre"].map((cat) =>
      '<option value="' + cat + '">' + cat + '</option>').join("");
    /* LISTE DES ENSEIGNANTS : chaque code utilisé porte le nom (by) et la date (used)
       renseignés lors de l'activation — ces informations circulent via la Salle de cours,
       donc la liste est complète sur tous les appareils connectés, sans ouvrir le script. */
    const teachers = (a.codes || []).filter((e) => e.used)
      .slice().sort((x, y) => String(x.used).localeCompare(String(y.used)));
    const teachersText = teachers.length
      ? teachers.map((e, i) => (i + 1) + ". " + (e.by || "nom non renseigné") + " — code " + e.code + " — activé le " + e.used).join("\n")
      : "Aucun enseignant pour le moment.";
    const teachersHtml = teachers.length
      ? teachers.map((e) =>
          '<div class="card list-item"><strong>' + esc(e.by || "nom non renseigné") + '</strong>' +
          '<span class="muted"> · code ' + esc(e.code) + ' · activé le ' + esc(e.used) + '</span></div>').join("")
      : '<p class="muted">Aucun enseignant activé pour le moment. Générez un code ci-dessous et donnez-le à un enseignant : dès qu\'il l\'utilise, son nom apparaîtra ici.</p>';
    return (
      '<h1>🔐 Administration</h1>' +
      '<p class="lead">Ajoutez et gérez les contenus de l\'application : vocabulaire, séances de la salle de cours, devoirs et corrections. <span class="muted">Les contenus sont enregistrés sur cet appareil ; exportez-les pour les sauvegarder ou les partager.</span></p>' +
      (isAdmin
        ? '<h2>👥 Gestion des enseignants et administrateurs</h2>' +
          '<div class="card"><h3>👨\u200d🏫 Liste des enseignants (' + teachers.length + ')</h3>' +
          '<p class="muted">Enseignants activés sur la plateforme (nom donné lors de l\'utilisation du code). Cette liste est synchronisée avec la Salle de cours.</p>' +
          teachersHtml +
          '<p style="margin-top:10px"><button class="btn small" id="copyTeachers">📋 Copier la liste</button></p></div>' +
          (a.adminCode === Store.DEFAULT_ADMIN_CODE
            ? '<div class="notice">⚠️ Le code administrateur est encore celui par défaut. Changez-le ci-dessous, puis ne le partagez qu\'avec les personnes de confiance.</div>'
            : '') +
          '<div class="card"><h3>Code administrateur</h3>' +
          '<label for="newAdminCode">Nouveau code administrateur (à garder secret)</label>' +
          '<input type="text" id="newAdminCode" placeholder="8 caractères minimum conseillés">' +
          '<p style="margin-top:10px"><button class="btn" id="saveAdminCode">Enregistrer le code</button></p></div>' +
          '<div class="card"><h3>Codes enseignants</h3>' +
          '<p class="muted">Générez un code et donnez-le à un enseignant : il l\'entre dans Paramètres (ou ici) pour être accepté comme formateur. Chaque code ne sert qu\'une fois. Les codes sont partagés automatiquement avec tous les appareils connectés à la Salle de cours.</p>' +
          '<p><button class="btn gold" id="genTeacherCode">➕ Générer un code enseignant</button></p>' +
          (a.codes.length
            ? a.codes.slice().reverse().map((e) =>
                '<div class="card list-item"><strong>' + esc(e.code) + '</strong>' +
                (e.used ? ' <span class="badge ok">utilisé le ' + esc(e.used) + (e.by ? ' — ' + esc(e.by) : '') + '</span>' : ' <span class="badge gold">disponible</span>') +
                '<button class="btn small danger" data-del-code="' + esc(e.code) + '" style="float:right">🗑️</button></div>').join("")
            : '<p class="muted">Aucun code enseignant généré.</p>') +
          '</div>'
        : '') +

      (isAdmin
        ? '<h2>✏️ Noms des pages</h2>' +
          '<div class="card"><h3>✏️ Modifier les noms des pages (menu)</h3>' +
          '<p class="muted">Changez le nom affiché de chaque page du menu et de la barre du bas. Laissez vide pour garder le nom actuel. « Nom latin » s\'affiche en français, pular latin et anglais · « Nom ajami » s\'affiche en pular ajami et arabe. Les noms sont enregistrés sur cet appareil et partagés avec la Salle de cours connectée.</p>' +
          PAGES_LIST.map((pg) => {
            const cu = (c.pageNames || {})[pg.id] || {};
            return '<div style="margin:10px 0;padding-bottom:8px;border-bottom:1px solid #eee"><strong>' + esc(pg.label) + '</strong>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">' +
              '<input type="text" id="pn-latin-' + pg.id + '" placeholder="Nom latin" value="' + esc(cu.latin || "") + '" style="flex:1;min-width:140px">' +
              '<input type="text" id="pn-ajami-' + pg.id + '" lang="ar" dir="rtl" placeholder="الاسم بالأجَم" value="' + esc(cu.ajami || "") + '" style="flex:1;min-width:140px;text-align:right">' +
              '</div></div>';
          }).join("") +
          '<p style="margin-top:10px"><button class="btn gold" id="savePageNames">💾 Enregistrer les noms</button> ' +
          '<button class="btn small ghost" id="resetPageNames">↺ Restaurer les noms d\'origine</button></p></div>'
        : '') +

      '<h2>➕ Vocabulaire (' + D.vocabulary.length + ')</h2>' +
      '<div class="card"><label for="vAj">Mot en ajami (écrit de droite à gauche)</label>' +
      '<input type="text" id="vAj" lang="ar" dir="rtl" placeholder="جَمْ" style="text-align:right;font-size:1.4rem">' +
      '<label for="vLatin">Transcription latine</label><input type="text" id="vLatin" placeholder="jam">' +
      '<label for="vFr">Traduction française</label><input type="text" id="vFr" placeholder="la paix / ça va">' +
      '<label for="vCat">Catégorie</label><select id="vCat">' + cats + '</select>' +
      '<label for="vImg">Image du mot (facultatif — photo ou dessin)</label>' + /* AJOUT IMAGES VOCABULAIRE */
      '<input type="file" id="vImg" accept="image/*">' +
      '<img id="vImgPrev" class="vocab-img" hidden alt="aperçu de l\'image">' +
      '<p style="margin-top:10px"><button class="btn" id="addVocab">' + (editVocabId ? '💾 Enregistrer les modifications' : 'Ajouter au vocabulaire') + '</button>' +
      ' <button class="btn small ghost" id="cancelEditVocab"' + (editVocabId ? '' : ' hidden') + '>✖️ Annuler</button></p></div>' +
      vocabList +

      '<h2>🎙️ Prononciations audio — votre voix (' + Object.keys(c.audio || {}).length + ')</h2>' +
      '<div class="card"><label for="aTarget">Mot, lettre ou syllabe à prononcer</label><select id="aTarget">' +
      D.vocabulary.map((w) => '<option value="V:' + esc(w.id || w.latin) + '">mot : ' + esc(w.aj || "") + (w.aj ? " \u2014 " : "") + esc(w.latin) + ' \u2014 ' + esc(w.fr) + '</option>').join("") +
      D.alphabet.map((L) => '<option value="L:' + esc(L.latin) + '">lettre : ' + esc(L.aj || "") + (L.aj ? " \u2014 " : "") + esc(L.latin) + ' (' + esc(L.name) + ')</option>').join("") +
      (D.vowels.list || []).filter((v) => !v.variant).map((v) => '<option value="W:' + v.sound[0] + '">voyelle : ' + esc(v.init || "") + (v.init ? " \u2014 " : "") + esc(v.sound) + ' (' + esc(v.name) + ')</option>').join("") +
      sylFormsList().map((sy) => '<option value="S:' + esc(sy.lat) + '">syllabe : ' + esc(sy.lat) + ' \u2014 ' + esc(sy.aj) + '</option>').join("") +
      '</select>' +
      '<p style="margin-top:10px"><button class="btn" id="recordAudioBtn">🎙️ Enregistrer ma voix</button> ' +
      '<button class="btn gold" id="saveAudio" disabled>\ud83d\udcbe Sauvegarder la prononciation</button>' +
      ' <button class="btn" id="sendAudioClass">\ud83d\udce4 Envoyer vers la classe</button></p>' +
      '<audio id="audioPreview" controls hidden style="width:100%;margin-top:10px"></audio>' +
      '<p class="muted">Votre voix remplace la voix automatique dans « Lire » et « Parler ». Enregistrez un mot, une phrase ou une leçon complète (jusqu’à 100 Mo). R\u00e9enregistrez pour corriger.</p>' +
      '<p class="muted">\u26a0\ufe0f Vos enregistrements sont gard\u00e9s sur cet appareil uniquement : pour les partager avec les apprenants, utilisez \u2b06\ufe0f Envoyer / \u2b07\ufe0f Recevoir de la salle de cours connect\u00e9e.</p></div>' +
      (Object.keys(c.audio || {}).map((k) =>
        '<div class="card list-item"><strong>🔊 ' + audioLabelHtml(k) + '</strong>' +
        '<span class="meta"> enregistré le ' + esc((c.audio[k] || {}).date || "") + '</span>' +
        '<button class="btn small gold" data-play-audio="' + esc(k) + '" style="float:right">▶️</button>' +
        '<button class="btn small danger" data-del-audio="' + esc(k) + '" style="float:right">🗑️</button></div>').join("") ||
        '<p class="muted">Aucun audio enregistré. La voix de synthèse est utilisée en attendant.</p>') +

      '<h2>🏫 Séances de la salle de cours (' + D.sessions.length + ')</h2>' +
      '<div class="card"><label for="sTitle">Titre de la séance</label><input type="text" id="sTitle" placeholder="Lecture de phrases courtes">' +
      '<label for="sLevel">Niveau</label><select id="sLevel">' + levels + '</select>' +
      '<label for="sDuration">Durée</label><input type="text" id="sDuration" placeholder="45 min">' +
      '<label for="sObjectives">Objectifs (un par ligne)</label><textarea id="sObjectives" placeholder="Lire des phrases simples\nReconnaître les voyelles longues"></textarea>' +
      '<label for="sContent">Contenu de la leçon</label><textarea id="sContent" placeholder="Texte de la leçon…"></textarea>' +
      '<label for="sQuiz">Quiz associé</label><select id="sQuiz">' + quizOptions + '</select>' +
      '<p style="margin-top:10px"><button class="btn" id="addSession">' + (editSessionId ? '💾 Enregistrer les modifications' : 'Ajouter la séance') + '</button>' +
      ' <button class="btn small ghost" id="cancelEditSession"' + (editSessionId ? '' : ' hidden') + '>✖️ Annuler</button></p></div>' +
      sessionList +

      '<h2>📄 Cours en fichier (PDF / Word) (' + (c.courses || []).length + ') · total : ' +
      mo((c.courses || []).reduce((s, f) => s + (f.size || 0), 0)) + '</h2>' +
      '<div class="card"><label for="cTitle">Titre du cours</label><input type="text" id="cTitle" placeholder="Leçon 9 — Les consonnes spécifiques">' +
      '<label for="cFile">Fichier (PDF, Word, image, TXT ou HTML — 100 Mo max ; les images sont compressées automatiquement)</label>' +
      '<input type="file" id="cFile" accept=".pdf,.doc,.docx,.txt,.html,.jpg,.jpeg,.png,.webp">' +
      '<p style="margin-top:10px"><button class="btn" id="addCourseFile">📎 Ajouter le fichier comme cours</button></p>' +
      '<p class="muted">Le fichier est enregistré dans l\'application sur cet appareil (grande capacité) et partagé à la classe connectée. Les images sont compressées automatiquement ; PDF et Word sont gardés tels quels.</p></div>' +
      ((c.courses || []).map((f) =>
        '<div class="card list-item"><strong>' + esc(f.title) + '</strong>' +
        '<span class="meta"> 📎 ' + esc(f.fileName) + ' · ' + Math.max(1, Math.round(f.size / 1024)) + ' Ko · ' + esc(f.date) + '</span>' +
        '<span style="float:right"><button class="btn small gold" data-edit-course="' + esc(f.id) + '">✏️ Renommer</button> ' +
        '<button class="btn small danger" data-del-course="' + esc(f.id) + '">🗑️</button></span></div>').join("") ||
        '<p class="muted">Aucun cours en fichier.</p>') +

      '<h2>📤 Devoirs (' + D.homeworks.length + ')</h2>' +
      '<div class="card"><label for="hTitle">Titre du devoir</label><input type="text" id="hTitle" placeholder="Dictée de 10 mots">' +
      '<label for="hSession">Séance associée</label><select id="hSession">' + sessionOptions + '</select>' +
      '<label for="hDue">Échéance</label><input type="text" id="hDue" placeholder="Pour la séance 9">' +
      '<label for="hInstructions">Consignes</label><textarea id="hInstructions" placeholder="Ce que les apprenants doivent faire…"></textarea>' +
      '<label for="hCorrection">Correction (facultative — publiez-la plus tard via le bouton « Corriger »)</label>' +
      '<textarea id="hCorrection" placeholder="Réponse attendue, points de vigilance…"></textarea>' +
      '<p style="margin-top:10px"><button class="btn" id="addHomework">Ajouter le devoir</button></p></div>' +
      homeworkList +

      '<h2>☁️ Salle de cours connectée</h2>' +
      '<div class="card"><p class="muted">Envoyez vos contenus (vocabulaire, séances, cours en fichier, devoirs, corrections, audios) vers le serveur de la classe. Les apprenants les reçoivent avec « Recevoir » dans ⚙️ Paramètres. Leurs questions et leurs dépôts de devoirs arrivent automatiquement sur le serveur ; récupérez-les ici.</p>' +
      '<p style="margin-top:8px"><button class="btn gold" id="syncPush">⬆️ Envoyer mes contenus vers la classe</button> ' +
      '<button class="btn" id="syncPullAdmin">⬇️ Recevoir</button></p>' +
      syncStateText() + '</div>' +
      '<h2>\ud83d\udda5\ufe0f Script du serveur de classe (Google Apps Script)</h2>' +
      '<div class="card"><p class="muted">Ce petit programme fait circuler les \u00e9changes entre tous les appareils (cours, devoirs, questions et <strong>Forum Ful\u0253e</strong>). Copiez-le ci-dessous, puis sur <strong>script.google.com</strong> collez-le \u00e0 la place de l\'ancien : Enregistrer \ud83d\udcbe, puis D\u00e9ployer \u2192 G\u00e9rer les d\u00e9ploiements \u2192 \u270f\ufe0f Modifier \u2192 Version : \u00ab Nouvelle version \u00bb \u2192 D\u00e9ployer.</p>' +
      '<textarea id="gasCode" rows="8" readonly style="font-family:monospace;direction:ltr;text-align:left">' + esc(GAS_SERVEUR_CODE) + '</textarea>' +
      '<p style="margin-top:8px"><button class="btn gold" id="copyGas">\ud83d\udccb Copier le script</button></p></div>' +
      '<h2>💾 Sauvegarde des contenus</h2>' +
      '<div class="card">' + saveBanner +
      '<p class="muted">Exportez vos contenus personnalisés en JSON (sauvegarde ou transfert vers un autre appareil), ou importez un fichier exporté.</p>' +
      '<p style="margin-top:8px"><button class="btn small" id="exportContent">⬇️ Exporter les contenus (JSON)</button> ' +
      '<button class="btn small ghost" id="clearContentBtn">🧹 Effacer les contenus ajoutés</button></p>' +
      '<label for="importArea">Import : collez ici le contenu JSON exporté</label>' +
      '<textarea id="importArea" placeholder="{ \"vocabulary\": … }"></textarea>' +
      '<p style="margin-top:8px"><button class="btn small gold" id="importContent">⬆️ Importer</button></p></div>'
    );
  };

  binders.admin = function () {
    const gate = $("#gateCode");
    if (gate) {
      const submit = async () => {
        let res = applyAccessCode(gate.value);
        if (res === "bad" && typeof Sync !== "undefined" && Sync.ready()) {
          await Sync.pull(); /* AJOUT CODES PARTAGES : récupérer les codes de la classe puis réessayer */
          res = applyAccessCode(gate.value);
        }
        if (res === "empty") { alert("Entrez votre code."); return; }
        if (res === "bad") { alert("Code inconnu sur cet appareil ou déjà utilisé. Si l\'administrateur vient de créer ce code, connectez l\'App à la Salle de cours (⚙️ Paramètres) puis appuyez sur « Recevoir », et réessayez."); return; }
        nav();
      };
      $("#gateTeacher").addEventListener("click", submit);
      $("#gateAdmin").addEventListener("click", submit);
      return;
    }
    const mgmt = $("#saveAdminCode");
    if (mgmt) {
      mgmt.addEventListener("click", () => {
        const v = $("#newAdminCode").value.trim().toUpperCase();
        if (v.length < 4) { alert("Choisissez un code d'au moins 4 caractères."); return; }
        const a = Store.auth();
        a.adminCode = v;
        Store.saveAuth(a);
        alert("Code administrateur mis à jour. Gardez-le secret.");
        nav();
      });
      $("#genTeacherCode").addEventListener("click", () => {
        const a = Store.auth();
        const code = genCode();
        a.codes.push({ code, created: today() });
        Store.saveAuth(a);
        /* AJOUT CODES PARTAGES : envoyer le nouveau code vers la Salle de cours */
        if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["auth"]);
        prompt("Nouveau code enseignant — copiez-le et donnez-le à l'enseignant :", code);
        nav();
      });
      /* LISTE DES ENSEIGNANTS : copier la liste (noms, codes, dates) dans le presse-papiers */
      if ($("#copyTeachers")) $("#copyTeachers").addEventListener("click", () => {
        const teachers = (Store.auth().codes || []).filter((e) => e.used)
          .slice().sort((x, y) => String(x.used).localeCompare(String(y.used)));
        const txt = "Enseignants de la plateforme (" + teachers.length + ") :\n\n" +
          (teachers.length
            ? teachers.map((e, i) => (i + 1) + ". " + (e.by || "nom non renseigné") + " — code " + e.code + " — activé le " + e.used).join("\n")
            : "Aucun enseignant pour le moment.");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => alert("Liste copiée ! Vous pouvez la coller dans un message."), () => prompt("Copiez la liste :", txt));
        } else prompt("Copiez la liste :", txt);
      });
      /* ✏️ NOMS DES PAGES : enregistrer / restaurer les noms personnalisés du menu */
      if ($("#savePageNames")) {
        $("#savePageNames").addEventListener("click", () => {
          const c2 = Store.content();
          c2.pageNames = c2.pageNames || {};
          $$("input[id^='pn-latin-']").forEach((inp) => {
            const id = inp.id.replace("pn-latin-", "");
            const ajInp = $("#pn-ajami-" + id);
            const lat = (inp.value || "").trim();
            const ajv = ajInp ? (ajInp.value || "").trim() : "";
            if (!lat && !ajv) delete c2.pageNames[id];
            else c2.pageNames[id] = { latin: lat, ajami: ajv };
          });
          Store.saveContent(c2);
          if (typeof I18N !== "undefined" && I18N.applyChrome) I18N.applyChrome();
          if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["content"]);
          alert("Noms des pages enregistrés ! Le menu est mis à jour immédiatement. Connectez l'App à la Salle de cours pour les partager sur les autres appareils.");
          nav();
        });
        $("#resetPageNames").addEventListener("click", () => {
          if (!confirm("Restaurer les noms d'origine de toutes les pages ?")) return;
          const c2 = Store.content();
          c2.pageNames = {};
          Store.saveContent(c2);
          if (typeof I18N !== "undefined" && I18N.applyChrome) I18N.applyChrome();
          if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["content"]);
          nav();
        });
      }
      $$('[data-del-code]').forEach((b) =>
        b.addEventListener("click", () => {
          if (!confirm("Révoquer ce code enseignant ?")) return;
          const a = Store.auth();
          a.codes = a.codes.filter((x) => x.code !== b.dataset.delCode);
          a.deletedCodes = (a.deletedCodes || []).concat([b.dataset.delCode]);
          Store.saveAuth(a);
          /* AJOUT CODES PARTAGES : propager la suppression vers la Salle de cours */
          if (typeof Sync !== "undefined" && Sync.ready()) Sync.push(["auth"]);
          nav();
        }));
    }
    if ($("#syncPush")) $("#syncPush").addEventListener("click", async () => {
        const btn = $("#syncPush");
        btn.disabled = true;
        btn.textContent = "⏳ Envoi…";
        const res = await Sync.push(["content", "questions", "submissions", "forum", "auth"]); /* AJOUT CODES PARTAGES : Envoyer inclut aussi les codes enseignants */
        if (!res.ok) {
          alert("Envoi impossible : " + (res.error === "config"
            ? "enregistrez d'abord l'adresse et la clé de classe dans ⚙️ Paramètres."
            : res.error));
          nav();
          return;
        }
        alert("Contenus envoyés vers la classe. Les apprenants les reçoivent avec « Recevoir ».");
        nav();
      });
      if ($("#syncPullAdmin")) $("#syncPullAdmin").addEventListener("click", async () => {
        const btn = $("#syncPullAdmin");
        btn.disabled = true;
        btn.textContent = "⏳…";
        const res = await Sync.pull();
        if (!res.ok) { alert("Récupération impossible : " + res.error); nav(); return; }
        const s = res.summary || {};
        alert("Reçu : " + (s.questions || 0) + " question(s), " + (s.submissions || 0) + " dépôt(s).");
        buildData();
        nav();
      });
      const gasCopy = $("#copyGas");
      if (gasCopy) gasCopy.addEventListener("click", async () => {
        const ta = $("#gasCode");
        try {
          await navigator.clipboard.writeText(ta.value);
          alert("Script copi\u00e9 \u2705 Collez-le sur script.google.com \u00e0 la place de l'ancien, puis D\u00e9ployer \u2192 G\u00e9rer les d\u00e9ploiements \u2192 \u270f\ufe0f Modifier \u2192 \u00ab Nouvelle version \u00bb \u2192 D\u00e9ployer.");
        } catch (e) {
          ta.focus(); ta.select();
          try { document.execCommand("copy"); alert("Script copi\u00e9 \u2705"); }
          catch (e2) { alert("Copie impossible : touchez longtemps le texte, puis \u00ab Tout s\u00e9lectionner \u00bb et \u00ab Copier \u00bb."); }
        }
      });
    $("#addVocab").addEventListener("click", async () => {
      const w = { aj: $("#vAj").value.trim(), latin: $("#vLatin").value.trim(),
                  fr: $("#vFr").value.trim(), cat: $("#vCat").value };
      if (!w.aj || !w.latin || !w.fr) { alert("Renseignez au moins l\'ajami, la transcription et la traduction."); return; }
      const c = Store.content();
      const wid = editVocabId || uid(); /* AJOUT IMAGES VOCABULAIRE */
      if (editVocabId) {
        const idx = c.vocabulary.findIndex((x) => (x.id || x.latin) === editVocabId);
        if (idx !== -1) c.vocabulary[idx] = Object.assign({}, c.vocabulary[idx], w);
        else c.vocabulary.push(Object.assign({ id: uid(), replaces: editVocabId }, w));
        editVocabId = null;
      } else {
        c.vocabulary.push(Object.assign({ id: wid }, w)); /* AJOUT IMAGES VOCABULAIRE : même identifiant que l'image */
      }
      /* AJOUT IMAGES VOCABULAIRE : si une image est choisie, la réduire puis la ranger */
      const fImg = $("#vImg");
      if (fImg && fImg.files && fImg.files[0]) {
        try {
          const raw = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(fImg.files[0]); });
          const small = await shrinkImage(raw, 640);
          const key = "IMG:" + wid;
          c.images = c.images || {};
          c.images[key] = { date: today(), data: small };
          const entry = c.vocabulary.find((x) => (x.id || x.latin) === wid);
          if (entry) entry.img = key;
        } catch (e) { alert("Image non enregistrée (format non reconnu ?). Le mot est ajouté sans image."); }
      }
      persistContent(c);
    });
    const cancelVocab = $("#cancelEditVocab");
    if (cancelVocab) cancelVocab.addEventListener("click", () => {
      editVocabId = null;
      nav();
    });
    $$('[data-edit-vocab]').forEach((b) =>
      b.addEventListener("click", () => {
        const w = D.vocabulary.find((x) => (x.id || x.latin) === b.dataset.editVocab);
        if (!w) return;
        editSessionId = null;
        editVocabId = w.id || w.latin;
        $("#vAj").value = w.aj; $("#vLatin").value = w.latin;
        $("#vFr").value = w.fr; $("#vCat").value = w.cat || "Autre";
        /* AJOUT IMAGES VOCABULAIRE : aperçu de l'image existante */
        const prev = $("#vImgPrev");
        if (prev) {
          const meta = (Store.content().images || {})[w.img];
          if (w.img && /^(data:|https?:|\/|img\/)/.test(w.img)) { prev.src = w.img; prev.hidden = false; }
          else if (w.img && meta && meta.data) { prev.src = meta.data; prev.hidden = false; }
          else if (w.img && typeof Files !== "undefined" && Files.get) {
            prev.hidden = true;
            Files.get("img:" + w.img).then((d) => { if (d) { prev.src = d; prev.hidden = false; } });
          } else { prev.hidden = true; }
        }
        const btn = $("#addVocab");
        if (btn) btn.textContent = "💾 Enregistrer les modifications";
        const cancel = $("#cancelEditVocab");
        if (cancel) cancel.hidden = false;
        if ($("#vAj").scrollIntoView) $("#vAj").scrollIntoView();
      }));
    $("#addSession").addEventListener("click", () => {
      const title = $("#sTitle").value.trim();
      const contentText = $("#sContent").value.trim();
      if (!title || !contentText) { alert("Renseignez au moins le titre et le contenu de la leçon."); return; }
      const fields = {
        title,
        level: $("#sLevel").value,
        duration: $("#sDuration").value.trim() || "45 min",
        objectives: $("#sObjectives").value.split("\n").map((x) => x.trim()).filter(Boolean),
        content: contentText,
        quiz: QUIZ_BANKS[$("#sQuiz").value] ? $("#sQuiz").value : "vocabulaire"
      };
      const c = Store.content();
      if (editSessionId) {
        const idx = c.sessions.findIndex((x) => x.id === editSessionId);
        if (idx !== -1) c.sessions[idx] = Object.assign({}, c.sessions[idx], fields);
        else c.sessions.push(Object.assign({ id: editSessionId }, fields));
        editSessionId = null;
      } else {
        c.sessions.push(Object.assign({ id: uid() }, fields));
      }
      persistContent(c);
    });
    const cancelSession = $("#cancelEditSession");
    if (cancelSession) cancelSession.addEventListener("click", () => {
      editSessionId = null;
      nav();
    });
    $$('[data-edit-session]').forEach((b) =>
      b.addEventListener("click", () => {
        const s = D.sessions.find((x) => x.id === b.dataset.editSession);
        if (!s) return;
        editVocabId = null;
        editSessionId = s.id;
        $("#sTitle").value = s.title;
        $("#sLevel").value = s.level || "Débutant";
        $("#sDuration").value = s.duration || "45 min";
        $("#sObjectives").value = (s.objectives || []).join("\n");
        $("#sContent").value = s.content || "";
        $("#sQuiz").value = QUIZ_BANKS[s.quiz] ? s.quiz : "vocabulaire";
        const btn = $("#addSession");
        if (btn) btn.textContent = "💾 Enregistrer les modifications";
        const cancel = $("#cancelEditSession");
        if (cancel) cancel.hidden = false;
        if ($("#sTitle").scrollIntoView) $("#sTitle").scrollIntoView();
      }));
    $$('[data-restore-session]').forEach((b) =>
      b.addEventListener("click", () => {
        if (!confirm("Rétablir la séance d'origine (vos modifications seront perdues) ?")) return;
        const c = Store.content();
        c.sessions = c.sessions.filter((x) => x.id !== b.dataset.restoreSession);
        persistContent(c);
      }));
    $("#addHomework").addEventListener("click", () => {
      const title = $("#hTitle").value.trim();
      if (!title) { alert("Renseignez le titre du devoir."); return; }
      const h = {
        id: uid(), session: $("#hSession").value, title,
        due: $("#hDue").value.trim() || "Dès que possible",
        instructions: $("#hInstructions").value.trim() || "Voir les consignes en classe.",
        correction: { published: false, text: $("#hCorrection").value.trim() }
      };
      const c = Store.content();
      c.homeworks.push(h);
      persistContent(c);
    });
    $("#addCourseFile").addEventListener("click", async () => {
      const input = $("#cFile");
      const file = input.files && input.files[0];
      if (!file) { alert("Choisissez d'abord un fichier (PDF, Word ou image)."); return; }
      if (file.size > MAX_FILE) { alert("Fichier trop lourd (" + mo(file.size) + "). Limite : 100 Mo par fichier."); return; }
      const title = $("#cTitle").value.trim() || file.name.replace(/\.[^.]+$/, "");
      const src = await compressImage(file);
      if (src.size > MAX_FILE) { alert("Fichier trop lourd même après compression (" + mo(src.size) + "). Limite : 100 Mo par fichier."); return; }
      const reader = new FileReader();
      reader.onload = async () => {
        const c = Store.content();
        if (!c.courses) c.courses = [];
        c.courses.push({ id: uid(), title, fileName: src.name, type: src.type, size: src.size, date: today(), data: reader.result });
        await persistContent(c);
      };
      reader.readAsDataURL(src);
    });
    $$('[data-del-course]').forEach((b) =>
      b.addEventListener("click", () => {
        if (!confirm("Supprimer ce fichier de cours ?")) return;
        const c = Store.content();
        c.courses = (c.courses || []).filter((x) => x.id !== b.dataset.delCourse);
        if (typeof Files !== "undefined" && Files.del) Files.del(b.dataset.delCourse);
        persistContent(c);
      }));
    $$('[data-edit-course]').forEach((b) =>
      b.addEventListener("click", () => {
        const c = Store.content();
        const f = (c.courses || []).find((x) => x.id === b.dataset.editCourse);
        if (!f) return;
        const t = prompt("Nouveau titre du cours :", f.title);
        if (t === null) return;
        const nt = t.trim();
        if (!nt) return;
        f.title = nt;
        persistContent(c);
      }));
    let recChunks = [], recRec = null, recData = null, recUrl = null;
    const rbtn = $("#recordAudioBtn"), sbtn = $("#saveAudio"), prev = $("#audioPreview");
    rbtn.addEventListener("click", async () => {
      if (!navigator.mediaDevices || !window.MediaRecorder) { alert("L'enregistrement n'est pas disponible sur cet appareil."); return; }
      if (recRec && recRec.state === "recording") { recRec.stop(); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        recChunks = [];
        recRec = new MediaRecorder(stream);
        recRec.ondataavailable = (e) => recChunks.push(e.data);
        recRec.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(recChunks, { type: "audio/webm" });
          if (blob.size > 100 * 1024 * 1024) { alert("Enregistrement trop long (100 Mo max). Enregistrez plus court."); return; }
          const fr = new FileReader();
          fr.onload = () => {
            recData = fr.result;
            if (recUrl) URL.revokeObjectURL(recUrl);
            recUrl = URL.createObjectURL(blob);
            prev.src = recUrl;
            prev.hidden = false;
            sbtn.disabled = false;
            rbtn.textContent = "🎙️ Enregistrer à nouveau";
            rbtn.classList.remove("recording");
          };
          fr.readAsDataURL(blob);
        };
        recRec.start();
        rbtn.textContent = "⏹ Arrêter";
        rbtn.classList.add("recording");
      } catch { alert("Impossible d'accéder au micro. Vérifiez les autorisations."); }
    });
    sbtn.addEventListener("click", async () => {
      if (!recData) { alert("Enregistrez d'abord votre voix."); return; }
      const c = Store.content();
      if (!c.audio) c.audio = {};
      c.audio[$("#aTarget").value] = { data: recData, date: today() };
      await persistContent(c);
      alert("\u2705 Voix enregistr\u00e9e et publi\u00e9e (" + Math.round(recData.length * 0.75 / 1024) + " Ko).");
    });
    const sendBtn = $("#sendAudioClass");
    if (sendBtn) sendBtn.addEventListener("click", async () => {
      if (typeof Sync === "undefined" || !Sync.ready()) { alert("Connectez d\u2019abord la salle de cours (adresse et cl\u00e9) dans \u2699\ufe0f Param\u00e8tres."); return; }
      sendBtn.disabled = true;
      const r = await Sync.push(["content"]).catch((e) => ({ ok: false, error: String((e && e.message) || e) }));
      sendBtn.disabled = false;
      alert(r.ok ? "\u2705 Vos prononciations ont \u00e9t\u00e9 envoy\u00e9es vers la classe. Les apprenants les re\u00e7oivent avec \u2b07\ufe0f Recevoir." : "\u274c \u00c9chec de l\u2019envoi : " + (r.error || "?"));
    });
    $$('[data-play-audio]').forEach((b) =>
      b.addEventListener("click", () => playAudioKey(b.dataset.playAudio)));
    $$('[data-del-audio]').forEach((b) =>
      b.addEventListener("click", async () => {
        if (!confirm("Supprimer cet audio ?")) return;
        if (typeof Files !== "undefined" && Files.del) await Files.del("audio:" + b.dataset.delAudio);
        const c = Store.content();
        if (c.audio) { delete c.audio[b.dataset.delAudio]; await persistContent(c); }
      }));
    $$('[data-del-vocab]').forEach((b) =>
      b.addEventListener("click", () => { if (confirm("Supprimer ce mot ?")) removeContentItem("vocabulary", b.dataset.delVocab); }));
    $$('[data-del-session]').forEach((b) =>
      b.addEventListener("click", () => { if (confirm("Supprimer cette séance ?")) removeContentItem("sessions", b.dataset.delSession); }));
    $$('[data-del-hw]').forEach((b) =>
      b.addEventListener("click", () => { if (confirm("Supprimer ce devoir ?")) removeContentItem("homeworks", b.dataset.delHw); }));
    $$('[data-corr]').forEach((b) =>
      b.addEventListener("click", () => {
        const id = b.dataset.corr;
        const h = D.homeworks.find((x) => x.id === id);
        const current = h && h.correction ? h.correction.text : "";
        const text = prompt("Rédigez la correction (elle sera publiée pour les apprenants) :", current);
        if (text === null) return;
        const c = Store.content();
        c.corrections[id] = { published: true, text };
        persistContent(c);
      }));
    $("#exportContent").addEventListener("click", async () => {
      const full = (typeof Files !== "undefined" && Files.attach) ? await Files.attach(Store.content()) : Store.content();
      const blob = new Blob([JSON.stringify(full, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "contenu-pular-ajami.json";
      a.click();
      /* Rappel automatique : on note la date de cette sauvegarde */
      Store.set("lastExportAt", new Date().toISOString().slice(0, 16).replace("T", " "));
    });
    $("#importContent").addEventListener("click", () => {
      try {
        const data = JSON.parse($("#importArea").value);
        if (typeof data !== "object" || data === null) throw new Error();
        persistContent(Object.assign(Store.content(), data));
      } catch {
        alert("JSON invalide.");
      }
    });
    $("#clearContentBtn").addEventListener("click", () => {
      if (!confirm("Effacer tous les contenus ajoutés (vocabulaire, séances, devoirs, corrections, fichiers) ?")) return;
      if (typeof Files !== "undefined" && Files.clear) Files.clear();
      persistContent({
        vocabulary: [], sessions: [], homeworks: [], courses: [], corrections: {},
        deletedVocab: [], deletedSessions: [], deletedHomeworks: [], audio: {}
      });
    });
  };

  /* ---------- Routing ---------- */
  function route() {
    const hash = location.hash.replace(/^#\/?/, "");
    if (hash.startsWith("seance-")) {
      main.innerHTML = routes["seance"](hash.replace("seance-", ""));
      if (typeof I18N !== "undefined") I18N.apply(main);
      $$(".sidebar a, .tabbar a").forEach((a) => a.classList.toggle("active", a.dataset.nav === "cours"));
      if (binders["seance"]) binders["seance"]();
      window.scrollTo(0, 0);
      return;
    }
    nav();
  }

  window.addEventListener("hashchange", route);

  $("#menuBtn").addEventListener("click", () => {
    $("#sidebar").classList.toggle("open");
    $("#backdrop").hidden = !$("#sidebar").classList.contains("open");
  });
  $("#backdrop").addEventListener("click", closeSidebar);

  /* Installation PWA */
  let deferredPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    $("#installBtn").hidden = false;
  });
  $("#installBtn").addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    $("#installBtn").hidden = true;
  });

  if ("serviceWorker" in navigator) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }

  /* ---------- Compteur de visites (anonyme, public) ---------- */
  let visitCount = null;
  function renderVisits(n) { $$(".visit-count").forEach((el) => (el.textContent = n)); }
  async function bumpVisits() {
    let local = 0;
    try {
      local = (parseInt(localStorage.getItem("pular-ajami.visits"), 10) || 0) + 1;
      localStorage.setItem("pular-ajami.visits", String(local));
    } catch (e) {}
    renderVisits(local);
    if (typeof fetch !== "function") return;
    try {
      const r = await fetch("https://abacus.jasoncameron.dev/hit/doucki56.github.io/pular-ajami-visits", { mode: "cors", cache: "no-store" });
      if (r.ok) {
        const j = await r.json();
        if (j && typeof j.value === "number") { visitCount = j.value; renderVisits(j.value); }
      }
    } catch (e) {}
  }

  /* ---------- Slogan d'ouverture (pop-up 1 fois par jour, se ferme avec ✕ ou en touchant le fond) ---------- */
  const sloganModal = $("#sloganModal");
  if (sloganModal) {
    const closeSlogan = () => { sloganModal.hidden = true; };
    $("#sloganClose").addEventListener("click", closeSlogan);
    sloganModal.addEventListener("click", (e) => { if (e.target === sloganModal) closeSlogan(); });
    let lastDay = null;
    try { lastDay = localStorage.getItem("pular-ajami.slogan.lastDay"); } catch (e) {}
    const d = new Date();
    const today = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    if (lastDay !== today) {
      sloganModal.hidden = false;
      try { localStorage.setItem("pular-ajami.slogan.lastDay", today); } catch (e) {}
    }
  }

  migrateCourseFiles();
  if (typeof I18N !== "undefined") I18N.applyChrome();
  route();
  bumpVisits();
  /* AJOUT CODES PARTAGES : récupération silencieuse au démarrage — les codes
     enseignants créés par l'administrateur arrivent automatiquement sur les
     appareils connectés à la Salle, sans appuyer sur « Recevoir ». */
  if (typeof Sync !== "undefined" && Sync.ready()) Sync.pull();
})();
