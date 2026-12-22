// All the words of the game. Cold, short, descriptive. Nothing is explained.

export const TITLE = 'The Veil';

export const FIRST = 'L’œil vous voit.';

export const VOID = {
  ask: 'Voulez-vous regarder dans le vide ?',
  yes: 'Oui',
  no: 'Non',
  won: 'Le vide vous regarde en retour.',
  lost: 'Une présence rôde mais ne vous voit pas.',
  spent: 'Aucune sensation.',
  refused: 'Vous préférez détourner le regard.',
};

// The page. Every death uncovers one fragment. The last word never appears.
export const PAGE = [
  'J’ai recopié', 'la phrase', 'sans la lire.',
  'Au matin', 'la ville', 'grattait', 'à ma porte.',
  'Depuis,', 'je descends.',
  'Chaque fois', 'quelqu’un m’attend,', 'il porte', 'mes mains.',
  'Il ne faut pas', 'lui dire',
];
// Order in which the fragments come out of the ink.
export const PAGE_ORDER = [5, 12, 8, 4, 10, 3, 2, 9, 6, 1, 7, 11, 14, 0, 13];

export const UI = {
  open: 'Ouvrir l’œil',
  again: 'Encore',
  take: 'Prendre',
  leave: 'Laisser',
  look: 'Regarder',
  turn: 'Détourner',
  sound: 'Son',
  silence: 'Silence',
  hands: 'Il tient quelque chose dans chaque main.',
  hand: 'Dans la paume, quelque chose.',
  unknown: 'Vous ne savez pas encore.',
  rotate: 'Tenez-le debout.',
};

// First steps only.
export const HINTS = {
  move: 'Avancez.',
  trace: 'Tracez le coup.',
  back: 'Puis de l’autre côté.',
  parry: 'Quand il frappe, deux touches à gauche.',
  swipe: 'Balayez à gauche pour vous dérober.',
  hold: 'Posez le doigt. Attendez. Tracez.',
};

// One line when a place opens, or none.
export const PLACES = {
  foret: [
    'Les oiseaux sont partis avant vous.',
    'Quelqu’un a gratté l’écorce, à hauteur d’homme.',
    'Le sentier est tassé. Beaucoup de pieds, dans un seul sens.',
    'Il n’y a pas de vent. Les feuilles bougent.',
    'On a laissé une lanterne. Elle est encore chaude.',
    'Un chien a été attaché là. La corde est neuve.',
  ],
  ruines: [
    'Le mur continue sous la brume.',
    'Une table est mise pour six.',
    'En bas, quelque chose marche au même pas que vous.',
    'Toutes les portes ont été fermées de l’extérieur.',
    'Ici, la pierre est usée par des genoux.',
    'Une cloche a sonné. Il n’y a pas de cloche.',
  ],
  cour: [
    'Ils se tenaient debout, tournés vers le même endroit.',
    'Les bannières sont propres.',
    'On vous a laissé la place.',
  ],
  feu: [
    'Le feu n’a pas besoin de bois.',
    'Quelqu’un vient de se lever.',
    'Vous dormez les yeux ouverts.',
    'Il y a deux bols.',
  ],
  silence: [
    'Rien.',
    'Vous êtes déjà passé ici.',
    'Elle n’a pas laissé de traces.',
  ],
};

// What the dead leave to the eye, sometimes, for two seconds.
export const REMAINS = {
  frais: [
    'Une alliance.',
    'Des clés. Une dizaine.',
    'Un dé à coudre.',
    'Il avait noué son tablier ce matin-là.',
    'De la farine, sous les ongles qui restent.',
    'Une dent de lait, dans un mouchoir.',
  ],
  frais_f: [
    'Un ruban, dans les cheveux.',
    'Elle avait les mains propres.',
    'Une alliance, au bout d’une ficelle.',
    'Un prénom brodé. Vous ne le lisez pas.',
  ],
  ancien: [
    'Un nom sur le col. Illisible.',
    'La main reste fermée.',
    'Il montait la garde.',
    'Les os sont tièdes.',
  ],
  abomination: [
    'Une page, sous la langue.',
    'Il tenait quelque chose. Cela le tient encore.',
  ],
  precedent: [
    'Vos mains.',
    'Il avait votre démarche.',
    'Il ne s’est pas défendu longtemps. Vous non plus.',
  ],
  noble: ['Sous le voile, personne.'],
};

export const WEAPONS = {
  epee: {
    name: 'Épée émoussée',
    line: 'Des entailles irrégulières, comme si elle avait frappé de la pierre.',
    truth: 'Seule la pointe se souvient.',
  },
  dague: {
    name: 'Dague rouillée',
    line: 'Le manche est usé par une main plus petite que la vôtre.',
    truth: 'Elle ne sait entrer que par le dos.',
  },
  lance: {
    name: 'Lance d’if',
    line: 'Trop longue pour être cachée. Quelqu’un l’attendait debout.',
    truth: 'Laissez-les venir.',
  },
  hache: {
    name: 'Hache de bûcheron',
    line: 'Le fer sent la résine, puis autre chose.',
    truth: 'Elle finit ce qu’elle a commencé.',
  },
  or: {
    name: 'Épée d’or noircie',
    line: 'Elle pèse moins qu’elle ne devrait.',
    truth: 'Elle répond. Elle ne commence jamais.',
  },
};

export const RELICS = {
  os_noir: {
    name: 'Os noir fendu',
    line: 'Un éclat friable. Aucune chaleur.',
    effect: 'Se brise à votre place, une fois.',
  },
  bague: {
    name: 'Bague d’os noir',
    line: 'Un cercle d’os, poli jusqu’à briller. Il est tiède contre votre peau, comme s’il respirait.',
    effect: 'Après une esquive juste, le coup suivant tranche.',
  },
  casque: {
    name: 'Casque cabossé',
    line: 'Le métal est creusé d’un impact profond. Vous imaginez la violence du coup.',
    effect: 'Dans chaque lieu, la première blessure ne compte pas.',
  },
  page: {
    name: 'Page noire consumée',
    line: 'Un parchemin effrité, sans encre visible. Sa surface terne semble aspirer la lumière.',
    effect: 'Vos coups critiques effacent ce qu’ils touchent.',
  },
  fiole: {
    name: 'Fiole trouble',
    line: 'Quelque chose s’y dépose, puis remonte.',
    effect: 'Les morts vous rendent plus de lumière.',
  },
  corde: {
    name: 'Corde de chanvre',
    line: 'Elle garde la forme du poignet qu’elle serrait.',
    effect: 'Ce qui est lourd pèse moins.',
  },
  aiguille: {
    name: 'Aiguille d’os',
    line: 'Elle a recousu autre chose que du tissu.',
    effect: 'Vos coups se suivent de plus près.',
  },
  dent: {
    name: 'Dent de lait',
    line: 'Quelqu’un l’avait gardée.',
    effect: 'Vous vous essoufflez moins vite.',
  },
  main: {
    name: 'Main sèche',
    line: 'Cinq doigts repliés sur une mèche. Elle brûle si on ne la regarde pas.',
    effect: 'Ceux que votre lumière découvre hésitent.',
  },
  cendre: {
    name: 'Cendre tiède',
    line: 'Elle ne refroidit pas.',
    effect: 'Vos coups critiques mettent le feu.',
  },
  clou: {
    name: 'Clou de fer',
    line: 'Il a déjà servi.',
    effect: 'Vos coups lourds clouent sur place.',
  },
  cloche: {
    name: 'Cloche sans battant',
    line: 'Vous êtes certain de l’avoir entendue.',
    effect: 'Quand on vous blesse, tout ce qui est proche chancelle.',
  },
  alliance: {
    name: 'Alliance',
    line: 'Gravée à l’intérieur. Le prénom est le vôtre.',
    effect: 'Vos gestes sont répétés.',
  },
  meche: {
    name: 'Mèche de cheveux blancs',
    line: 'Elle n’a pas d’odeur. Elle flotte un peu.',
    effect: 'On vous voit moins vite.',
  },
};

export const ENDING = {
  kneel: 'Il vous a reconnu.',
  hole: 'La pupille est ouverte.',
};
