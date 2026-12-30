// Tous les réglages du jeu sont ici : tu peux changer les nombres et les textes sans toucher au reste.

export const TITRE = 'Le Grand Quiz du Renard';

export const THEMES = {
  animaux:    { nom: 'Animaux', icone: '🐾' },
  espace:     { nom: 'Sciences et corps humain', icone: '🔬' },
  geographie: { nom: 'Géographie', icone: '🌍' },
  histoire:   { nom: 'Histoire', icone: '🏰' },
  ecrans:     { nom: 'Films et séries', icone: '🎬' },
  musique:    { nom: 'Musique', icone: '🎸' },
  jeuxvideo:  { nom: 'Jeux et jouets', icone: '🎲' },
  bd:         { nom: 'BD et dessins animés', icone: '💥' },
  livres:     { nom: 'Livres et contes', icone: '📚' },
  cuisine:    { nom: 'Cuisine', icone: '🍳' },
  sport:      { nom: 'Sport', icone: '🏅' },
  langue:     { nom: 'Mots et expressions', icone: '💬' },
  france:     { nom: 'La France', icone: '🥖' },
  quotidien:  { nom: 'Vie quotidienne et fêtes', icone: '🏠' },
  tele:       { nom: 'Télé et célébrités', icone: '📺' },
};

// Niveaux des questions : 0 très facile, 1 facile, 2 moyen, 3 difficile, 4 très difficile.
// choix = nombre de réponses proposées ; temps = multiplicateur ; points = niveaux des questions à 1, 2 et 3 points ;
// finale = niveaux des questions de la Finale ; mystere = niveaux des images et des airs (1 à 3), calés sur le plus jeune.
export const PROFILS = {
  petit:  { nom: 'Enfant', choix: 3, temps: 1.5, points: { 1: [0, 1], 2: [1], 3: [2] }, finale: [0, 1], mystere: [1, 1, 2] },
  enfant: { nom: 'Enfant', choix: 3, temps: 1.4, points: { 1: [1], 2: [2], 3: [3] }, finale: [0, 1, 1, 1, 2], mystere: [1, 1, 2] },
  ado:    { nom: 'Ado', choix: 4, temps: 1.15, points: { 1: [1, 2], 2: [2, 3], 3: [3, 4] }, finale: [1, 2, 2, 3], mystere: [1, 2, 2, 3] },
  adulte: { nom: 'Adulte', choix: 4, temps: 1, points: { 1: [2], 2: [3], 3: [4] }, finale: [2, 3, 3, 4], mystere: [1, 2, 2, 3, 3] },
};
// ans = âge utilisé pour choisir les questions qui visent une génération
export const AGES = {
  a9:  { nom: 'Moins de 10 ans', ans: 8, profil: 'petit' },
  a12: { nom: '10 à 12 ans', ans: 11, profil: 'enfant' },
  a17: { nom: '13 à 17 ans', ans: 15, profil: 'ado' },
  a39: { nom: '18 à 39 ans', ans: 30, profil: 'adulte' },
  a59: { nom: '40 à 59 ans', ans: 48, profil: 'adulte' },
  a99: { nom: '60 ans et plus', ans: 65, profil: 'adulte' },
};
// Avance laissée aux enfants au buzzer quand des adultes jouent aussi (millisecondes)
export const AVANCE_ENFANT = 2000;

// Décale d'un cran le niveau de toutes les questions.
export const DIFFICULTES = {
  facile:  { nom: 'Tranquille', decalage: -1 },
  mixte:   { nom: 'Équilibré', decalage: 0 },
  costaud: { nom: 'Costaud', decalage: 1 },
};

// Temps pour répondre, une fois la question lue et les réponses affichées (millisecondes)
export const RYTHMES = {
  pose:    { nom: 'Posé', detail: '30 s pour répondre', ms: 30000 },
  normal:  { nom: 'Normal', detail: '20 s', ms: 20000 },
  nerveux: { nom: 'Nerveux', detail: '12 s', ms: 12000 },
};

// Les cinq manches, dans l'ordre. minutes = durée visée ; une question commencée va au bout, et chacun joue le même nombre de tours.
export const MANCHES = [
  { id: 'echauffement', nom: 'L\'Échauffement', minutes: 4, regle: 'Une image floue ou un air de musique : buzzez dès que vous avez trouvé ! 1 point par bonne réponse. Si vous vous trompez, les autres peuvent encore buzzer.', regleSeul: 'Une image floue ou un air de musique : buzze dès que tu as trouvé ! 1 point par bonne réponse.' },
  { id: 'niveau', nom: 'Le Choix du niveau', minutes: 5, regle: 'Chacun son tour choisit une question à 1, 2 ou 3 points. Tout le monde répond : si le joueur se trompe, ceux qui ont trouvé prennent 1 point.', regleSeul: 'Choisis une question à 1, 2 ou 3 points. Plus elle rapporte, plus elle est difficile.' },
  { id: 'duel', nom: 'Le Duel de générations', minutes: 4, regle: 'Chaque camp interroge l\'autre sur son univers. 2 points par bonne réponse. Si personne ne trouve, les 2 points vont à celui qui a posé la question.', regleSeul: 'Des questions sur l\'univers des jeunes, puis sur celui des anciens. 2 points par bonne réponse.' },
  { id: 'mime', nom: 'Mime ou dessin', minutes: 3, regle: 'Un joueur fait deviner un mot, en le mimant ou en le dessinant sur son téléphone. Les autres crient leurs réponses ! 3 points, puis 2, puis 1 : plus c\'est rapide, plus ça rapporte, à lui et à celui qui trouve.', regleEquipes: 'Un joueur fait deviner un mot à son équipe, en le mimant ou en le dessinant sur son téléphone. 3 points, puis 2, puis 1 : plus c\'est rapide, plus ça rapporte, à lui et à celui qui trouve.', regleSeul: 'Tout seul, c\'est moi qui te fais deviner des images. 3 points, puis 2, puis 1 : plus tu es rapide, plus ça rapporte.' },
  { id: 'finale', nom: 'La Finale', minutes: 4, regle: 'Chacun son tour : 60 secondes pour donner un maximum de bonnes réponses. Les points sont doublés : 2 points à chaque fois !', regleSeul: '60 secondes pour donner un maximum de bonnes réponses. Les points sont doublés : 2 points à chaque fois !' },
];
// lot : consolation pour les autres quand le joueur rate sa question au Choix du niveau
export const POINTS = { echauffement: 1, lot: 1, duel: 2, finale: 2 };
export const JOUEURS_MAX = 6;

// Durées en millisecondes. Les autres étapes n'ont pas de chrono : on avance avec le bouton « Suivant ».
// mystere : le temps que met l'image à devenir nette. mot : temps pour faire deviner un mot (3 points au premier tiers, 2 au deuxième, 1 au dernier).
export const TEMPS = { mystere: 30000, reponseBuzz: 12000, revelation: 4000, mot: 45000, finale: 60000, eclair: 1100 };
// Longueur maximale d'une question et d'une réponse en Finale, pour qu'on puisse les lire vite.
export const COURT = { question: 72, reponse: 24 };
export const FACONS = { mime: { nom: 'Mimer', icone: '🎭' }, dessin: { nom: 'Dessiner', icone: '✏️' } };
export const CRAYONS = ['#2b0f3d', '#e0342b', '#2467b3', '#1f8f4e'];

// Le dessin cherché est images/avatars/<id>.png, l'emoji sert en attendant.
export const AVATARS = {
  ours:       { nom: 'Ours', icone: '🐻' },
  lapin:      { nom: 'Lapin', icone: '🐰' },
  grenouille: { nom: 'Grenouille', icone: '🐸' },
  hibou:      { nom: 'Hibou', icone: '🦉' },
  herisson:   { nom: 'Hérisson', icone: '🦔' },
  panda:      { nom: 'Panda', icone: '🐼' },
  chat:       { nom: 'Chat', icone: '🐱' },
  loutre:     { nom: 'Loutre', icone: '🦦' },
  chien:      { nom: 'Chien', icone: '🐶' },
  cochon:     { nom: 'Cochon', icone: '🐷' },
};

export const EQUIPES = [{ nom: 'Les Oranges', couleur: '#ff8a2b' }, { nom: 'Les Turquoises', couleur: '#25c7b7' }];

// Vannes proposées sur les téléphones contre le dernier du classement. {nom} est remplacé par son nom à l'écran, et par son animal dans la bouche du renard.
export const VANNES = [
  '{nom}, même une moule a de meilleurs réflexes.', '{nom} joue les yeux fermés, ou c\'est une stratégie ?', 'Quelqu\'un peut réveiller {nom} ?',
  '{nom}, le buzzer, c\'est le gros bouton rouge.', 'Mon grille-pain a un meilleur score que {nom}.', '{nom} a révisé... pour le quiz de l\'année prochaine.',
  'On applaudit {nom}, qui est venu avec son plus beau zéro pointé.', '{nom}, ton cerveau est en mode avion.', '{nom} répond comme une huître fait du vélo.',
  'Si {nom} était un GPS, on serait dans un lac.', '{nom}, tu veux les questions de maternelle ?', 'Courage {nom}, il y a aussi un lot pour les plantes vertes.',
];
// Réponses proposées à celui qui se fait vanner.
export const RIPOSTES = ['Je vous laisse de l\'avance, par politesse.', 'Riez, riez. En finale, les points sont doublés.', 'C\'est une tactique. Vous ne pouvez pas comprendre.', 'Mon buzzer est cassé, voilà tout.', 'Je me vengerai au goûter.', 'Le dernier sera le premier. C\'est écrit quelque part.'];
export const VANNES_PAR_PAUSE = 2, TOMATES_PAR_PAUSE = 6;
// Gage tiré au sort pour le dernier à la fin de la partie.
export const GAGES = ['imite la poule qui vient de pondre', 'sert à boire à tout le monde', 'dit un compliment sincère à chaque vainqueur', 'parle comme un pirate pendant cinq minutes', 'fait la danse de la loutre', 'chante le refrain de son choix, avec la chorégraphie', 'tient un discours de remerciement comme aux Oscars', 'miaule à chaque fois qu\'on dit son nom, jusqu\'à la prochaine partie'];

// Ce que dit le renard. {nom} devient l'animal du joueur : « le Panda », « la Loutre »... Une phrase changée ici perd son enregistrement (voir LISEZMOI.md).
export const REPLIQUES = {
  lobby: ['Bienvenue ! Je suis votre animateur. Un renard. Pas un chat.', 'Scannez le code, je ne mords pas. Je ne griffe pas non plus : je suis un RENARD.', 'Quelqu\'un a dit « minou » ? J\'ai très bien entendu.'],
  intro: ['Nouvelle manche ! Et non, je ne ronronne pas.', 'On passe à la suite. Oreilles pointues, queue touffue : renard.', 'Accrochez-vous à vos pupitres !'],
  question: ['Écoutez bien...', 'Attention, celle-ci a du poil.', 'Concentration !', 'Top !'],
  image: ['Qu\'est-ce que c\'est que ce flou ?', 'Nettoyez vos lunettes, ça ne changera rien.', 'Image mystère !'],
  air: ['Ouvrez grand les oreilles. Les miennes sont pointues.', 'Quel est cet air ?', 'Blind test !'],
  niveau: ['Un, deux ou trois points, {nom} ?', '{nom}, tu joues la prudence ou la gloire ?', '{nom}, un petit effort : vise les trois points.'],
  duel: ['{nom}, choisis ta question la plus vicieuse.', '{nom}, fais-leur mal.', 'À {nom} de piéger le camp d\'en face.'],
  mot: ['{nom}, regarde ton mot. Et personne ne regarde son téléphone !', '{nom} entre en scène.'],
  devine: ['Criez, c\'est permis !', 'J\'ai déjà trouvé. Mais je suis un renard.', 'Allez, plus fort !'],
  pret: ['{nom}, une minute pour entrer dans la légende.', 'Respire, {nom}. Je lance le chrono quand tu veux.', 'Les autres, on ne souffle pas !'],
  bien: ['Joli ! Même un renard applaudit.', 'Bravo ! Ça mérite un poulet.', 'Quelle truffe !'],
  rate: ['Aïe. Même un chat aurait trouvé. Et je ne les aime pas beaucoup.', 'Personne ? Vraiment personne ?', 'Je préfère ne pas commenter.'],
  faux: ['{nom} a buzzé avant d\'allumer son cerveau.', 'Non, {nom}. Mais quelle assurance !', 'Raté, {nom} ! Le doigt est rapide, le reste suit.', '{nom} vient d\'inventer une réponse. Bel effort.'],
  dernier: ['{nom} ferme la marche. Quelqu\'un a une vanne ?', 'Et en dernière place : {nom} ! Allez-y, défoulez-vous.', '{nom}, je t\'ai gardé une place près du radiateur. Des commentaires, les autres ?'],
  scores: ['Voyons qui a la queue la plus touffue...', 'Les comptes sont bons.', 'Rien n\'est joué !'],
  fin: ['Quel match ! Et maintenant, appelez-moi un taxi. Pas un panier.'],
};
