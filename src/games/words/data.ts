import {
  Banknote,
  Book,
  Droplet,
  Hand,
  Heart,
  House,
  Store,
  Sun,
  Users,
  UtensilsCrossed,
  type LucideIcon,
} from 'lucide-react-native';

/**
 * The words the word games teach: Say It (pronunciation), Language Builder and the Word Orbs in
 * Danfo Run. Meanings live in i18n (`words.concept.*`, `words.twister.*`, `words.literal.*`) so
 * they read in the app's language; the words themselves are in the language being learned.
 */

export const WORD_LANGUAGES = ['en', 'yo', 'ig', 'ha', 'fr', 'es', 'de', 'ja'] as const;
export type WordLanguage = (typeof WORD_LANGUAGES)[number];

/** Native names, shown as-is whatever the app language. */
export const LANGUAGE_NAMES: Record<WordLanguage, string> = {
  en: 'English',
  yo: 'Yorùbá',
  ig: 'Igbo',
  ha: 'Hausa',
  fr: 'Français',
  es: 'Español',
  de: 'Deutsch',
  ja: '日本語',
};

export const STAGES = ['everyday', 'phrases', 'twisters'] as const;
export type Stage = (typeof STAGES)[number];

export const EVERYDAY = ['hello', 'thanks', 'water', 'food', 'house', 'friend', 'mother', 'father', 'money', 'market', 'sun', 'book'] as const;
export const PHRASES = ['howAreYou', 'whatsYourName', 'welcome', 'iLoveYou', 'iAmHungry', 'goodNight', 'thanksALot'] as const;
export type Concept = (typeof EVERYDAY)[number] | (typeof PHRASES)[number];

/** Pictures for the "picture to word" exercise. Concepts without a clear picture are left out of it. */
export const CONCEPT_ICONS: Partial<Record<Concept, LucideIcon>> = {
  hello: Hand,
  thanks: Heart,
  water: Droplet,
  food: UtensilsCrossed,
  house: House,
  friend: Users,
  money: Banknote,
  market: Store,
  sun: Sun,
  book: Book,
};

export interface WordEntry {
  /** As written in the language. */
  text: string;
  /** A sound-it-out hint in Latin letters, stressed syllable in capitals. */
  say: string;
  /** Other spellings a transcript may use, e.g. kana for Japanese. */
  also?: string[];
  /** Key into `words.literal.*` when the word-for-word meaning differs from the plain one. */
  literal?: string;
}

type Lexicon = Record<Concept, WordEntry>;

const w = (text: string, say: string, extra: Partial<WordEntry> = {}): WordEntry => ({ text, say, ...extra });

export const LEXICON: Record<WordLanguage, Lexicon> = {
  en: {
    hello: w('Hello', 'heh-LOH'),
    thanks: w('Thank you', 'THANK-yoo'),
    water: w('Water', 'WAW-ter'),
    food: w('Food', 'FOOD'),
    house: w('House', 'HOWSS'),
    friend: w('Friend', 'FREND'),
    mother: w('Mother', 'MUH-ther'),
    father: w('Father', 'FAH-ther'),
    money: w('Money', 'MUH-nee'),
    market: w('Market', 'MAR-kit'),
    sun: w('Sun', 'SUN'),
    book: w('Book', 'BUUK'),
    howAreYou: w('How are you?', 'how ar YOO'),
    whatsYourName: w('What is your name?', 'wot iz yor NAYM'),
    welcome: w('Welcome', 'WEL-kum'),
    iLoveYou: w('I love you', 'eye LUV yoo'),
    iAmHungry: w('I am hungry', 'eye am HUNG-gree'),
    goodNight: w('Good night', 'good NITE'),
    thanksALot: w('Thank you very much', 'THANK yoo VEH-ree MUCH'),
  },
  yo: {
    hello: w('Ẹ n lẹ́', 'eh n LEH'),
    thanks: w('Ẹ ṣé', 'eh SHEH'),
    water: w('Omi', 'oh-MEE'),
    food: w('Oúnjẹ', 'oh-OON-jeh'),
    house: w('Ilé', 'ee-LEH'),
    friend: w('Ọ̀rẹ́', 'aw-RAY'),
    mother: w('Ìyá', 'ee-YAH'),
    father: w('Bàbá', 'bah-BAH'),
    money: w('Owó', 'oh-WOH'),
    market: w('Ọjà', 'aw-JAH'),
    sun: w('Oòrùn', 'oh-OH-roon'),
    book: w('Ìwé', 'ee-WEH'),
    howAreYou: w('Ṣé dáadáa ni?', 'sheh DAH-dah nee', { literal: 'isItWell' }),
    whatsYourName: w('Kí ni orúkọ rẹ?', 'kee nee oh-ROO-kaw reh'),
    welcome: w('Ẹ káàbọ̀', 'eh KAH-baw', { literal: 'onArriving' }),
    iLoveYou: w('Mo nífẹ̀ẹ́ rẹ', 'moh nee-FEH reh', { literal: 'haveLove' }),
    iAmHungry: w('Ebi ń pa mí', 'eh-BEE n pah MEE', { literal: 'hungerKilling' }),
    goodNight: w('Ó dàárọ̀', 'oh DAH-raw', { literal: 'untilMorning' }),
    thanksALot: w('Ẹ ṣé púpọ̀', 'eh SHEH POO-paw'),
  },
  ig: {
    hello: w('Ndeewo', 'n-DEH-woh'),
    thanks: w('Daalụ', 'DAH-loo'),
    water: w('Mmiri', 'm-MEE-ree'),
    food: w('Nri', 'n-REE'),
    house: w('Ụlọ', 'OO-law'),
    friend: w('Enyi', 'eh-NYEE'),
    mother: w('Nne', 'n-NEH'),
    father: w('Nna', 'n-NAH'),
    money: w('Ego', 'eh-GOH'),
    market: w('Ahịa', 'ah-HYAH'),
    sun: w('Anyanwụ', 'ah-NYAH-nwoo'),
    book: w('Akwụkwọ', 'ah-KWOO-kwaw'),
    howAreYou: w('Kedu ka ị mere?', 'keh-DOO kah ee MEH-reh', { literal: 'howDidYouDo' }),
    whatsYourName: w('Gịnị bụ aha gị?', 'gee-NEE boo ah-HAH gee'),
    welcome: w('Nnọọ', 'n-NAW'),
    iLoveYou: w('A hụrụ m gị n’anya', 'ah HOO-roo m gee NAH-nyah', { literal: 'inMyEye', also: ["A huru m gi n'anya"] }),
    iAmHungry: w('Agụụ na-agụ m', 'ah-GOO nah-ah-GOO m', { literal: 'hungerHungers' }),
    goodNight: w('Ka chi fo', 'kah chee FOH', { literal: 'untilDawn' }),
    thanksALot: w('Daalụ nke ukwuu', 'DAH-loo n-keh oo-KWOO'),
  },
  ha: {
    hello: w('Sannu', 'SAN-noo'),
    thanks: w('Na gode', 'nah GOH-deh'),
    water: w('Ruwa', 'ROO-wah'),
    food: w('Abinci', 'ah-BIN-chee'),
    house: w('Gida', 'GEE-dah'),
    friend: w('Aboki', 'ah-BOH-kee'),
    mother: w('Uwa', 'OO-wah'),
    father: w('Uba', 'OO-bah'),
    money: w('Kuɗi', 'KOO-dee', { also: ['Kudi'] }),
    market: w('Kasuwa', 'kah-SOO-wah'),
    sun: w('Rana', 'RAH-nah'),
    book: w('Littafi', 'lit-TAH-fee'),
    howAreYou: w('Yaya kake?', 'YAH-yah KAH-keh', { literal: 'howAreYouMan' }),
    whatsYourName: w('Mene ne sunanka?', 'MEH-neh neh soo-NAN-kah'),
    welcome: w('Barka da zuwa', 'BAR-kah dah ZOO-wah', { literal: 'blessingOnComing' }),
    iLoveYou: w('Ina son ka', 'ee-NAH son kah', { literal: 'wantingYou' }),
    iAmHungry: w('Ina jin yunwa', 'ee-NAH jin YOON-wah', { literal: 'feelingHunger' }),
    goodNight: w('Sai da safe', 'sigh dah SAH-feh', { literal: 'untilMorning' }),
    thanksALot: w('Na gode sosai', 'nah GOH-deh soh-SIGH'),
  },
  fr: {
    hello: w('Bonjour', 'bon-ZHOOR'),
    thanks: w('Merci', 'mair-SEE'),
    water: w('Eau', 'OH'),
    food: w('Nourriture', 'noo-ree-TUR'),
    house: w('Maison', 'meh-ZON'),
    friend: w('Ami', 'ah-MEE'),
    mother: w('Mère', 'MAIR'),
    father: w('Père', 'PAIR'),
    money: w('Argent', 'ar-ZHAHN'),
    market: w('Marché', 'mar-SHAY'),
    sun: w('Soleil', 'soh-LAY'),
    book: w('Livre', 'LEEVR'),
    howAreYou: w('Comment ça va ?', 'koh-mahn sah VAH'),
    whatsYourName: w('Comment tu t’appelles ?', 'koh-mahn tu tah-PEL', { also: ["Comment tu t'appelles"] }),
    welcome: w('Bienvenue', 'byan-veh-NU'),
    iLoveYou: w('Je t’aime', 'zhuh TEM', { also: ["Je t'aime"] }),
    iAmHungry: w('J’ai faim', 'zhay FAN', { also: ["J'ai faim"] }),
    goodNight: w('Bonne nuit', 'bun NWEE'),
    thanksALot: w('Merci beaucoup', 'mair-SEE boh-KOO'),
  },
  es: {
    hello: w('Hola', 'OH-lah'),
    thanks: w('Gracias', 'GRAH-syahs'),
    water: w('Agua', 'AH-gwah'),
    food: w('Comida', 'koh-MEE-dah'),
    house: w('Casa', 'KAH-sah'),
    friend: w('Amigo', 'ah-MEE-goh'),
    mother: w('Madre', 'MAH-dreh'),
    father: w('Padre', 'PAH-dreh'),
    money: w('Dinero', 'dee-NEH-roh'),
    market: w('Mercado', 'mer-KAH-doh'),
    sun: w('Sol', 'SOHL'),
    book: w('Libro', 'LEE-broh'),
    howAreYou: w('¿Cómo estás?', 'KOH-moh es-TAHS'),
    whatsYourName: w('¿Cómo te llamas?', 'KOH-moh teh YAH-mahs'),
    welcome: w('Bienvenido', 'byen-veh-NEE-doh'),
    iLoveYou: w('Te quiero', 'teh KYEH-roh'),
    iAmHungry: w('Tengo hambre', 'TEN-goh AHM-breh', { literal: 'haveHunger' }),
    goodNight: w('Buenas noches', 'BWEH-nahs NOH-chehs'),
    thanksALot: w('Muchas gracias', 'MOO-chahs GRAH-syahs'),
  },
  de: {
    hello: w('Hallo', 'HAH-loh'),
    thanks: w('Danke', 'DAHN-kuh'),
    water: w('Wasser', 'VAH-ser'),
    food: w('Essen', 'ES-sen'),
    house: w('Haus', 'HOWS'),
    friend: w('Freund', 'FROYNT'),
    mother: w('Mutter', 'MOO-ter'),
    father: w('Vater', 'FAH-ter'),
    money: w('Geld', 'GELT'),
    market: w('Markt', 'MARKT'),
    sun: w('Sonne', 'ZON-nuh'),
    book: w('Buch', 'BOOKH'),
    howAreYou: w('Wie geht es dir?', 'vee GAYT es deer', { literal: 'howGoesIt' }),
    whatsYourName: w('Wie heißt du?', 'vee HYST doo'),
    welcome: w('Willkommen', 'vil-KOM-men'),
    iLoveYou: w('Ich liebe dich', 'ikh LEE-buh dikh'),
    iAmHungry: w('Ich habe Hunger', 'ikh HAH-buh HOONG-er', { literal: 'haveHunger' }),
    goodNight: w('Gute Nacht', 'GOO-tuh NAKHT'),
    thanksALot: w('Vielen Dank', 'FEE-len DAHNK'),
  },
  ja: {
    hello: w('こんにちは', 'kon-NEE-chee-wah', { also: ['konnichiwa'] }),
    thanks: w('ありがとう', 'ah-ree-GAH-toh', { also: ['arigatou'] }),
    water: w('水', 'MEE-zoo', { also: ['みず', 'mizu'] }),
    food: w('ご飯', 'GOH-hahn', { also: ['ごはん', 'gohan'] }),
    house: w('家', 'EE-eh', { also: ['いえ', 'ie'] }),
    friend: w('友達', 'toh-MOH-dah-chee', { also: ['ともだち', 'tomodachi'] }),
    mother: w('母', 'HAH-hah', { also: ['はは', 'haha'] }),
    father: w('父', 'CHEE-chee', { also: ['ちち', 'chichi'] }),
    money: w('お金', 'oh-KAH-neh', { also: ['おかね', 'okane'] }),
    market: w('市場', 'ee-CHEE-bah', { also: ['いちば', 'ichiba'] }),
    sun: w('太陽', 'TAI-yoh', { also: ['たいよう', 'taiyou'] }),
    book: w('本', 'HOHN', { also: ['ほん', 'hon'] }),
    howAreYou: w('お元気ですか', 'oh-GEN-kee DES-kah', { also: ['おげんきですか'], literal: 'areYouWell' }),
    whatsYourName: w('お名前は何ですか', 'oh-NAH-mah-eh wah NAHN des-kah', { also: ['おなまえはなんですか'] }),
    welcome: w('ようこそ', 'YOH-koh-soh'),
    iLoveYou: w('愛してる', 'ai-SHTEH-roo', { also: ['あいしてる'] }),
    iAmHungry: w('お腹が空いた', 'oh-NAH-kah gah SOO-ee-tah', { also: ['おなかがすいた'], literal: 'stomachEmpty' }),
    goodNight: w('おやすみなさい', 'oh-YAH-soo-mee-nah-sai', { literal: 'restWell' }),
    thanksALot: w('どうもありがとうございます', 'DOH-moh ah-ree-GAH-toh goh-ZAI-mas'),
  },
};

export interface Twister extends WordEntry {
  /** Key into `words.twister.*` for its meaning. */
  id: string;
}

const t = (id: string, text: string, say: string, also?: string[]): Twister => ({ id, text, say, ...(also ? { also } : {}) });

/** The hardest stage: tongue twisters, and tone drills for the tonal Nigerian languages. */
export const TWISTERS: Record<WordLanguage, Twister[]> = {
  en: [
    t('enSeashells', 'She sells seashells by the seashore', 'shee SELZ SEE-shelz by the SEE-shor'),
    t('enLorry', 'Red lorry, yellow lorry', 'RED LOR-ee, YEL-oh LOR-ee'),
    t('enUnique', 'Unique New York', 'yoo-NEEK noo YORK'),
  ],
  yo: [
    t('yoOko', 'Ọkọ, ọkọ̀, ọkọ́', 'aw-kaw (mid), aw-KAW (low), aw-KAW (high)'),
    t('yoMorning', 'Ẹ káàárọ̀, ṣé ẹ jí dáadáa?', 'eh KAH-raw, sheh eh JEE DAH-dah'),
    t('yoEat', 'Mo fẹ́ jẹ oúnjẹ', 'moh FEH jeh oh-OON-jeh'),
  ],
  ig: [
    t('igAkwa', 'Ákwá, àkwà, ákwà, àkwá', 'AH-KWAH, ah-kwah, AH-kwah, ah-KWAH'),
    t('igHello', 'Ndeewo, kedu ka ị mere?', 'n-DEH-woh, keh-DOO kah ee MEH-reh'),
    t('igEat', 'Achọrọ m iri nri', 'ah-CHAW-raw m ee-REE n-REE'),
  ],
  ha: [
    t('haWork', 'Sannu da aiki', 'SAN-noo dah AI-kee'),
    t('haMorning', 'Ina kwana? Lafiya lau', 'ee-NAH KWAH-nah? lah-FEE-yah LOW'),
    t('haEat', 'Ina so in ci abinci', 'ee-NAH soh in chee ah-BIN-chee'),
  ],
  fr: [
    t('frSocks', 'Les chaussettes de l’archiduchesse sont-elles sèches ?', 'lay shoh-SET duh lar-shee-doo-SHESS son-tel SESH', ["Les chaussettes de l'archiduchesse sont-elles sèches"]),
    t('frHunter', 'Un chasseur sachant chasser', 'uhn shah-SUR sah-SHAHN shah-SAY'),
    t('frTea', 'Ton thé t’a-t-il ôté ta toux ?', 'ton TAY tah-teel oh-TAY tah TOO', ["Ton thé t'a-t-il ôté ta toux"]),
  ],
  es: [
    t('esTigers', 'Tres tristes tigres', 'TRES TREES-tes TEE-gres'),
    t('esPablito', 'Pablito clavó un clavito', 'pah-BLEE-toh klah-VOH oon klah-VEE-toh'),
    t('esErre', 'Erre con erre cigarro', 'EH-rreh kon EH-rreh see-GAH-rroh'),
  ],
  de: [
    t('deFish', 'Fischers Fritz fischt frische Fische', 'FISH-ers FRITS FISHT FRISH-uh FISH-uh'),
    t('deCabbage', 'Blaukraut bleibt Blaukraut', 'BLOW-krowt BLYPT BLOW-krowt'),
    t('dePlums', 'Zwischen zwei Zwetschgenzweigen', 'TSVISH-en TSVY TSVETCH-gen-tsvy-gen'),
  ],
  ja: [
    t('jaRaw', '生麦生米生卵', 'nah-mah-MOO-gee nah-mah-GOH-meh nah-mah-TAH-mah-goh', ['なまむぎなまごめなまたまご']),
    t('jaGuest', '隣の客はよく柿食う客だ', 'toh-NAH-ree noh kyah-KOO wah YOH-koo kah-KEE koo kyah-KOO dah', ['となりのきゃくはよくかきくうきゃくだ']),
    t('jaPatent', '東京特許許可局', 'TOH-kyoh TOK-kyoh KYOH-kah-kyoh-koo', ['とうきょうとっきょきょかきょく']),
  ],
};

/** One thing to say or learn, with where its meaning lives in i18n. */
export interface WordItem extends WordEntry {
  /** Stable id across sessions: `${language}:${concept or twister id}`. */
  key: string;
  language: WordLanguage;
  stage: Stage;
  /** i18n key of its meaning. */
  meaningKey: string;
  concept?: Concept;
}

export function itemsFor(language: WordLanguage, stage: Stage): WordItem[] {
  if (stage === 'twisters') {
    return TWISTERS[language].map((entry) => ({ ...entry, key: `${language}:${entry.id}`, language, stage, meaningKey: `words.twister.${entry.id}` }));
  }
  const concepts: readonly Concept[] = stage === 'everyday' ? EVERYDAY : PHRASES;
  return concepts.map((concept) => ({
    ...LEXICON[language][concept],
    key: `${language}:${concept}`,
    language,
    stage,
    concept,
    meaningKey: `words.concept.${concept}`,
  }));
}

/** Every item in every language, for lookups by key (the Word Bank stores keys). */
export const ALL_ITEMS: ReadonlyMap<string, WordItem> = new Map(
  WORD_LANGUAGES.flatMap((language) => STAGES.flatMap((stage) => itemsFor(language, stage))).map((item) => [item.key, item]),
);

/** Answers a transcript is checked against: the written form plus any other spellings. */
export const acceptedAnswers = (item: WordEntry): string[] => [item.text, ...(item.also ?? [])];

/** Pieces for the tap-to-build fallback: words for phrases, letters (or kana) for single words. */
export function piecesOf(item: WordEntry): string[] {
  const source = item.also?.find((spelling) => /[぀-ヿ]/.test(spelling)) ?? item.text;
  const clean = source.replace(/[?¿!¡。.,]/g, '').trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length > 1) return words;
  // One tile per letter, keeping tone marks and dots on their letter (ọ̀ is one tile, not three).
  const characters = clean.normalize('NFC').toLocaleLowerCase().match(/\P{M}\p{M}*/gu) ?? [];
  if (characters.length <= 8) return characters;
  // Long unspaced text (Japanese twisters): tiles of a few characters each, at most about eight tiles.
  const size = Math.ceil(characters.length / 8);
  const chunks: string[] = [];
  for (let i = 0; i < characters.length; i += size) chunks.push(characters.slice(i, i + size).join(''));
  return chunks;
}

export function shuffle<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}
