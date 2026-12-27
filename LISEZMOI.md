# Le Grand Quiz du Renard

Un quiz télé de 1 à 6 joueurs. L'écran (PC branché à la télé, ou iPad) fait le plateau, les téléphones font les buzzers.

## Jouer
1. Sur le PC, ouvre la page avec **Microsoft Edge** (c'est lui qui a les voix françaises les plus naturelles) et clique sur « Ouvrir le plateau ».
2. Chacun scanne le code avec son téléphone, puis choisit nom, animal, bruit de buzz et tranche d'âge (elle sert à choisir ses questions).
3. Le premier arrivé est chef de plateau : il peut lancer la partie, la mettre en pause, et passer à la suite avec le bouton « Suivant » de son téléphone. Le même bouton existe sur l'écran (ou la barre d'espace).
4. On lit la télé. Le téléphone sert à choisir une carte avant la question, puis à répondre avec quatre boutons de couleur.

Les cartes violettes (éclairs) se jouent sur le moment : elles s'allument sur le téléphone quand elles peuvent servir. À l'épreuve du Buzzer, on peut buzzer avant de voir les réponses, à ses risques et périls.

Le type de partie choisi au début décide des épreuves que le renard peut tirer au sort : **Surprise** (toutes), **Famille** (sans buzzer ni pari), **Nerfs d'acier** (buzzer, paris et question solo). Le rythme règle le temps de réponse, compté une fois la question lue.

Il faut Internet sur tous les appareils. Le jeu relie d'abord les téléphones à l'écran directement par le wifi ; si la box l'empêche, il passe par un relais public, avec des messages chiffrés.

## Remplacer les images
Dépose un PNG au bon nom, rien d'autre à changer. Fond transparent, sauf le décor.

| Dossier | Noms des fichiers | Taille conseillée |
|---|---|---|
| `images/avatars/` | `ours` `lapin` `grenouille` `hibou` `herisson` `panda` `chat` `loutre` `chien` `cochon` | 320 × 320 (portrait, pour les téléphones) |
| `images/cartes/` | `encre` `melange` `chrono` `gel` `vol` `bouclier` `miroir` `moitie` `double` `theme` `copieur` `oeil` `racket` `assurance` | 1024 × 1024 |
| `images/personnages/` | `<animal>-base` (corps sans visage), `-yeux`, `-bouche`, `-sourcils` | 614 × 770, tous les calques superposables |
| `images/animateur/` | `content` (écran d'accueil) | 1024 × 1024 |
| `images/decor/` | `plateau` (remplace l'arc orange derrière les personnages) | 1920 × 1080 |
| `images/` | `icone` (icône sur l'écran d'accueil) | 512 × 512 |

Exemple : `images/avatars/lapin.png`. Les personnages du plateau sont les dessins de Guillaume. `js/cartoon.js` anime leur visage (attend, gagne, perd, parle, choc, boude, dort) et `js/scene.js` dessine le plateau.

## Modifier le jeu
- **Questions** : `questions/<thème>.txt`, une par ligne : `niveau|question|bonne réponse|fausse|fausse|fausse|anecdote facultative|public facultatif`. Niveau 0 très facile, 1 facile, 2 moyen, 3 difficile, 4 très difficile. Avec leurs questions personnelles, les enfants ont les niveaux 0 et 1, les adultes 3 et 4 ; les questions communes suivent le plus jeune joueur (`PROFILS` et `DIFFICULTES` dans `js/config.js`). Le public réserve une question à un âge : `40+`, `18+`, `-39`, `-17`.
  Quinze thèmes de 86 questions. Le contenu vise une tablée familiale : culture populaire de toutes les générations, vie quotidienne, France ; éviter les sujets de spécialistes.
- **Règles, cartes, points, durées, répliques du renard** : `js/config.js`.
- **Sons** : les bruitages et la musique sont fabriqués par le code dans `js/audio.js`. Le public vient de vrais enregistrements CC0, dans `sons/` (origines dans `sons/SOURCES.md`). Pour en changer un, remplace le MP3 en gardant son nom.

## Vérifier
`npm test` joue des parties complètes de 1 à 6 joueurs.

## Composants utilisés
PeerJS, MQTT.js et qrcode-generator (licence MIT), polices Shrikhand et Figtree (licence OFL) et Chewy (licence Apache 2.0). Les textes de licence sont dans `vendor/licences/`.
