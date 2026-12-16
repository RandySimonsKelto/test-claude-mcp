#!/usr/bin/env python3
"""
Ajoute l'onglet Articles au menu principal et au pied de page des pages
existantes du site, et y branche la feuille de correctifs site-fixes.css.

Modification chirurgicale par remplacement de chaines : le reste du fichier,
y compris les images encodees en base64, n'est jamais retouche.
Idempotent : relancer le script ne change rien.
Usage : python3 patch_pages.py
"""
import os, re

ROOT = os.path.dirname(os.path.abspath(__file__))

PAGES = ["index.html", "team-randy.html", "team-jeffrey.html", "team-ryan.html",
         "team-jonathan.html", "team-rami.html", "team-eric.html"]

CSS_OLD = '<link rel="stylesheet" href="styles.css">'
CSS_NEW = '<link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="site-fixes.css">'
NAV_ITEM = '<li><a href="articles.html">Articles</a></li>'
FTR_OLD = '<h4>Ressources</h4><ul>'
FTR_NEW = '<h4>Ressources</h4><ul><li><a href="articles.html">Articles</a></li>'


def patch(name):
    path = os.path.join(ROOT, name)
    if not os.path.exists(path):
        print("  ! absent : %s" % name)
        return False
    src = open(path, encoding="utf-8").read()
    out = src

    # 1. feuille de correctifs
    if "site-fixes.css" not in out:
        if CSS_OLD not in out:
            print("  ! %s : balise styles.css introuvable" % name)
            return False
        out = out.replace(CSS_OLD, CSS_NEW, 1)

    # 2. menu principal : Articles entre « Notre equipe » et « Temoignages »
    m = re.search(r'<nav class="main-nav".*?</nav>', out, re.S)
    if not m:
        print("  ! %s : menu introuvable" % name)
        return False
    navblock = m.group(0)
    if "articles.html" not in navblock:
        pref = "" if name == "index.html" else "index.html"
        anchor = '<li><a href="%s#temoignages">' % pref
        if anchor not in navblock:
            print("  ! %s : ancre Temoignages introuvable dans le menu" % name)
            return False
        out = out.replace(navblock, navblock.replace(anchor, NAV_ITEM + anchor, 1), 1)

    # 3. pied de page, colonne Ressources
    if FTR_OLD in out:
        apres = out.split(FTR_OLD, 1)[1][:200]
        if 'href="articles.html">Articles</a></li>' not in apres:
            out = out.replace(FTR_OLD, FTR_NEW, 1)

    if out == src:
        return False
    open(path, "w", encoding="utf-8").write(out)
    print("  + %s (+%d octets)" % (name, len(out) - len(src)))
    return True


# --- Pixel Meta de Kelto avec consentement prealable (Loi 25) -------------------
# Le jeu de donnees appartient au portefeuille Meta de Kelto (pas a une agence).
META_PIXEL_ID = "973439061907168"
META_DOMAIN_VERIFICATION = "b0hnjixad68dpp26fp97ztdancffo8"   # kelto.ca, portefeuille Kelto Hypotheques
META_LOADER = "kelto-meta-pixel.js"
META_LINKS = ('<li><a href="%sconfidentialite.html">Politique de confidentialité</a></li>'
              '<li><a href="#" data-kelto-consent-open>Gérer mes témoins</a></li>')


def meta_pages():
    """Pages statiques + pages d'articles (construites par build_articles.py)."""
    pages = list(PAGES) + ["articles.html", "confidentialite.html"]
    art = os.path.join(ROOT, "articles")
    if os.path.isdir(art):
        pages += ["articles/" + f for f in sorted(os.listdir(art)) if f.endswith(".html")]
    return pages


def patch_meta(name):
    """Ajoute (1) le chargeur du pixel avant script.js, (2) les liens Confidentialite /
    Gerer mes temoins dans la colonne Ressources du pied de page, (3) la balise de
    verification du domaine sur la page d'accueil. Idempotent."""
    path = os.path.join(ROOT, name)
    if not os.path.exists(path):
        return False
    up = "../" if "/" in name else ""
    src = open(path, encoding="utf-8").read()
    out = src

    if META_LOADER not in out:
        old = '<script src="%sscript.js"></script>' % up
        if old not in out:
            print("  ! %s : balise script.js introuvable (pixel non ajoute)" % name)
            return False
        cfg = ('<script>window.KELTO_META={pixelId:"%s",privacyUrl:"%sconfidentialite.html",siteName:"Kelto"};</script>'
               '<script src="%s%s"></script>') % (META_PIXEL_ID, up, up, META_LOADER)
        out = out.replace(old, cfg + old, 1)

    i = out.find(FTR_OLD)
    if i >= 0:
        j = out.find("</ul>", i)
        if j >= 0 and "confidentialite.html" not in out[i:j]:
            out = out[:j] + META_LINKS % up + out[j:]

    if name == "index.html" and "facebook-domain-verification" not in out:
        out = out.replace('<meta charset="UTF-8">',
                          '<meta charset="UTF-8"><meta name="facebook-domain-verification" content="%s">'
                          % META_DOMAIN_VERIFICATION, 1)

    if out == src:
        return False
    open(path, "w", encoding="utf-8").write(out)
    print("  + %s : pixel Meta / confidentialite (+%d octets)" % (name, len(out) - len(src)))
    return True


# --- Images : ne plus dependre de la visibilite du depot GitHub ----------------
# Le logo et les photos etaient telechargees par le navigateur depuis
# raw.githubusercontent.com. Des que le depot cesse d'etre public, ces adresses
# renvoient 404 et le site perd toutes ses images, sans qu'aucun deploiement
# n'echoue. Les memes fichiers sont deja servis par le projet Vercel
# kelto-assets, qui ne depend pas de la visibilite du depot.
ASSETS_OLD = "https://raw.githubusercontent.com/RandySimonsKelto/test-claude-mcp/main/"
ASSETS_NEW = "https://kelto-assets.vercel.app/"


def patch_assets_base(name):
    """Remplace la base GitHub par celle de kelto-assets. Idempotent."""
    path = os.path.join(ROOT, name)
    if not os.path.exists(path):
        return False
    src = open(path, encoding="utf-8").read()
    if ASSETS_OLD not in src:
        return False
    out = src.replace(ASSETS_OLD, ASSETS_NEW)
    open(path, "w", encoding="utf-8").write(out)
    print("  + %s : base des images -> kelto-assets (%d remplacement(s))"
          % (name, src.count(ASSETS_OLD)))
    return True


# --- Suivi des abandons dans le questionnaire ----------------------------------
# Jusqu'ici, le seul signal envoye par le questionnaire etait « Lead », declenche
# une fois les 7 a 10 etapes terminees. On ne voyait donc pas a quelle question les
# visiteurs decrochaient. On ajoute un evenement personnalise par etape atteinte,
# une seule fois par visite. Aucune reponse, aucun montant, aucun renseignement
# personnel et aucun scenario n'est transmis a Meta : seulement le rang de l'etape,
# ou son role pour les trois etapes de coordonnees.

PIXEL_FILE = "kelto-meta-pixel.js"
PIXEL_ANCHOR = ("    /** Champs \u00e0 transmettre au CRM / webhook avec l'\u00e9v\u00e9nement, "
                "pour le relais serveur. */")
PIXEL_ADD = """    /** \u00c9v\u00e9nement personnalis\u00e9 (nom hors liste standard de Meta) : mesure interne seulement.
     *  Meta exige trackSingleCustom pour un nom qui n'est pas un \u00e9v\u00e9nement standard. */
    trackCustom: function (name, params, eventId) {
      var id = eventId || w.keltoMeta.newEventId('kt');
      if (granted() && w.fbq) {
        ALL_IDS.forEach(function (pid) { w.fbq('trackSingleCustom', pid, name, params || {}, { eventID: id }); });
      }
      return id;
    },
"""

SCRIPT_FILE = "script.js"
SCRIPT_ANCHOR = "  function showWizardStep(key) {"
SCRIPT_ADD = """  /* ---------- Suivi des abandons dans le questionnaire ----------
     Un \u00e9v\u00e9nement personnalis\u00e9 par \u00e9tape atteinte, une seule fois par visite, pour voir
     \u00e0 quelle question les visiteurs d\u00e9crochent. Aucune r\u00e9ponse, aucun montant, aucun
     renseignement personnel et aucun sc\u00e9nario n'est transmis : seulement le rang de
     l'\u00e9tape, ou son r\u00f4le pour les trois \u00e9tapes de coordonn\u00e9es. */
  const WIZARD_STEP_EVENTS = {
    "contact-nom": "KeltoContactNom",
    "contact-telephone": "KeltoContactTel",
    "contact-courriel": "KeltoContactCourriel",
  };
  const wizardStepsSeen = new Set();
  function wizardStepEventName(key) {
    if (WIZARD_STEP_EVENTS[key]) return WIZARD_STEP_EVENTS[key];
    const m = /-(\\d+)$/.exec(String(key));
    return m ? "KeltoEtape" + String(m[1]).padStart(2, "0") : "";
  }
  function trackWizardStep(key) {
    // L'affichage initial de l'\u00e9cran \u00ab sc\u00e9nario \u00bb n'est pas une \u00e9tape franchie :
    // wizardSequence est encore vide, donc rien n'est envoy\u00e9 avant un vrai choix.
    // L'\u00e9tape \u00ab booking \u00bb n'est pas suivie ici : l'\u00e9v\u00e9nement Lead la couvre d\u00e9j\u00e0.
    if (!wizardSequence.length || wizardSequence.indexOf(key) < 0) return;
    const nom = wizardStepEventName(key);
    if (!nom || wizardStepsSeen.has(nom)) return;
    wizardStepsSeen.add(nom);
    const km = window.keltoMeta;
    if (km && km.trackCustom) km.trackCustom(nom);
  }
"""
SCRIPT_CALL_OLD = """    updateWizardProgress(key);
    if (isBooking) initCalEmbed();"""
SCRIPT_CALL_NEW = """    updateWizardProgress(key);
    trackWizardStep(key);
    if (isBooking) initCalEmbed();"""


def patch_step_tracking():
    """Ajoute trackCustom au chargeur du pixel et le suivi par etape au questionnaire.
    Idempotent : les deux insertions sont gardees par un test de presence."""
    done = 0

    path = os.path.join(ROOT, PIXEL_FILE)
    if os.path.exists(path):
        src = open(path, encoding="utf-8").read()
        if "trackCustom" not in src:
            if PIXEL_ANCHOR not in src:
                print("  ! %s : ancre ids() introuvable (trackCustom non ajoute)" % PIXEL_FILE)
            else:
                out = src.replace(PIXEL_ANCHOR, PIXEL_ADD + PIXEL_ANCHOR, 1)
                open(path, "w", encoding="utf-8").write(out)
                print("  + %s : trackCustom (+%d octets)" % (PIXEL_FILE, len(out) - len(src)))
                done += 1

    path = os.path.join(ROOT, SCRIPT_FILE)
    if os.path.exists(path):
        src = open(path, encoding="utf-8").read()
        out = src
        if "trackWizardStep" not in out:
            if SCRIPT_ANCHOR not in out or SCRIPT_CALL_OLD not in out:
                print("  ! %s : ancre showWizardStep introuvable (suivi non ajoute)" % SCRIPT_FILE)
                return done
            out = out.replace(SCRIPT_ANCHOR, SCRIPT_ADD + SCRIPT_ANCHOR, 1)
            out = out.replace(SCRIPT_CALL_OLD, SCRIPT_CALL_NEW, 1)
        if out != src:
            open(path, "w", encoding="utf-8").write(out)
            print("  + %s : suivi par etape (+%d octets)" % (SCRIPT_FILE, len(out) - len(src)))
            done += 1

    return done


def main():
    n = sum(1 for name in PAGES if patch(name))
    print("Pages existantes mises a jour : %d" % n)
    m = sum(1 for name in meta_pages() if patch_meta(name))
    print("Pages mises a jour (pixel Meta avec consentement) : %d" % m)
    a = sum(1 for name in meta_pages() if patch_assets_base(name))
    print("Pages dont la base des images a ete corrigee : %d" % a)
    s = patch_step_tracking()
    print("Fichiers instrumentes pour le suivi par etape : %d" % s)


if __name__ == "__main__":
    main()
