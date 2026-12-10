/** Traditional African proverbs, one revealed with each solved puzzle. */
export interface Proverb {
  /** People or place the saying comes from. */
  origin: { en: string; fr: string; es: string; de: string };
  /** The saying in its own language, where it is commonly quoted that way. */
  original?: string;
  text: { en: string; fr: string; es: string; de: string };
}

const yoruba = { en: 'Yoruba', fr: 'Yoruba', es: 'Yoruba', de: 'Yoruba' };
const igbo = { en: 'Igbo', fr: 'Igbo', es: 'Igbo', de: 'Igbo' };
const hausa = { en: 'Hausa', fr: 'Haoussa', es: 'Hausa', de: 'Hausa' };
const akan = { en: 'Akan, Ghana', fr: 'Akan, Ghana', es: 'Akan, Ghana', de: 'Akan, Ghana' };
const africa = { en: 'African proverb', fr: 'Proverbe africain', es: 'Proverbio africano', de: 'Afrikanisches Sprichwort' };

export const PROVERBS: Proverb[] = [
  {
    origin: yoruba,
    original: 'Ìwà l’ẹwà',
    text: { en: 'Character is beauty.', fr: 'Le caractère, c’est la beauté.', es: 'El carácter es la belleza.', de: 'Charakter ist Schönheit.' },
  },
  {
    origin: igbo,
    original: 'Onye aghana nwanne ya',
    text: {
      en: 'Do not leave your brother or sister behind.',
      fr: 'N’abandonne pas ton frère ou ta sœur.',
      es: 'No abandones a tu hermano ni a tu hermana.',
      de: 'Lass deinen Bruder oder deine Schwester nicht zurück.',
    },
  },
  {
    origin: hausa,
    original: 'Sannu sannu, bā ta hana zuwa',
    text: {
      en: 'Slowly, slowly does not stop you from arriving.',
      fr: 'Doucement, doucement n’empêche pas d’arriver.',
      es: 'Despacio, despacio no impide llegar.',
      de: 'Langsam, langsam hält dich nicht vom Ankommen ab.',
    },
  },
  {
    origin: africa,
    text: {
      en: 'If you want to go fast, go alone. If you want to go far, go together.',
      fr: 'Seul on va plus vite, ensemble on va plus loin.',
      es: 'Si quieres ir rápido, ve solo. Si quieres llegar lejos, ve acompañado.',
      de: 'Wenn du schnell gehen willst, geh allein. Wenn du weit gehen willst, geh gemeinsam.',
    },
  },
  {
    origin: igbo,
    text: {
      en: 'It takes a village to raise a child.',
      fr: 'Il faut tout un village pour élever un enfant.',
      es: 'Hace falta una aldea entera para criar a un niño.',
      de: 'Es braucht ein ganzes Dorf, um ein Kind großzuziehen.',
    },
  },
  {
    origin: akan,
    text: {
      en: 'Wisdom is like a baobab tree: no one person can embrace it.',
      fr: 'La sagesse est comme un baobab : une seule personne ne peut l’embrasser.',
      es: 'La sabiduría es como un baobab: nadie puede abrazarla solo.',
      de: 'Weisheit ist wie ein Affenbrotbaum: Niemand kann ihn allein umarmen.',
    },
  },
  {
    origin: africa,
    text: {
      en: 'However long the night, the dawn will break.',
      fr: 'Si longue que soit la nuit, le jour finit par se lever.',
      es: 'Por larga que sea la noche, el amanecer llegará.',
      de: 'Wie lang die Nacht auch ist, der Morgen bricht an.',
    },
  },
  {
    origin: africa,
    text: {
      en: 'Little by little, the bird builds its nest.',
      fr: 'Petit à petit, l’oiseau fait son nid.',
      es: 'Poco a poco, el pájaro construye su nido.',
      de: 'Nach und nach baut der Vogel sein Nest.',
    },
  },
  {
    origin: { en: 'Congo', fr: 'Congo', es: 'Congo', de: 'Kongo' },
    text: {
      en: 'A single bracelet does not jingle.',
      fr: 'Un seul bracelet ne tinte pas.',
      es: 'Una sola pulsera no tintinea.',
      de: 'Ein einzelner Armreif klingelt nicht.',
    },
  },
  {
    origin: { en: 'Ethiopia', fr: 'Éthiopie', es: 'Etiopía', de: 'Äthiopien' },
    text: {
      en: 'When spider webs unite, they can tie up a lion.',
      fr: 'Quand les toiles d’araignée s’unissent, elles peuvent ligoter un lion.',
      es: 'Cuando las telarañas se unen, pueden atar a un león.',
      de: 'Wenn sich Spinnennetze vereinen, können sie einen Löwen fesseln.',
    },
  },
  {
    origin: { en: 'Cameroon', fr: 'Cameroun', es: 'Camerún', de: 'Kamerun' },
    text: {
      en: 'Rain does not fall on one roof alone.',
      fr: 'La pluie ne tombe pas sur un seul toit.',
      es: 'La lluvia no cae sobre un solo tejado.',
      de: 'Der Regen fällt nicht nur auf ein Dach.',
    },
  },
  {
    origin: { en: 'Zimbabwe', fr: 'Zimbabwe', es: 'Zimbabue', de: 'Simbabwe' },
    text: {
      en: 'The axe forgets, but the tree remembers.',
      fr: 'La hache oublie, mais l’arbre se souvient.',
      es: 'El hacha olvida, pero el árbol recuerda.',
      de: 'Die Axt vergisst, doch der Baum erinnert sich.',
    },
  },
  {
    origin: { en: 'Liberia', fr: 'Liberia', es: 'Liberia', de: 'Liberia' },
    text: {
      en: 'Do not look where you fell, but where you slipped.',
      fr: 'Ne regarde pas où tu es tombé, mais où tu as glissé.',
      es: 'No mires dónde caíste, sino dónde resbalaste.',
      de: 'Schau nicht, wo du hingefallen bist, sondern wo du ausgerutscht bist.',
    },
  },
  {
    origin: africa,
    text: {
      en: 'When the roots are deep, there is no reason to fear the wind.',
      fr: 'Quand les racines sont profondes, il n’y a pas de raison de craindre le vent.',
      es: 'Cuando las raíces son profundas, no hay por qué temer al viento.',
      de: 'Wenn die Wurzeln tief sind, gibt es keinen Grund, den Wind zu fürchten.',
    },
  },
  {
    origin: africa,
    text: {
      en: 'Smooth seas do not make skilful sailors.',
      fr: 'Une mer calme n’a jamais fait un bon marin.',
      es: 'El mar en calma no hace buenos marineros.',
      de: 'Ruhige See macht keine geschickten Seeleute.',
    },
  },
  {
    origin: africa,
    text: {
      en: 'A roaring lion kills no game.',
      fr: 'Le lion qui rugit ne tue pas de gibier.',
      es: 'El león que ruge no caza ninguna presa.',
      de: 'Ein brüllender Löwe erlegt keine Beute.',
    },
  },
  {
    origin: africa,
    text: {
      en: 'The sun does not forget a village just because it is small.',
      fr: 'Le soleil n’oublie pas un village parce qu’il est petit.',
      es: 'El sol no olvida una aldea solo porque sea pequeña.',
      de: 'Die Sonne vergisst ein Dorf nicht, nur weil es klein ist.',
    },
  },
  {
    origin: africa,
    text: {
      en: 'Until the lion learns to write, tales of the hunt will praise the hunter.',
      fr: 'Tant que le lion n’aura pas appris à écrire, les récits de chasse glorifieront le chasseur.',
      es: 'Hasta que el león aprenda a escribir, las historias de caza alabarán al cazador.',
      de: 'Solange der Löwe nicht schreiben lernt, preisen die Jagdgeschichten den Jäger.',
    },
  },
  {
    origin: africa,
    text: {
      en: 'A person who asks questions does not get lost.',
      fr: 'Celui qui pose des questions ne se perd pas.',
      es: 'Quien pregunta no se pierde.',
      de: 'Wer Fragen stellt, verirrt sich nicht.',
    },
  },
  {
    origin: yoruba,
    original: 'Ilé la ti ń kẹ́ṣọ̀ r’òde',
    text: {
      en: 'Good conduct is carried from home out into the world.',
      fr: 'La bonne conduite se porte de la maison vers le monde.',
      es: 'La buena conducta se lleva de casa al mundo.',
      de: 'Gutes Benehmen trägt man von zu Hause hinaus in die Welt.',
    },
  },
];

export type ProverbLanguage = keyof Proverb['text'];

/** The app language if the proverbs are written in it, otherwise English. */
export function proverbLanguage(language: string): ProverbLanguage {
  const short = language.slice(0, 2);
  return short === 'fr' || short === 'es' || short === 'de' ? short : 'en';
}
