# Cap sans tabac 1.0.0

Application web progressive (PWA) d'accompagnement à l'arrêt du tabac, installable sur Android, utilisable hors ligne, sans serveur ni compte. Toutes les données restent sur le téléphone.

## Mise en ligne sur GitHub Pages

1. Créer un dépôt GitHub (par exemple `cap-sans-tabac`).
2. Déposer **tout le contenu de ce dossier** à la racine du dépôt, y compris le fichier caché `.nojekyll`.
3. Dans le dépôt : Settings, puis Pages, puis Source « Deploy from a branch », branche `main`, dossier `/ (root)`.
4. Ouvrir l'adresse `https://<compte>.github.io/cap-sans-tabac/` dans Chrome sur Android.
5. Toucher l'icône de téléchargement en haut de l'application, ou le menu de Chrome puis « Installer l'application ».

Le service worker exige HTTPS : l'application ne s'installe pas depuis un fichier ouvert en local. Toutes les adresses sont relatives, l'application fonctionne donc dans un sous-dossier.

## Publier une mise à jour

1. Modifier les fichiers.
2. Incrémenter `VERSION` dans `sw.js` et `APP_VERSION` dans `js/app.js` (même numéro).
3. Pousser sur GitHub. À la réouverture, l'application affiche « Nouvelle version disponible » ; l'utilisateur choisit le moment de la mise à jour.

Si un fichier est ajouté, l'ajouter aussi à la liste `ASSETS` de `sw.js`.

## Structure

| Fichier | Rôle |
| --- | --- |
| `index.html` | Structure des écrans et des fenêtres de dialogue |
| `css/app.css` | Styles, thèmes sombre et clair, adaptation mobile |
| `js/data.js` | Jalons de santé sourcés, fenêtres d'évolution, produits, déclencheurs |
| `js/app.js` | Stockage, calculs, écrans, aide en cas d'envie, sauvegarde, PWA |
| `sw.js` | Cache hors ligne, mises à jour, clic sur notification |
| `manifest.webmanifest` | Nom, icônes, raccourcis, captures pour l'installation |
| `icons/` | Icônes standard, adaptative (maskable), notification, raccourcis |
| `screenshots/` | Captures affichées par Android lors de l'installation |
| `tests/e2e.py` | 59 tests automatisés (Playwright) |

## Fonctionnalités

1. Accueil guidé en trois étapes : date d'arrêt, consommation, raison et projet.
2. Compteur à la seconde, anneau de progression vers le prochain jalon.
3. 16 jalons de santé de 20 minutes à 15 ans, chacun avec ses sources ; entre deux jalons, affichage des périodes d'évolution documentées, jamais d'un bénéfice inventé.
4. Silhouette interactive (cœur, poumons, sens, moral, oxygène).
5. Économie nette (tabac non acheté, moins écarts et substituts), courbe, projections à 30 jours, 6 mois, 1 an et 2 ans.
6. Projets d'épargne multiples avec date estimée d'atteinte.
7. Cigarettes en paquet, tabac à rouler ou cigarillos.
8. Aide « J'ai envie de fumer » : respiration guidée, minuteur de 5 minutes, raison personnelle, idées, appel du 39 89, déclencheur noté.
9. Écarts notés sans remise à zéro, ou nouveau départ avec historique des tentatives et meilleure série.
10. Journal quotidien (notes de 1 à 5, déclencheurs, note libre), courbes sur 30 jours, classement des déclencheurs.
11. Célébration de chaque jalon, partage en image, notification si autorisée.
12. Export et import de sauvegarde, copie de secours quotidienne automatique, rappel mensuel.
13. Thème automatique, sombre ou clair. Raccourcis Android : « Envie » et « Journal ».

## Fiabilité des données

1. Instant d'arrêt stocké en UTC avec le fuseau de saisie : durée juste en voyage et aux changements d'heure.
2. Heure inexistante ou ambiguë signalée lors de la saisie.
3. Données validées et bornées au chargement ; donnée illisible mise de côté, copie de secours restaurée, bandeau d'alerte.
4. Écriture avant affichage : l'écran ne montre jamais un état non enregistré.
5. Reprise automatique des données du prototype 0.1.0.
6. Ressenti daté du jour local, jamais de la veille.

## Lancer les tests

```bash
pip install playwright && playwright install chromium
python3 -m http.server 8765 &
python3 tests/e2e.py http://localhost:8765/
```

Le script utilise Chrome à l'emplacement `/usr/bin/google-chrome` ; modifier la constante `CHROME` si besoin.

## Limites

Cap sans tabac n'est pas un dispositif médical. Les jalons sont des repères moyens issus de l'OMS, du CDC, du NHS, de Santé publique France (Tabac Info Service) et de Cochrane, vérifiés le 5 décembre 2026 ; ils ne mesurent pas l'état de santé de l'utilisateur. Sans serveur, les notifications ne partent que lorsque l'application est ouverte ou en arrière-plan récent. Les données ne sont pas synchronisées entre appareils : utiliser l'export.
