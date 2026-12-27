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

// choix = nombre de réponses proposées ; temps = multiplicateur ; niveaux = difficultés des questions personnelles (0 très facile, 1 facile, 2 moyen, 3 difficile, 4 très difficile)
export const PROFILS = {
  petit:  { nom: 'Enfant', choix: 3, temps: 1.5, niveaux: [0, 0, 1] },
  enfant: { nom: 'Enfant', choix: 3, temps: 1.4, niveaux: [0, 1, 1] },
  ado:    { nom: 'Ado', choix: 4, temps: 1.15, niveaux: [1, 2, 2] },
  adulte: { nom: 'Adulte', choix: 4, temps: 1, niveaux: [3, 3, 4] },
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
// Option « J'aime le défi »
export const EXPERT = { temps: 0.65, points: 1.25, niveaux: [3, 4, 4] };
// Avance laissée aux enfants au buzzer quand des adultes jouent aussi (millisecondes)
export const AVANCE_ENFANT = 1500;

// Niveaux des questions communes, selon le plus jeune joueur : une question d'adulte ne doit pas laisser un enfant sur la touche.
export const DIFFICULTES = {
  facile:  { nom: 'Tranquille', niveaux: { petit: [0], enfant: [0, 0, 1], ado: [1, 1, 2], adulte: [2, 2, 3] } },
  mixte:   { nom: 'Équilibré', niveaux: { petit: [0, 0, 1], enfant: [0, 1, 1], ado: [1, 2, 2], adulte: [2, 3, 3, 4] } },
  costaud: { nom: 'Costaud', niveaux: { petit: [0, 1, 1], enfant: [1, 1, 2], ado: [2, 2, 3], adulte: [3, 4, 4] } },
};

// Nombre d'épreuves tirées au sort. La Finale s'ajoute toujours à la fin.
export const LONGUEURS = {
  courte:  { nom: 'Courte', detail: '2 épreuves', n: 2 },
  normale: { nom: 'Moyenne', detail: '4 épreuves', n: 4 },
  longue:  { nom: 'Longue', detail: '6 épreuves', n: 6 },
};

// Types de partie : la liste des épreuves parmi lesquelles le renard tire au sort.
export const TYPES = {
  surprise: { nom: 'Surprise', detail: 'toutes les épreuves', epreuves: ['echauffement', 'buzzer', 'mise', 'vote', 'gril', 'antenne'] },
  famille:  { nom: 'Famille', detail: 'sans buzzer ni pari', epreuves: ['echauffement', 'vote', 'antenne', 'gril'] },
  nerfs:    { nom: 'Nerfs d\'acier', detail: 'buzzer, paris et question solo', epreuves: ['buzzer', 'mise', 'gril'] },
};

// Temps pour répondre, une fois la question lue et les réponses affichées (millisecondes)
export const RYTHMES = {
  pose:    { nom: 'Posé', detail: '30 s pour répondre', ms: 30000 },
  normal:  { nom: 'Normal', detail: '20 s', ms: 20000 },
  nerveux: { nom: 'Nerveux', detail: '12 s', ms: 12000 },
};

// q = nombre de questions (« joueurs » = une par joueur) ; min = nombre de joueurs minimum
// theme : « vote » (tout le monde), « joueur » (chacun son tour choisit), « gril » (les autres l'imposent)
export const MANCHES = [
  { id: 'echauffement', nom: 'L\'Échauffement', type: 'tous', q: 3, coef: 1, regle: 'Tout le monde répond. Une bonne réponse rapporte 100 points, rapide ou pas.' },
  { id: 'buzzer', nom: 'Le Buzzer', type: 'buzz', q: 3, coef: 1, regle: 'Buzzez avant de voir les réponses, si vous osez : 400 points si c\'est juste, mais 300 points et une carte en moins si c\'est faux ! Sinon, attendez les réponses : 200 points, ou 100 de moins.' },
  { id: 'mise', nom: 'La Mise', type: 'mise', q: 3, coef: 1, regle: 'Tu vois le thème et tu paries des points. Ensuite, chacun répond à une question de son niveau.' },
  { id: 'vote', nom: 'Le Grand Vote', type: 'tous', theme: 'vote', q: 3, coef: 1, min: 2, regle: 'Votez pour le thème sur vos téléphones. Le thème gagnant est pour tout le monde. Bonne réponse : 100 points.' },
  { id: 'antenne', nom: 'À toi l\'antenne', type: 'tous', theme: 'joueur', q: 'joueurs', coef: 1, regle: 'Chacun son tour choisit le thème, et tout le monde répond. Bonne réponse : 100 points.' },
  { id: 'gril', nom: 'Sur le gril', type: 'gril', theme: 'gril', q: 'joueurs', coef: 1, min: 2, regle: 'Un joueur passe seul sur le gril, et les autres votent pour lui imposer un thème. S\'il trouve : 300 points. S\'il rate, ceux qui ont voté pour ce thème gagnent 100 points.' },
];
export const FINALE = { id: 'finale', nom: 'La Finale', type: 'tous', q: 4, coef: 2, regle: 'Tout le monde répond, et les points comptent double. Les derniers reçoivent une carte Double.' };

// vitesse : prime maximale pour une réponse rapide (0 = seule la bonne réponse compte)
// risque : buzz à l'aveugle, avant de voir les réponses (une erreur coûte aussi une carte)
export const POINTS = { base: 100, vitesse: 0, buzz: 200, erreurBuzz: 100, risque: 400, erreurRisque: 300, vol: 150, gril: 300, piege: 100, oeil: 150, erreurOeil: 100 };
export const MISES = [50, 100, 250, 'tapis'];
export const MAIN_MAX = 4;
export const JOUEURS_MAX = 6;

// Durées en millisecondes. Les autres étapes n'ont pas de chrono : on avance avec le bouton « Suivant ».
export const TEMPS = { decompte: 3000, risque: 15000, devoile: 5000, buzz: 20000, reponseBuzz: 15000, revelation: 4000, verdict: 4000 };
export const CARTES_DEPART = 2;

// attaque et joker : avant la question. defense : en réponse à une attaque. eclair : à l'instant où la carte peut servir.
// solo : la carte existe aussi quand on joue seul.
export const CARTES = {
  encre:    { nom: 'Encre',     type: 'attaque', icone: '🦑', effet: 'De l\'encre cache ses boutons.', subi: 'De l\'encre cache tes boutons : frotte pour les retrouver !', poids: 3 },
  melange:  { nom: 'Mélange',   type: 'attaque', icone: '🌀', effet: 'Ses boutons changent de place.', subi: 'Tes boutons vont changer de place : fie-toi aux lettres.', poids: 3 },
  chrono:   { nom: 'Chrono',    type: 'attaque', icone: '⏱️', effet: 'Son temps est divisé par deux.', subi: 'Ton temps est divisé par deux.', poids: 3 },
  gel:      { nom: 'Gel',       type: 'attaque', icone: '🧊', effet: 'Son téléphone gèle 5 secondes.', subi: 'Ton téléphone gèlera 5 secondes.', poids: 3 },
  vol:      { nom: 'Vol',       type: 'attaque', icone: '🧤', effet: 'Tu lui voles 150 points.', subi: 'On te vole 150 points.', poids: 2 },
  bouclier: { nom: 'Bouclier',  type: 'defense', icone: '🛡️', effet: 'Annule une attaque.', poids: 3 },
  miroir:   { nom: 'Miroir',    type: 'defense', icone: '🪞', effet: 'Renvoie l\'attaque.', poids: 2 },
  moitie:   { nom: '50/50',     type: 'joker',   icone: '✂️', effet: 'Il ne te reste que deux réponses possibles.', poids: 3 },
  double:   { nom: 'Double',    type: 'joker',   icone: '✨', effet: 'Tes points comptent double sur la question.', poids: 3 },
  theme:    { nom: 'Zapping',   type: 'joker',   icone: '📺', effet: 'Tu choisis le prochain thème.', poids: 2 },
  copieur:   { nom: 'Copieur',      type: 'eclair', icone: '🐒', effet: 'Tu vois ce qu\'un autre a répondu.', poids: 2 },
  oeil:      { nom: 'Mauvais œil',  type: 'eclair', icone: '🧿', effet: 'Parie qu\'il va se tromper : +150 ou -100.', poids: 2 },
  racket:    { nom: 'Racket',       type: 'eclair', icone: '💰', effet: 'Prends la moitié du plus gros gain.', poids: 2 },
  assurance: { nom: 'Assurance',    type: 'eclair', icone: '🪂', effet: 'Récupère les points que tu viens de perdre.', poids: 2, solo: true },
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
  chien:      { nom: 'Chien', icone: '🐶' },
  cochon:     { nom: 'Cochon', icone: '🐷' },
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
  cartes: ['Choisissez une carte, ou gardez-la. On a tout notre temps.', 'Une petite crasse avant la question ?', 'C\'est le moment d\'être rusé comme moi.'],
  tuto: ['Un mot sur les cartes. Les rouges attaquent un adversaire. Les bleues te protègent quand on t\'attaque. Les jaunes t\'aident. On les choisit sur son téléphone, avant chaque question. Et les violettes sont des éclairs : quand l\'une d\'elles peut servir, elle s\'allume sur ton téléphone. À toi de dégainer !'],
  tutoSeul: ['Un mot sur les cartes. Les jaunes t\'aident. Tu les choisis avant chaque question. La violette s\'allume quand elle peut servir.'],
  mise: ['Combien pariez-vous ? Soyez fous, ce ne sont pas mes points.', 'Faites vos jeux !'],
  question: ['Écoutez bien...', 'Attention, celle-ci a du poil.', 'Concentration !', 'Top !'],
  risque: ['Qui ose buzzer sans voir les réponses ?', 'Quatre cents points pour les inconscients. Quelqu\'un ?', 'Alors, on est joueur ou on est un chat ?'],
  bien: ['Joli ! Même un renard applaudit.', 'Bravo ! Ça mérite un poulet.', 'Quelle truffe !'],
  rate: ['Aïe. Même un chat aurait trouvé. Et je ne les aime pas beaucoup.', 'Personne ? Vraiment personne ?', 'Je préfère ne pas commenter.'],
  faux: ['{nom} a buzzé avant d\'allumer son cerveau.', 'Non, {nom}. Mais quelle assurance !', 'Raté, {nom} ! Le doigt est rapide, le reste suit.', '{nom} vient d\'inventer une réponse. Bel effort.'],
  dernier: ['{nom} ferme la marche. Quelqu\'un a une vanne ?', 'Et bon dernier : {nom} ! Allez-y, défoulez-vous.', '{nom}, je t\'ai gardé une place près du radiateur. Des commentaires, les autres ?'],
  scores: ['Voyons qui a la queue la plus touffue...', 'Les comptes sont bons.', 'Rien n\'est joué !'],
  fin: ['Quel match ! Et maintenant, appelez-moi un taxi. Pas un panier.'],
};
