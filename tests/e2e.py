"""
Cap sans tabac 2.2 — tests de bout en bout (Playwright, Chrome, profil Android).
Usage :
  python3 -m http.server 8765 --directory <dossier de l'app> &
  python3 tests/e2e.py http://localhost:8765/ [dossier_captures]
Chaque test affiche OK ou ÉCHEC ; le script se termine en erreur si un test échoue.
"""
import json, sys, pathlib, re, datetime, tempfile
from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8765/"
SHOTS = pathlib.Path(sys.argv[2]) if len(sys.argv[2:]) else None
CHROME = "/usr/bin/google-chrome"
CHROME_ARGS = ["--no-sandbox"]
KEY = "cap-sans-tabac-v2"
results = []

def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))
    print(("OK     " if cond else "ÉCHEC  ") + name + (f"  [{detail}]" if detail and not cond else ""))

def ctx(b, tz="Europe/Paris", **extra):
    extra.setdefault("reduced_motion", "reduce")
    return b.new_context(viewport={"width": 412, "height": 915}, device_scale_factor=2, is_mobile=True, has_touch=True,
                         locale="fr-FR", timezone_id=tz, service_workers="allow",
                         user_agent="Mozilla/5.0 (Linux; Android 15; Pixel 10 Pro XL) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36", **extra)

def page_with(c, at=None, state=None, raw=None, legacy=None):
    p = c.new_page()
    errs = []
    p.on("pageerror", lambda e: errs.append(str(e)))
    p.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    if at:
        p.clock.install(time=at); p.clock.resume()
    if state is not None: raw = json.dumps(state)
    if raw is not None: p.add_init_script(f"if(!sessionStorage.getItem('seeded')){{localStorage.setItem('{KEY}', {json.dumps(raw)});sessionStorage.setItem('seeded','1')}}")
    if legacy is not None: p.add_init_script(f"if(!sessionStorage.getItem('seeded')){{localStorage.setItem('cap-sans-tabac-v1', {json.dumps(json.dumps(legacy))});sessionStorage.setItem('seeded','1')}}")
    p.goto(BASE)
    wait_until(p, "document.readyState==='complete'")
    return p, errs

def stored(p): return json.loads(p.evaluate(f"localStorage.getItem('{KEY}')"))
def txt(p, sel): return p.inner_text(sel).replace(" ", " ").replace("\xa0", " ")
def shot(p, name, full=False):
    if SHOTS: p.wait_for_timeout(350); p.screenshot(path=str(SHOTS / name), full_page=full)

def wait_until(p, expr, timeout=10):
    import time
    end = time.time() + timeout
    while time.time() < end:
        if p.evaluate(expr): return True
        time.sleep(0.25)
    return False

def go(p, tab):
    p.click(f"a[data-tab='{tab}']"); p.wait_for_selector(f"#view-{tab}:not(.hidden)")

def base_state(quit_iso, **kw):
    s = {"schema": 2, "profile": {"product": "cigarettes", "perDay": 20, "packPrice": 12.47, "packSize": 20, "minutesPerCig": 5},
         "quit": {"atISO": quit_iso, "tz": "Europe/Paris"}, "reason": "Courir avec mes filles", "goals": [{"id": "g1", "name": "Week-end en famille", "amount": 500}],
         "checkins": [], "cravings": [], "lapses": [], "substitutes": [], "attempts": [],
         "challenges": [], "lessons": [], "badges": {},
         "seen": ["m20min", "m8h", "m12h", "m24h", "m48h", "m72h", "w1"], "settings": {"theme": "auto", "backupReminder": False}}
    s.update(kw); return s

NOW = "2026-12-05T12:00:00+01:00"
Q10 = "2026-11-25T11:00:00.000Z"  # 10 jours avant NOW

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=CHROME, args=CHROME_ARGS)

    # 1. Premier lancement, accueil guidé complet
    c = ctx(b); p, errs = page_with(c, at=NOW)
    check("Mode standard (pas de mode quirks)", p.evaluate("document.compatMode") == "CSS1Compat")
    check("Accueil guidé affiché au premier lancement", p.is_visible("#view-onboarding") and not p.is_visible("#tabbar"))
    shot(p, "01-accueil.png")
    p.fill("#obQuit", "2026-11-25T12:00"); p.click("[data-step='1'] [data-next='2']")
    check("Étape 2 atteinte", p.is_visible("[data-step='2']"))
    p.fill("#obPerDay", "20"); p.fill("#obSize", "20"); p.fill("#obPrice", "12,47")
    check("Coût affiché pendant la saisie (virgule acceptée)", "12,47 € par jour" in txt(p, "#obCostNote"), txt(p, "#obCostNote"))
    p.click("[data-step='2'] [data-next='3']")
    p.wait_for_selector("[data-step='3']:not(.hidden)")
    p.fill("#obReason", "Courir avec mes filles"); p.fill("#obGoalName", "Week-end en famille"); p.fill("#obGoalAmount", "500")
    p.click("#obFinish")
    wait_until(p, "document.getElementById('dlgCelebrate').open", timeout=15)
    check("Célébration du dernier jalon atteint (1 semaine)", "1 semaine" in txt(p, "#celLabel").lower(), txt(p, "#celLabel"))
    shot(p, "02-celebration.png")
    p.click("#dlgCelebrate [data-close]")
    check("Compteur : 10 jours", txt(p, "#counterDays") == "10 jours", txt(p, "#counterDays"))
    check("Économie nette : 124,70 €", txt(p, "#stSaved") == "124,70 €", txt(p, "#stSaved"))
    check("Cigarettes évitées : 200", txt(p, "#stAvoided") == "200", txt(p, "#stAvoided"))
    check("Paquets : 10", "10 paquets" in txt(p, "#stPacks"), txt(p, "#stPacks"))
    check("Temps libéré : 16 h 40", txt(p, "#stTime") == "16 h 40", txt(p, "#stTime"))
    check("Prochain jalon : 2 semaines", "2 semaines" in txt(p, "#nextName"), txt(p, "#nextName"))
    check("Raison affichée", "Courir avec mes filles" in txt(p, "#reasonText"), txt(p, "#reasonText"))
    check("Projet affiché avec date estimée", "dans" in txt(p, "#gtText"), txt(p, "#gtText"))
    check("Aucune erreur JavaScript", not errs, "; ".join(errs))
    check("Pas de débordement horizontal", not p.evaluate("document.documentElement.scrollWidth > innerWidth"))
    shot(p, "03-aujourdhui.png"); shot(p, "03-aujourdhui-complet.png", full=True)

    # 2. Projections (oracle de l'audit, profil A)
    go(p, "argent")
    proj = [x.replace(" ", " ").replace("\xa0", " ") for x in p.locator(".proj-v").all_inner_texts()]
    check("Projections 30 j / 6 mois / 1 an / 2 ans", proj == ["374,10 €", "2 277,33 €", "4 551,55 €", "9 103,10 €"], str(proj))
    shot(p, "04-argent.png", full=True)

    # 3. Écart sans remise à zéro
    go(p, "accueil"); p.click("#lapseBtn")
    p.fill("#lapseCount", "2"); p.click("#lapseTriggers .chip:has-text('Alcool')"); p.click("#lapseOk")
    check("Écart : économie 123,45 €", txt(p, "#stSaved") == "123,45 €", txt(p, "#stSaved"))
    check("Écart : 198 cigarettes évitées, compteur conservé", txt(p, "#stAvoided") == "198" and txt(p, "#counterDays") == "10 jours")

    # 4. Substitut déduit
    go(p, "argent"); p.click("#addSubBtn")
    p.fill("#subLabel", "Patchs"); p.fill("#subAmount", "15"); p.click("#subForm button[value='ok']")
    check("Substitut : économie nette 108,45 €", txt(p, "#mNet") == "108,45 €", txt(p, "#mNet"))

    # 5. Objectif : ajout, validation
    p.click("#addGoalBtn"); p.fill("#goalName", ""); p.fill("#goalAmount", "300"); p.click("#goalForm button[value='ok']")
    check("Objectif sans nom refusé avec message", "nom" in txt(p, "#goalErr"))
    p.fill("#goalName", "Casque audio"); p.click("#goalForm button[value='ok']")
    check("Deuxième objectif enregistré", len(stored(p)["goals"]) == 2)

    # 6. SOS
    go(p, "accueil"); p.click("#sosBtn")
    check("Écran d'urgence plein écran avec minuteur 5:00", p.is_visible("#dlgSos") and txt(p, "#sosTimer") in ("5:00", "4:59"))
    check("Lien d'appel 39 89", p.get_attribute("#sosCall", "href") == "tel:3989")
    p.clock.run_for(65000)
    check("Minuteur qui décompte", txt(p, "#sosTimer").startswith("3:5"), txt(p, "#sosTimer"))
    shot(p, "05-envie.png")
    p.click("#sosTriggers .chip:has-text('Café')"); p.click("#sosDone")
    check("Envie surmontée comptée", txt(p, "#stCravings") == "1" and stored(p)["cravings"][0]["trigger"] == "Café")

    # 6b. Nouveautés v2 : défi du jour, programme 30 jours et badges
    p.click("#chDone")
    check("Défi du jour validé", len(stored(p)["challenges"]) == 1)
    go(p, "programme")
    p.click("#lsDone")
    check("Programme 30 jours : leçon marquée comme lue", len(stored(p)["lessons"]) == 1 and "1 / 30" in txt(p, "#progCount"), txt(p, "#progCount"))

    # 7. Progrès & Journal : saisie à 1-5, persistance, badges
    go(p, "progres")
    check("Badges débloqués affichés", p.locator("#badgeGrid .badge.on").count() >= 1)
    p.click("#ciScales button[data-field='sleep'][data-v='4']"); p.click("#ciScales button[data-field='craving'][data-v='2']")
    p.click("#ciTriggers .chip:has-text('Stress')"); p.fill("#ciNote", "Bonne journée"); p.click("#ciSave")
    ci = stored(p)["checkins"]
    check("Ressenti enregistré à la date locale", ci and ci[-1]["date"] == "2026-12-05" and ci[-1]["sleep"] == 4, str(ci))
    check("Déclencheurs agrégés (Café, Alcool, Stress)", all(t in txt(p, "#trigBars") for t in ("Café", "Alcool", "Stress")))
    shot(p, "06-journal.png", full=True)

    # 8. Santé : chronologie, corps interactif et voyage dans le temps
    go(p, "sante")
    wait_until(p, "!!document.querySelector('#bodyHealth .bv') && !document.querySelector('#bodyHealth .bv3d-loading')", timeout=8)
    check("Corps interactif chargé", p.evaluate("!!document.querySelector('#bodyHealth .bv') && !document.querySelector('#bodyHealth .bv3d-loading')"))
    reached = p.locator(".tl-item.reached").count()
    check("Chronologie : 7 jalons atteints à 10 jours", reached == 7, str(reached))
    p.locator("#bodyHealth .organ[data-organ='lungs']").dispatch_event("click")
    check("Silhouette : fiche poumons", "Poumons" in txt(p, "#organPanel"))
    p.locator("#bodyHealth .bv-range").fill("600")
    p.locator("#bodyHealth .bv-range").dispatch_event("input")
    check("Voyage dans le temps : aperçu futur actif", not p.locator("#bodyHealth .bv-today").evaluate("e => e.classList.contains('hidden')"))
    p.click("#bodyHealth .bv-today")
    shot(p, "07-sante.png", full=True)

    # 9. Réglages : saisie non écrasée par le rafraîchissement
    p.click("#settingsBtn"); p.wait_for_selector("#view-reglages:not(.hidden)"); p.fill("#sReason", "Texte en cours de saisie"); p.focus("#sReason")
    p.clock.run_for(61000)
    check("Saisie conservée après 60 s", p.input_value("#sReason") == "Texte en cours de saisie")
    p.fill("#sQuit", "1900-01-01T08:00"); p.click("#profileForm button[type='submit']")
    check("Date de 1900 refusée", "60 ans" in txt(p, "#profileMsg"), txt(p, "#profileMsg"))
    p.fill("#sQuit", "2026-11-25T12:00"); p.fill("#sPerDay", ""); p.click("#profileForm button[type='submit']")
    check("Champ vide refusé avec message clair", "consommation" in txt(p, "#profileMsg"), txt(p, "#profileMsg"))
    p.select_option("#sTheme", "light")
    check("Thème clair appliqué", p.evaluate("document.documentElement.dataset.theme") == "light")
    shot(p, "08-reglages-clair.png", full=True)
    p.select_option("#sTheme", "auto")

    # 10. Export puis import dans un autre profil
    with p.expect_download() as dl: p.click("#exportBtn")
    path = dl.value.path(); exported = json.loads(open(path, encoding="utf-8").read())
    check("Export JSON complet (v2.2.0)", exported["app"] == "cap-sans-tabac" and exported["version"] == "2.2.0" and len(exported["state"]["lapses"]) == 1)
    c2 = ctx(b); p2, _ = page_with(c2, at=NOW)
    p2.set_input_files("#importFile", path)
    p2.wait_for_selector("#view-accueil:not(.hidden)", timeout=3000)
    p2.clock.run_for(500)
    check("Import sur appareil vierge : données identiques", txt(p2, "#stSaved") == "108,45 €", txt(p2, "#stSaved"))
    c2.close()

    # 11. Recommencer le compteur
    p.click("#restartBtn"); p.click("#cfOk")
    p.locator("#counterDays", has_text="0 jour").wait_for(timeout=5000)
    s = stored(p)
    check("Recommencer : tentative archivée, compteur à 0", len(s["attempts"]) == 1 and txt(p, "#counterDays") == "0 jour")
    check("Avant 20 min : aucun jalon présenté comme acquis", "Premier repère dans" in txt(p, "#nowTitle"), txt(p, "#nowTitle"))
    c.close()

    # 12. Ressentis nocturnes : la veille n'est jamais écrasée
    for at, expect, q in (("2026-12-06T00:30:00+01:00", "2026-12-06", Q10), ("2026-07-06T01:30:00+02:00", "2026-07-06", "2026-06-26T08:00:00.000Z")):
        prev_day = (datetime.date.fromisoformat(expect) - datetime.timedelta(days=1)).isoformat()
        st = base_state(q, checkins=[{"date": prev_day, "sleep": 5, "energy": 5, "breath": 5, "mood": 5, "craving": 1, "triggers": [], "note": "veille"}])
        c = ctx(b); p, _ = page_with(c, at=at, state=st)
        p.goto(BASE + "#progres"); p.click("#ciScales button[data-field='mood'][data-v='3']"); p.click("#ciSave")
        dates = [x["date"] for x in stored(p)["checkins"]]
        check(f"Ressenti à {at[11:16]} daté du {expect}, veille intacte", dates == [prev_day, expect], str(dates))
        c.close()

    # 13. Données corrompues : copie de secours restaurée, rien d'écrasé silencieusement
    c = ctx(b); p = c.new_page(); p.clock.install(time=NOW); p.clock.resume()
    good = base_state(Q10)
    p.add_init_script("if(!sessionStorage.getItem('seeded')){localStorage.setItem('cap-sans-tabac-v2','{\"quit\":{\"atISO\":\"2026');"
                      f"localStorage.setItem('cap-sans-tabac-v2-backup', {json.dumps(json.dumps({'savedISO': '2026-12-04T10:00:00Z', 'state': good}))});sessionStorage.setItem('seeded','1')}}")
    p.goto(BASE); wait_until(p, "document.readyState==='complete'")
    check("JSON corrompu : bandeau visible", p.is_visible("#banner") and "secours" in txt(p, "#bannerText"), txt(p, "#bannerText"))
    check("JSON corrompu : copie de secours restaurée", txt(p, "#counterDays") == "10 jours")
    check("JSON corrompu : original mis de côté", p.evaluate("Object.keys(localStorage).some(k=>k.includes('illisible'))"))
    c.close()

    # 14. Valeurs aberrantes bornées
    bad = base_state(Q10); bad["profile"] = {"product": "x", "perDay": "abc", "packPrice": -3, "packSize": 0}
    c = ctx(b); p, errs = page_with(c, at=NOW, state=bad)
    check("Valeurs aberrantes : affichage sain", txt(p, "#stSaved") == "124,70 €" and "∞" not in txt(p, "#stPacks"), txt(p, "#stSaved"))
    c.close()

    # 15. Migration depuis le prototype v0.1.0
    legacy = {"cigarettesPerDay": 20, "packPrice": 12.5, "packSize": 20, "quitAt": "2026-11-25T12:00", "goalName": "Vélo", "goalAmount": 500,
              "checkins": [{"date": "2026-11-30", "sleep": 8, "energy": 6, "breath": 10, "mood": 0, "note": "v1"}]}
    c = ctx(b); p, _ = page_with(c, at=NOW, legacy=legacy)
    s = stored(p)
    check("Migration v1 : date convertie en UTC", s["quit"]["atISO"] == "2026-11-25T11:00:00.000Z", s["quit"]["atISO"])
    check("Migration v1 : notes /10 converties en /5", s["checkins"][0]["sleep"] == 4 and s["checkins"][0]["mood"] == 1, str(s["checkins"]))
    check("Migration v1 : objectif repris", s["goals"][0]["name"] == "Vélo")
    c.close()

    # 16. Voyage : même durée dans trois fuseaux
    vals = []
    for tz in ("Europe/Paris", "America/New_York", "Asia/Tokyo"):
        c = ctx(b, tz=tz); p, _ = page_with(c, at=NOW, state=base_state(Q10)); vals.append(txt(p, "#counterDays") + " " + txt(p, "#counterHms")[:8]); c.close()
    check("Fuseaux : durée identique", len(set(vals)) == 1, str(vals))

    # 17. Heure inexistante (passage à l'heure d'été) signalée
    c = ctx(b); p, _ = page_with(c, at=NOW, state=base_state(Q10))
    p.goto(BASE + "#reglages"); p.fill("#sQuit", "2026-03-29T02:30")
    check("Heure d'été inexistante signalée", "n'existe pas" in txt(p, "#sQuitNote"), txt(p, "#sQuitNote"))
    p.fill("#sQuit", "2026-10-25T02:30")
    check("Heure d'hiver ambiguë signalée", "deux fois" in txt(p, "#sQuitNote"), txt(p, "#sQuitNote"))
    c.close()

    # 18. Stockage plein : message, écran cohérent
    c = ctx(b); p = c.new_page(); p.clock.install(time=NOW); p.clock.resume()
    p.add_init_script(f"localStorage.setItem('{KEY}', {json.dumps(json.dumps(base_state(Q10)))});")
    p.goto(BASE); wait_until(p, "document.readyState==='complete'")
    p.evaluate("() => { Storage.prototype.setItem = function () { throw new DOMException('plein', 'QuotaExceededError'); }; return true; }")
    p.click("#lapseBtn"); p.click("#lapseOk")
    check("Stockage plein : bandeau d'erreur", p.is_visible("#banner") and "plein" in txt(p, "#bannerText"))
    check("Stockage plein : l'écran n'affiche pas un écart non enregistré", txt(p, "#stAvoided") == "200")
    c.close()

    # 19. PWA : service worker, installabilité, hors ligne (y compris 3D), raccourci SOS
    c = pw.chromium.launch_persistent_context(tempfile.mkdtemp(prefix="cap-pwa-"), executable_path=CHROME, args=CHROME_ARGS,
        viewport={"width": 412, "height": 915}, is_mobile=True, has_touch=True, locale="fr-FR", timezone_id="Europe/Paris")
    p, errs = page_with(c, state=base_state("2026-11-01T08:00:00.000Z", seen=["m20min","m8h","m12h","m24h","m48h","m72h","w1","m2sem","m6sem"]))
    p.evaluate("navigator.serviceWorker.ready.then(() => true)")
    wait_until(p, "!!navigator.serviceWorker.controller")
    check("Service worker actif et contrôlant la page", p.evaluate("!!navigator.serviceWorker.controller"))
    cdp = c.new_cdp_session(p)
    inst = cdp.send("Page.getInstallabilityErrors")
    check("Installable (aucune erreur d'installabilité)", inst.get("installabilityErrors") == [], json.dumps(inst))
    man = cdp.send("Page.getAppManifest")
    check("Manifeste lu sans erreur", man.get("errors") == [], json.dumps(man.get("errors")))
    c.set_offline(True)
    p.reload(); p.wait_for_selector("#view-accueil:not(.hidden)", timeout=5000)
    check("Hors ligne : l'application se recharge et calcule", "jours" in txt(p, "#counterDays"))
    anat_ok = p.evaluate("fetch('./anatomy.bin').then(r => r.ok && r.headers.get('content-length') !== '0').catch(() => false)")
    check("Hors ligne : maillage 3D anatomy.bin servi depuis le cache", anat_ok)
    p.goto(BASE + "?action=sos"); p.wait_for_selector("#dlgSos[open]", timeout=5000)
    check("Hors ligne : raccourci « Envie » ouvre l'aide", p.is_visible("#dlgSos"))
    c.set_offline(False)
    check("Aucune erreur JavaScript (PWA)", not [e for e in errs if "net::" not in e], "; ".join(errs))
    c.close()

    # 20. Lisibilité : aucune police sous 12,5 px, cibles tactiles >= 40 px
    c = ctx(b); p, _ = page_with(c, at=NOW, state=base_state(Q10))
    small = p.evaluate("""(()=>{let n=[];document.querySelectorAll('body *').forEach(e=>{if(!e.offsetParent)return;const t=[...e.childNodes].some(x=>x.nodeType===3&&x.textContent.trim());if(t&&parseFloat(getComputedStyle(e).fontSize)<12.5)n.push(e.className||e.tagName)});return n})()""")
    check("Aucun texte visible sous 12,5 px", not small, str(small[:8]))
    tiny = p.evaluate("""[...document.querySelectorAll('button,a,input,select')].filter(e=>e.offsetParent&&!e.matches('p a, .skip')&&e.getBoundingClientRect().height<40).map(e=>e.id||e.className||e.textContent.trim().slice(0,15))""")
    check("Cibles tactiles d'au moins 40 px", not tiny, str(tiny[:8]))
    c.close()

    # 21. Moteur 3D WebGL (Body3D + anatomy.bin)
    b3 = pw.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"])
    c3 = ctx(b3, reduced_motion="reduce"); p3, errs3 = page_with(c3, state=base_state(Q10))
    p3.goto(BASE + "#sante")
    ok3d = wait_until(p3, "!!document.querySelector('#bodyHealth canvas.bv-gl') && !document.querySelector('#bodyHealth .bv3d-loading')", timeout=10)
    check("Moteur 3D WebGL actif et anatomy.bin décompressé sans erreur", ok3d and not errs3, "; ".join(errs3))
    c3.close(); b3.close()

    # Captures pour le manifeste (format téléphone)
    if SHOTS:
        c = b.new_context(viewport={"width": 412, "height": 892}, device_scale_factor=2.625, is_mobile=True, has_touch=True, locale="fr-FR", timezone_id="Europe/Paris", color_scheme="dark")
        st = base_state("2026-09-01T07:30:00.000Z", seen=[m for m in ["m20min","m8h","m12h","m24h","m48h","m72h","w1","m2sem","m6sem","m3mois"]],
            checkins=[{"date": f"2026-11-{d:02d}", "sleep": min(5, 2 + d // 9), "energy": min(5, 2 + d // 8), "breath": min(5, 3 + d // 12), "mood": min(5, 2 + (d + d % 3) // 8), "craving": max(1, 5 - d // 6), "triggers": ["Café"] if d % 3 == 0 else ["Stress"], "note": ""} for d in range(6, 31)],
            cravings=[{"atISO": f"2026-11-{d:02d}T10:00:00Z", "trigger": "Café"} for d in range(1, 29, 2)])
        p, _ = page_with(c, at=NOW, state=st)
        p.wait_for_timeout(600); p.screenshot(path=str(SHOTS / "manifest-aujourdhui.png"))
        p.goto(BASE + "#sante"); p.wait_for_timeout(1200); p.click("#bodyHealth .organ[data-organ='lungs']"); p.wait_for_timeout(800); p.screenshot(path=str(SHOTS / "manifest-sante.png"))
        p.goto(BASE + "#argent"); p.wait_for_timeout(400); p.screenshot(path=str(SHOTS / "manifest-argent.png"))
        p.goto(BASE + "#progres"); p.evaluate("document.querySelector('#journalChart').scrollIntoView({block:'center'})"); p.wait_for_timeout(400); p.screenshot(path=str(SHOTS / "manifest-journal.png"))
        c.close()
    b.close()

failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} tests réussis")
sys.exit(1 if failed else 0)
