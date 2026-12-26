// Tous les réglages du jeu sont ici : tu peux changer les nombres et les textes sans toucher au reste.

export const TITRE = 'Le Grand Quiz du Renard';

export const THEMES = {
  animaux:    { nom: 'Animaux', icone: '🐾' },
  espace:     { nom: 'Espace et sciences', icone: '🚀' },
  geographie: { nom: 'Géographie', icone: '🌍' },
  histoire:   { nom: 'Histoire', icone: '🏰' },
  ecrans:     { nom: 'Films et séries', icone: '🎬' },
  musique:    { nom: 'Musique', icone: '🎸' },
  jeuxvideo:  { nom: 'Jeux vidéo', icone: '🎮' },
  bd:         { nom: 'BD, mangas, dessins animés', icone: '💥' },
  livres:     { nom: 'Livres et contes', icone: '📚' },
  cuisine:    { nom: 'Cuisine', icone: '🍳' },
  sport:      { nom: 'Sport', icone: '🏅' },
  langue:     { nom: 'Mots et expressions', icone: '💬' },
};

// choix = nombre de réponses proposées ; temps = multiplicateur ; points = multiplicateur ;
// niveaux = difficultés des questions personnelles (manche La Mise)
export const PROFILS = {
  enfant: { nom: 'Enfant', detail: '3 réponses au choix, plus de temps, un peu d\'avance au buzzer', choix: 3, temps: 1.4, points: 1, niveaux: [1, 1, 2], retardBuzz: 0 },
  adulte: { nom: 'Adulte', detail: '4 réponses au choix', choix: 4, temps: 1, points: 1, niveaux: [2, 2, 3], retardBuzz: 0 },
  expert: { nom: 'Expert', detail: '4 réponses, moins de temps, 25 % de points en plus', choix: 4, temps: 0.65, points: 1.25, niveaux: [3, 3, 2], retardBuzz: 0 },
};
// Avance laissée aux enfants au buzzer quand des adultes jouent aussi (millisecondes)
export const AVANCE_ENFANT = 1500;

export const DIFFICULTES = {
  facile:  { nom: 'Tranquille', niveaux: [1, 1, 1, 2] },
  mixte:   { nom: 'Équilibré', niveaux: [1, 2, 2] },
  costaud: { nom: 'Costaud', niveaux: [2, 3, 3] },
};

export const LONGUEURS = {
  courte:  { nom: 'Courte (10 min)', q: [3, 3, 2, 3] },
  normale: { nom: 'Normale (15 à 20 min)', q: [5, 5, 4, 5] },
  longue:  { nom: 'Longue (25 à 30 min)', q: [8, 8, 6, 8] },
};

export const MANCHES = [
  { id: 'echauffement', nom: 'L\'Échauffement', type: 'tous',   coef: 1, regle: 'Tout le monde répond. Plus tu es rapide, plus tu marques.' },
  { id: 'buzzer',       nom: 'Le Buzzer',       type: 'buzz',   coef: 1, regle: 'Le premier qui buzze répond. Une erreur coûte 100 points.' },
  { id: 'mise',         nom: 'La Mise',         type: 'mise',   coef: 1, regle: 'Tu vois le thème, tu paries, puis tu réponds à une question de ton niveau.' },
  { id: 'finale',       nom: 'La Finale',       type: 'tous',   coef: 2, regle: 'Les points comptent double. Les derniers reçoivent un coup de pouce.' },
];

export const POINTS = { base: 100, vitesse: 100, buzz: 200, erreurBuzz: 100, vol: 150 };
export const MISES = [50, 100, 250, 'tapis'];
export const MAIN_MAX = 4;
export const JOUEURS_MAX = 6;

// Durées en millisecondes
export const TEMPS = { intro: 6500, cartes: 11000, mise: 12000, question: 20000, buzz: 15000, reponseBuzz: 9000, solution: 6000, scores: 8000, vannes: 18000, reaction: 5000 };

// quand : 'cartes' = avant la question, 'contre' = seulement en réponse à une attaque
export const CARTES = {
  encre:    { nom: 'Encre',     type: 'attaque', icone: '🦑', effet: 'Des taches cachent ses réponses.', subi: 'Des taches cachent tes réponses : frotte !', poids: 3 },
  melange:  { nom: 'Mélange',   type: 'attaque', icone: '🌀', effet: 'Ses réponses changent de place.', subi: 'Tes réponses vont changer de place.', poids: 3 },
  chrono:   { nom: 'Chrono',    type: 'attaque', icone: '⏱️', effet: 'Son temps est divisé par deux.', subi: 'Ton temps est divisé par deux.', poids: 3 },
  gel:      { nom: 'Gel',       type: 'attaque', icone: '🧊', effet: 'Son téléphone gèle 3 secondes.', subi: 'Ton téléphone gèle 3 secondes.', poids: 3 },
  vol:      { nom: 'Vol',       type: 'attaque', icone: '🧤', effet: 'Tu lui voles 150 points.', subi: 'On te vole 150 points.', poids: 2 },
  bouclier: { nom: 'Bouclier',  type: 'defense', icone: '🛡️', effet: 'Annule une attaque.', poids: 3 },
  miroir:   { nom: 'Miroir',    type: 'defense', icone: '🪞', effet: 'Renvoie l\'attaque.', poids: 2 },
  moitie:   { nom: '50/50',     type: 'joker',   icone: '✂️', effet: 'Retire des mauvaises réponses : il en reste deux.', poids: 3 },
  double:   { nom: 'Double',    type: 'joker',   icone: '✨', effet: 'Tes gains sont doublés.', poids: 3 },
  theme:    { nom: 'Zapping',   type: 'joker',   icone: '📺', effet: 'Tu choisis le prochain thème.', poids: 2 },
};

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
};

export const EQUIPES = [{ nom: 'Les Oranges', couleur: '#ff8a2b' }, { nom: 'Les Turquoises', couleur: '#25c7b7' }];

// Vannes proposées sur les téléphones contre le dernier du classement. {nom} est remplacé par son nom.
export const VANNES = [
  '{nom}, même une moule a de meilleurs réflexes.', '{nom} joue les yeux fermés, ou c\'est une stratégie ?', 'Quelqu\'un peut réveiller {nom} ?',
  '{nom}, le buzzer, c\'est le gros bouton rouge.', 'Mon grille-pain a un meilleur score que {nom}.', '{nom} a révisé... pour le quiz de l\'année prochaine.',
  'On applaudit {nom}, qui est venu avec son plus beau zéro pointé.', '{nom}, ton cerveau est en mode avion.', '{nom} répond comme une huître fait du vélo.',
  'Si {nom} était un GPS, on serait dans un lac.', '{nom}, tu veux les questions de maternelle ?', 'Courage {nom}, il y a aussi un lot pour les plantes vertes.',
];
// Réponses proposées à celui qui se fait vanner.
export const RIPOSTES = ['Je vous laisse de l\'avance, par politesse.', 'Riez, riez. La finale compte double.', 'C\'est une tactique. Vous ne pouvez pas comprendre.', 'Mon buzzer est cassé, voilà tout.', 'Je me vengerai au goûter.', 'Le dernier sera le premier. C\'est écrit quelque part.'];
export const VANNES_PAR_PAUSE = 2, TOMATES_PAR_PAUSE = 6;
// Gage tiré au sort pour le dernier à la fin de la partie.
export const GAGES = ['imite la poule qui vient de pondre', 'sert à boire à tout le monde', 'dit un compliment sincère à chaque vainqueur', 'parle comme un pirate pendant cinq minutes', 'fait la danse de la loutre', 'chante le refrain de son choix, avec la chorégraphie', 'tient un discours de remerciement comme aux Oscars', 'miaule à chaque fois qu\'on dit son nom, jusqu\'à la prochaine partie'];

export const REPLIQUES = {
  lobby: ['Bienvenue ! Je suis votre animateur. Un renard. Pas un chat.', 'Scannez le code, je ne mords pas. Je ne griffe pas non plus : je suis un RENARD.', 'Quelqu\'un a dit « minou » ? J\'ai très bien entendu.'],
  intro: ['Nouvelle manche ! Et non, je ne ronronne pas.', 'On passe à la suite. Oreilles pointues, queue touffue : renard.', 'Accrochez-vous à vos pupitres !'],
  cartes: ['À vos cartes ! Les coups bas sont autorisés.', 'Une petite crasse avant la question ?', 'C\'est le moment d\'être rusé comme moi.'],
  mise: ['Combien pariez-vous ? Soyez fous, ce ne sont pas mes points.', 'Faites vos jeux !'],
  question: ['Écoutez bien...', 'Attention, celle-ci a du poil.', 'Concentration !', 'Top !'],
  bien: ['Joli ! Même un renard applaudit.', 'Bravo ! Ça mérite un poulet.', 'Quelle truffe !'],
  rate: ['Aïe. Même un chat aurait trouvé. Et je ne les aime pas beaucoup.', 'Personne ? Vraiment personne ?', 'Je préfère ne pas commenter.'],
  faux: ['{nom} a buzzé avant d\'allumer son cerveau.', 'Non, {nom}. Mais quelle assurance !', 'Raté, {nom} ! Le doigt est rapide, le reste suit.', '{nom} vient d\'inventer une réponse. Bel effort.'],
  dernier: ['{nom} ferme la marche. Quelqu\'un a une vanne ?', 'Et bon dernier : {nom} ! Allez-y, défoulez-vous.', '{nom}, je t\'ai gardé une place près du radiateur. Des commentaires, les autres ?'],
  scores: ['Voyons qui a la queue la plus touffue...', 'Les comptes sont bons.', 'Rien n\'est joué !'],
  fin: ['Quel match ! Et maintenant, appelez-moi un taxi. Pas un panier.'],
};
