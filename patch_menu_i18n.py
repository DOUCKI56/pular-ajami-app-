# -*- coding: utf-8 -*-
# Menu latéral : libellés traduisibles (français par défaut), ajami déplacé dans i18n.js

SAG = "\u0633\u064e\u06af\u0651\u0650\u062a\u065d\u0631\u0652\u062f\u08f9"          # سَگِّتٝرْدࣹ (verbatim direction)
QUR = "\u0627\u064e\u0644\u0652\u0642\u064f\u0631\u0652\u0621\u064e\u0622\u0646\u064f"  # اَلْقُرْءَانُ (forme actuelle du menu)
KUM = "\u0643\u064f\u0646\u0652\u067e\u0650\u062a\u08f9 \u0641\u064f\u0644\u0652\u08a0\u08f9"  # كُنْپِتࣹ فُلْࢠࣹ

def patch(path, pairs):
    s = open(path, encoding="utf-8").read()
    for old, new in pairs:
        assert s.count(old) == 1, path + " ancre non unique/introuvable : " + old[:60]
        s = s.replace(old, new)
    open(path, "w", encoding="utf-8").write(s)
    print(path, "OK")

# --- index.html : les 3 entrées du menu redeviennent des textes français par défaut ---
patch("index.html", [
    ('<span class="ajami" lang="ar">' + SAG + "</span>", "<span>Dictionnaire</span>"),
    ('<span>Coran</span> <span class="ajami" lang="ar">' + QUR + "</span>", "<span>Coran</span>"),
    ('<span class="ajami" lang="ar">' + KUM + "</span>", "<span>Kumpite Ful\u0253e</span>"),
])

# --- js/i18n.js : traductions des 3 libellés selon la langue ---
patch("js/i18n.js", [
    # arabe : après "Paramètres"
    ('      "Param\u00e8tres": "\u0627\u0644\u0625\u0639\u062f\u0627\u062f\u0627\u062a",',
     '      "Param\u00e8tres": "\u0627\u0644\u0625\u0639\u062f\u0627\u062f\u0627\u062a",\n'
     '      "Dictionnaire": "\u0627\u0644\u0642\u0627\u0645\u0648\u0633",\n'
     '      "Coran": "\u0627\u0644\u0642\u0631\u0622\u0646 \u0627\u0644\u0643\u0631\u064a\u0645",'),
    # pular ajami (ff) : les 3 formes verbatim de la direction
    ('    ff: {\n      "Accueil": "\u062c\u064e\u08a0\u0651\u065d\u0631\u0652\u06af\u065d",',
     '    ff: {\n'
     '      "Dictionnaire": "' + SAG + '",\n'
     '      "Coran": "' + QUR + '",\n'
     '      "Kumpite Ful\u0253e": "' + KUM + '",\n'
     '      "Accueil": "\u062c\u064e\u08a0\u0651\u065d\u0631\u0652\u06af\u065d",'),
    # pular latin (fl) : Saggitorde (mot validé) ; Coran et Kumpite restent tels quels
    ('    fl: {\n      "Accueil": "Ja\u0253\u0253orgo",',
     '    fl: {\n      "Dictionnaire": "Saggitorde",\n      "Accueil": "Ja\u0253\u0253orgo",'),
    # anglais
    ('      "Guide d\'utilisation": "User guide"\n    },',
     '      "Guide d\'utilisation": "User guide",\n'
     '      "Dictionnaire": "Dictionary",\n'
     '      "Coran": "Quran"\n    },'),
])

# --- sw.js : v175 -> v176 ---
s = open("sw.js", encoding="utf-8").read()
old = 'const CACHE = "pular-ajami-v175";'
assert s.count(old) == 1
open("sw.js", "w", encoding="utf-8").write(s.replace(old, 'const CACHE = "pular-ajami-v176";'))
print("sw.js OK : v176")
