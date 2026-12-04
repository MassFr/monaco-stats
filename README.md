# Monaco Stats

Site statique (HTML/CSS/JS, sans framework) de statistiques des joueurs de l'AS Monaco : pros et academy.

## Pages
| Page | Contenu |
|---|---|
| `index.html` | Prochain / dernier match, chiffres clés, buteurs, passeurs, points cumulés vs leader, joueur du mois, forme, effectif |
| `joueurs.html` | Tableau de tous les joueurs, triable, totaux ou par 90 min, filtres, export CSV |
| `joueur.html?id=…` | Fiche joueur : photo, infos, indicateurs, progression vs saison passée, carte de chaleur des tirs (Understat), radar en percentiles, forme, matchs, par compétition, carrière, joueurs similaires, liens externes, image à partager, CSV, impression |
| `matchs.html` | Résultats, classement L1, Monaco vs moyenne L1, buts par tranche de 15 min, domicile/extérieur, calendrier + export agenda .ics |
| `match.html?id=…` | Score, compo sur le terrain, stats d'équipe, événements, résumé automatique, temps de jeu |
| `classements.html` | Équipe de la saison (4-3-3), indice de contribution, leaders, temps de jeu, joueurs du mois |
| `comparer.html?a=…&b=…` | Comparaison de 2 joueurs (radar superposé, face à face, historique) |
| `jeunes.html` | U19, U17, groupe élite, jeunes ayant joué avec les pros, formés au club, pyramide des âges |

Mode sombre, version anglaise (sélecteur FR/EN), recherche de joueur, mobile.

## Données
- `scripts/fetch_asmonaco.py` : stats officielles d'asmonaco.com (saisons 2026/27 et 2025/26, par compétition), effectifs, photos (liens directs, pas de copie), matchs (score, buteurs, compos, stats, événements), calendrier, classement. ~1 requête/s, robots.txt autorise.
- `scripts/fetch_understat.py` : positions de tirs + xG (Ligue 1). Ne modifie rien si Understat est indisponible.
- `scripts/build_data.py` : fusionne tout dans `data/data.js` (format unique utilisé par le site). Pour ajouter une source, écrire un `fetch_xxx.py` qui produit un JSON et le fusionner ici.

```
python3 scripts/fetch_asmonaco.py && python3 scripts/fetch_understat.py; python3 scripts/build_data.py
```
Puis ouvrir `index.html` dans un navigateur (marche aussi en local, sans serveur).

## Limites connues
- Pas de notes de match ni d'xG tant qu'Understat est en maintenance ; l'« indice de contribution » est un calcul maison, pas une note officielle.
- Les heat maps de tous les ballons touchés ne sont disponibles dans aucune source gratuite et légale ; on affiche la carte de chaleur des tirs.
- FBref, xgstat et FootyStats bloquent la lecture automatique ; Sofascore, WhoScored et Transfermarkt l'interdisent. Ils sont proposés en liens.
- Photos et stats © AS Monaco : OK pour un site perso ; demander l'accord du club avant de rendre le site public.

## Mise en ligne gratuite
GitHub Pages ou Netlify (dossier racine). `.github/workflows/update.yml` met les données à jour chaque matin.

## Notes de match et widgets Sofascore
- **Notes** : copier `data/notes-modele.csv` en `data/notes.csv` (une ligne par joueur et par match), remplir la colonne `note` (ex. 7,4) et `source`, puis relancer `python3 scripts/build_data.py`. Les notes apparaissent sur les fiches joueur (moyenne, courbe, tableau), sur le terrain des pages match, et désignent l'homme du match.
- **Widgets Sofascore** (officiels, gratuits) : sur sofascore.com, bouton « Intégrer » d'une page joueur, match ou équipe → coller le code dans `data/widgets.txt` (`joueur:<id> | <iframe…>`, `match:<id> | …`, `equipe | …`), puis relancer `build_data.py`.
- WhoScored et FotMob n'ont pas de widget et interdisent la réutilisation de leurs données : liens seulement.
