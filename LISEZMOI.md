# Le Grand Quiz du Renard

Un quiz télé de 1 à 6 joueurs. L'écran (PC branché à la télé, ou iPad) fait le plateau, les téléphones font les buzzers.

## Jouer
1. Sur le PC, ouvre la page avec Microsoft Edge ou Chrome et clique sur « Ouvrir le plateau ».
2. Chacun scanne le code avec son téléphone, puis choisit nom, animal, bruit de buzz et tranche d'âge (elle sert à choisir ses questions).
3. Le premier arrivé est chef de plateau : il peut lancer la partie, la mettre en pause, et passer à la suite avec le bouton « Suivant » de son téléphone. Le même bouton existe sur l'écran (ou la barre d'espace).
4. On lit la télé. Le téléphone sert à buzzer, à répondre avec quatre boutons de couleur, à choisir (points, question, mot) et à dessiner.

## Les cinq manches
| Manche | Déroulé | Durée | Points |
|---|---|---|---|
| L'Échauffement | Une image floue, puis un air, au buzzer. Une erreur relance pour les autres. | 4 min | 1 |
| Le Choix du niveau | Chacun son tour choisit 1, 2 ou 3 points. Tout le monde répond : si le joueur se trompe, ceux qui ont trouvé prennent 1 point. | 5 min | 1 à 3 |
| Le Duel de générations | Le camp des jeunes et celui des anciens s'interrogent à tour de rôle. Si personne ne trouve, les points vont à celui qui demande. | 4 min | 2 |
| Mime ou dessin | Un joueur fait deviner un mot en 45 secondes. Il touche le nom de celui qui trouve. | 45 s par joueur | 3, 2 puis 1, pour les deux |
| La Finale | 60 secondes par joueur, du dernier au premier. | 1 min par joueur | 2 par réponse |

Une question commencée va au bout, et chacun joue le même nombre de tours. Le duel oppose les moins de 18 ans aux autres ; si la table n'a qu'une génération, elle est coupée en deux. Seul, on répond aux deux univers, et le mime est remplacé par des images à reconnaître vite.

Il faut Internet sur tous les appareils. Le jeu relie d'abord les téléphones à l'écran directement par le wifi ; si la box l'empêche, il passe par un relais public, avec des messages chiffrés.

## Remplacer les images
Dépose un PNG au bon nom, rien d'autre à changer. Fond transparent, sauf le décor.

| Dossier | Noms des fichiers | Taille conseillée |
|---|---|---|
| `images/avatars/` | `ours` `lapin` `grenouille` `hibou` `herisson` `panda` `chat` `loutre` `chien` `cochon` | 320 × 320 (portrait, pour les téléphones) |
| `images/personnages/` | `<animal>-base` (corps sans visage), `-yeux`, `-bouche`, `-sourcils` | 614 × 770, tous les calques superposables |
| `images/animateur/` | `content` (écran d'accueil) | 1024 × 1024 |
| `images/decor/` | `plateau` (remplace l'arc orange derrière les personnages) | 1920 × 1080 |
| `images/` | `icone` (icône sur l'écran d'accueil) | 512 × 512 |

Exemple : `images/avatars/lapin.png`. Les personnages du plateau sont les dessins de Guillaume. `js/cartoon.js` anime leur visage (attend, gagne, perd, parle, choc, boude, dort) et `js/scene.js` dessine le plateau.

## Modifier le jeu
- **Questions** : `questions/<thème>.txt`, une par ligne : `niveau|question|bonne réponse|fausse|fausse|fausse|anecdote facultative|public facultatif`. Niveau 0 très facile, 1 facile, 2 moyen, 3 difficile, 4 très difficile. Le niveau dépend de l'âge du joueur et des points qu'il choisit (`PROFILS` dans `js/config.js`) : à 10-12 ans, 1, 2 et 3 points donnent des questions de niveau 1, 2 et 3 ; un adulte a les niveaux 2, 3 et 4. Le public réserve une question à un âge : `40+`, `18+`, `-39`, `-17`.
  Quinze thèmes de 86 questions. Le contenu vise une tablée familiale : culture populaire de toutes les générations, vie quotidienne, France ; éviter les sujets de spécialistes.
- **Images et airs** : `questions/images.txt` (photos dans `images/mystere/`) et `questions/airs.txt` (MP3 dans `sons/airs/`), une ligne par indice : `niveau|fichier|bonne réponse|fausse|fausse|fausse|anecdote`.
- **Duel** : `questions/duel-jeunes.txt` et `questions/duel-anciens.txt`, `question|bonne réponse|fausse|fausse|fausse|anecdote`. **Mime** : `questions/mots.txt`, `niveau|mot`.
- **Voix du renard** : ses phrases sont enregistrées dans `sons/renard/`, un MP3 par phrase, nommé d'après son texte. C'est pour cela qu'il appelle les joueurs par leur animal. Les vannes tapées au téléphone sont lues par la voix du navigateur, comme toute phrase que tu changes ou ajoutes dans `questions/` ou `js/config.js`, tant que son enregistrement n'est pas refait (outils dans `outils/`). Dans le salon, on peut aussi choisir une voix du navigateur pour tout.
- **Règles, points, durées, répliques du renard** : `js/config.js`.
- **Sons** : les bruitages et la musique sont fabriqués par le code dans `js/audio.js`. Le public vient de vrais enregistrements CC0, dans `sons/` (origines dans `sons/SOURCES.md`). Origine des airs et des photos : `sons/airs/SOURCES.md` et `images/mystere/SOURCES.md`. Pour en changer un, remplace le MP3 en gardant son nom.

## Vérifier
`npm test` joue des parties complètes de 1 à 6 joueurs.

## Composants utilisés
PeerJS, MQTT.js et qrcode-generator (licence MIT), polices Shrikhand et Figtree (licence OFL) et Chewy (licence Apache 2.0). Les textes de licence sont dans `vendor/licences/`.
