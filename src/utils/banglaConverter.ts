/**
 * High-precision bidirectional Bengali Unicode ⇄ Bijoy (ANSI / SutonnyMJ) converter
 * and built-in UniJoy keyboard map.
 */

const REPH_MARKER = '\uE000';
const BANGLA_CONSONANTS = 'কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহড়ঢ়য়';

// Ordered from specific/conjunct forms to base characters.
// Built into a single-pass longest-match regex to guarantee zero double-replacements.
const UNICODE_TO_BIJOY_ENTRIES: ReadonlyArray<readonly [string, string]> = [
  // Three-consonant conjuncts & special ligatures
  ['ক্ষ্ম', '²'],
  ['ক্ষ্ণ', '¶è'],
  ['ঙ্ক', '¼'],
  ['ঙ্ক্ষ', '•ÿ'],
  ['ঙ্খ', '•L'],
  ['ঙ্গ', '½'],
  ['ঙ্ঘ', '•N'],
  ['চ্ছ্ব', '”Q¡'],
  ['জ্জ্ব', '¾¡'],
  ['ঞ্জ', 'Ä'],
  ['ঞ্চ', 'Â'],
  ['ঞ্ছ', 'Ã'],
  ['ঞ্ঝ', 'Å'],
  ['ণ্ড', 'Ê'],
  ['ণ্ট', 'È'],
  ['ণ্ঠ', 'É'],
  ['ক্ত্র', '³«'],
  ['ত্র', 'Î'],
  ['ত্ত', 'Ë'],
  ['ত্থ', 'Ì'],
  ['ত্ম', 'Z¥'],
  ['ত্ব', 'Z¡'],
  ['ত্ন', 'Zœ'],
  ['থ্ব', '_¡'],
  ['দ্দ', 'Ï'],
  ['দ্ধ', '×'],
  ['দ্ব', 'Ø'],
  ['দ্ম', 'Ù'],
  ['দ্ভ', '™¢'],
  ['দ্র', 'Ð'],
  ['ধ্ব', 'aŸ'],
  ['ধ্র', 'aª'],
  ['ন্ত্র', 'š¿'],
  ['ন্ত', 'šÍ'],
  ['ন্থ', 'š’'],
  ['ন্দ', '›`'],
  ['ন্দ্ব', '›Ø'],
  ['ন্ধ্র', 'Ü«'],
  ['ন্ধ', 'Ü'],
  ['ন্ন', 'bœ'],
  ['ন্ম', 'b¥'],
  ['ন্ব', 'b¡'],
  ['ম্প্র', '¤cÖ'],
  ['ম্প', '¤ú'],
  ['ম্ফ', 'ç'],
  ['ম্ব', '¤^'],
  ['ম্ভ্র', '¤£'],
  ['ম্ভ', '¤¢'],
  ['ম্ম', '¤§'],
  ['ম্ল', '¤ø'],
  ['ম্ন', 'gœ'],
  ['ল্ক', 'é'],
  ['ল্গ', 'ê'],
  ['ল্ট', 'ë'],
  ['ল্ড', 'ì'],
  ['ল্প', 'í'],
  ['ল্ব', 'î'],
  ['ল্ম', 'j¥'],
  ['ল্ল', 'jø'],
  ['শ্চ', 'ð'],
  ['শ্ন', 'kœ'],
  ['শ্ব', 'k¡'],
  ['শ্ম', 'k¥'],
  ['শ্র', 'kÖ'],
  ['শ্ল', 'kø'],
  ['ষ্ক্র', '®µ'],
  ['ষ্ক', '®‹'],
  ['ষ্ট', 'ó'],
  ['ষ্ঠ', 'ô'],
  ['ষ্ণ', 'ò'],
  ['ষ্প', '®ú'],
  ['ষ্ফ', 'õ'],
  ['ষ্ম', '®§'],
  ['স্ক্র', '¯µ'],
  ['স্ক', '¯‹'],
  ['স্খ', '¯L'],
  ['স্ট', '÷'],
  ['স্ত্র', '¯¿'],
  ['স্ত', '¯Í'],
  ['স্থ', '¯’'],
  ['স্ন', 'mœ'],
  ['স্প্র', '¯cÖ'],
  ['স্প', '¯ú'],
  ['স্ফ', 'ù'],
  ['স্ব', '¯^'],
  ['স্ম', '¯§'],
  ['স্র', 'mª'],
  ['স্ল', 'mø'],
  ['হ্ণ', 'nè'],
  ['হ্ন', 'ý'],
  ['হ্ম', 'þ'],
  ['হ্র', 'nª'],
  ['হ্ল', 'n¬'],

  // Two-consonant conjuncts
  ['ক্ষ', 'ÿ'],
  ['জ্ঞ', 'Á'],
  ['ক্ক', '°'],
  ['ক্ট', '±'],
  ['ক্ত', '³'],
  ['ক্র', 'µ'],
  ['ক্ল', 'K¬'],
  ['ক্ব', 'K¡'],
  ['ক্ম', 'K¥'],
  ['ক্স', '·'],
  ['গ্ধ', '»'],
  ['গ্ব', 'M¡'],
  ['গ্র', 'MÖ'],
  ['গ্ল', 'Mø'],
  ['ঘ্ন', 'Nœ'],
  ['ঘ্র', 'Nª'],
  ['চ্চ', '”P'],
  ['চ্ছ', '”Q'],
  ['জ্জ', '¾'],
  ['জ্ঝ', 'À'],
  ['জ্ব', 'R¡'],
  ['জ্র', 'Rª'],
  ['ট্ট', 'Æ'],
  ['ট্র', 'Uª'],
  ['ড্ড', 'Ç'],
  ['ড্র', 'Wª'],
  ['প্ট', 'Þ'],
  ['প্ত', 'ß'],
  ['প্প', 'à'],
  ['প্ন', 'cœ'],
  ['প্র', 'cÖ'],
  ['প্ল', 'cø'],
  ['প্স', 'á'],
  ['ফ্র', 'dª'],
  ['ফ্ল', 'd¬'],
  ['ব্জ', 'â'],
  ['ব্দ', 'ã'],
  ['ব্ধ', 'ä'],
  ['ব্ব', 'eŸ'],
  ['ব্র', 'eª'],
  ['ব্ল', 'eø'],
  ['ভ্র', 'å'],
  ['ভ্ল', 'f¬'],
  ['য্ন', 'hœ'],

  // Special consonant + vowel ligatures in Bijoy
  ['গু', '¸'],
  ['রু', 'iæ'],
  ['রূ', 'iƒ'],
  ['শু', 'ï'],
  ['হু', 'û'],
  ['হৃ', 'ü'],

  // Independent vowels
  ['অ', 'A'],
  ['আ', 'Av'],
  ['ই', 'B'],
  ['ঈ', 'C'],
  ['উ', 'D'],
  ['ঊ', 'E'],
  ['ঋ', 'F'],
  ['এ', 'G'],
  ['ঐ', 'H'],
  ['ও', 'I'],
  ['ঔ', 'J'],

  // Consonants
  ['ক', 'K'],
  ['খ', 'L'],
  ['গ', 'M'],
  ['ঘ', 'N'],
  ['ঙ', 'O'],
  ['চ', 'P'],
  ['ছ', 'Q'],
  ['জ', 'R'],
  ['ঝ', 'S'],
  ['ঞ', 'T'],
  ['ট', 'U'],
  ['ঠ', 'V'],
  ['ড', 'W'],
  ['ঢ', 'X'],
  ['ণ', 'Y'],
  ['ত', 'Z'],
  ['থ', '_'],
  ['দ', '`'],
  ['ধ', 'a'],
  ['ন', 'b'],
  ['প', 'c'],
  ['ফ', 'd'],
  ['ব', 'e'],
  ['ভ', 'f'],
  ['ম', 'g'],
  ['য', 'h'],
  ['র', 'i'],
  ['ল', 'j'],
  ['শ', 'k'],
  ['ষ', 'l'],
  ['স', 'm'],
  ['হ', 'n'],
  ['ড়', 'o'],
  ['ঢ়', 'p'],
  ['য়', 'q'],
  ['ৎ', 'r'],
  ['ং', 's'],
  ['ঃ', 't'],
  ['ঁ', 'u'],

  // Vowel signs (kar), virama & phalas
  ['া', 'v'],
  ['ি', 'w'],
  ['ী', 'x'],
  ['ু', 'y'],
  ['ূ', '~'],
  ['ৃ', '…'],
  ['ে', '‡'],
  ['ৈ', '‰'],
  ['ৗ', 'Š'],
  ['্', '&'],
  ['্য', '¨'],
  ['্র', '«'],
  [REPH_MARKER, '©'],

  // Digits & punctuation
  ['০', '0'],
  ['১', '1'],
  ['২', '2'],
  ['৩', '3'],
  ['৪', '4'],
  ['৫', '5'],
  ['৬', '6'],
  ['৭', '7'],
  ['৮', '8'],
  ['৯', '9'],
  ['।', '|'],
  ['৳', '$'],
  ['‘', 'Ô'],
  ['’', 'Õ'],
  ['“', 'Ò'],
  ['”', 'Ó'],
  ['—', '-'],
  ['–', '-'],
];

// Additional Bijoy ANSI glyph aliases accepted when converting Bijoy -> Unicode
const BIJOY_TO_UNICODE_ALIASES: ReadonlyArray<readonly [string, string]> = [
  ['Av', 'আ'],
  ['†', 'ে'],
  ['‡', 'ে'],
  ['ˆ', 'ৈ'],
  ['‰', 'ৈ'],
  ['©', REPH_MARKER],
  ['z', 'ু'],
  ['y', 'ু'],
  ['ƒ', 'ূ'],
  ['„', 'ৃ'],
  ['…', 'ৃ'],
  ['¨', '্য'],
  ['«', '্র'],
  ['ª', '্র'],
  ['Ö', '্র'],
  ['¡', '্ব'],
  ['^', '্ব'],
  ['¥', '্ম'],
  ['§', '্ম'],
  ['œ', '্ন'],
  ['è', '্ণ'],
  ['ø', '্ল'],
  ['¬', '্ল'],
  ['Š', 'ৗ'],
  ['¶', 'ক্ষ'],
  ['ÿ', 'ক্ষ'],
  ['šÍ', 'ন্ত'],
  ['š’', 'ন্থ'],
  ['¯Í', 'স্ত'],
  ['¯’', 'স্থ'],
  ['¯‹', 'স্ক'],
  ['¯ú', 'স্প'],
  ['¯^', 'স্ব'],
  ['¯§', 'স্ম'],
  ['¯¿', 'স্ত্র'],
  ['—', '-'],
  ['–', '-'],
];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const unicodeToBijoyMap = new Map<string, string>(UNICODE_TO_BIJOY_ENTRIES);
const unicodeKeysSorted = [...unicodeToBijoyMap.keys()].sort((a, b) => b.length - a.length);
const unicodeTokenRegex = new RegExp(unicodeKeysSorted.map(escapeRegex).join('|'), 'g');

const bijoyToUnicodeMap = new Map<string, string>();
for (const [uni, bijoy] of UNICODE_TO_BIJOY_ENTRIES) {
  if (!bijoyToUnicodeMap.has(bijoy)) {
    bijoyToUnicodeMap.set(bijoy, uni);
  }
}
for (const [bijoy, uni] of BIJOY_TO_UNICODE_ALIASES) {
  bijoyToUnicodeMap.set(bijoy, uni);
}

const bijoyKeysSorted = [...bijoyToUnicodeMap.keys()].sort((a, b) => b.length - a.length);
const bijoyTokenRegex = new RegExp(bijoyKeysSorted.map(escapeRegex).join('|'), 'g');

/**
 * Normalizes decomposed Unicode Bengali characters (Nukta forms, ZWJ/ZWNJ, composite kars).
 */
function normalizeBanglaUnicode(text: string): string {
  return text
    .replace(/ব\u09BC/g, 'র')
    .replace(/ড\u09BC/g, 'ড়')
    .replace(/ঢ\u09BC/g, 'ঢ়')
    .replace(/য\u09BC/g, 'য়')
    .replace(/অা/g, 'আ')
    .replace(/[\u200D\uFEFF]/g, '')
    .replace(/ো/g, 'ো')
    .replace(/ৌ/g, 'ৌ');
}

/**
 * Converts Bengali Unicode text to Bijoy (ANSI / SutonnyMJ) encoding.
 */
export function convertUnicodeToBijoy(text: string): string {
  if (!text) return '';

  let result = normalizeBanglaUnicode(text);

  const clusterRegex = new RegExp(
    `(র্)?([${BANGLA_CONSONANTS}](?:্[${BANGLA_CONSONANTS}])*)([িেৈ])?`,
    'g'
  );

  result = result.replace(
    clusterRegex,
    (_match, reph: string | undefined, cluster: string, preKar: string | undefined) => {
      const prefix = preKar ?? '';
      const suffix = reph ? REPH_MARKER : '';
      return `${prefix}${cluster}${suffix}`;
    }
  );

  result = result.replace(/\u200C/g, '');

  return result.replace(unicodeTokenRegex, (token) => unicodeToBijoyMap.get(token) ?? token);
}

/**
 * Converts Bijoy (ANSI / SutonnyMJ) encoded text to Bengali Unicode.
 */
export function convertBijoyToUnicode(text: string): string {
  if (!text) return '';

  // 1. Single-pass longest-match token replacement
  let result = text.replace(bijoyTokenRegex, (token) => bijoyToUnicodeMap.get(token) ?? token);

  const clusterPattern = `[${BANGLA_CONSONANTS}](?:্[${BANGLA_CONSONANTS}])*`;

  // 2. Move pre-base kars (ি, ে, ৈ) after the following consonant cluster
  const preKarReverseRegex = new RegExp(`([িেৈ])(${clusterPattern})`, 'g');
  result = result.replace(preKarReverseRegex, '$2$1');

  // 3. Move REPH_MARKER (©) back in front of its preceding consonant cluster (even after a vowel sign)
  const rephReverseRegex = new RegExp(
    `(${clusterPattern}[ািীুূৃেৈোৌ]?)${REPH_MARKER}`,
    'g'
  );
  result = result.replace(rephReverseRegex, 'র্$1');
  result = result.replace(new RegExp(REPH_MARKER, 'g'), 'র্');

  // 4. Reassemble split composite vowels and remove leftover duplicate/garbage glyphs
  result = result
    .replace(/ো/g, 'ো')
    .replace(/াে/g, 'ো')
    .replace(/ৌ/g, 'ৌ')
    .replace(/াৗ/g, 'ৌ')
    .replace(/অা/g, 'আ')
    .replace(/াা+/g, 'া')
    .replace(/িি+/g, 'ি')
    .replace(/ীী+/g, 'ী')
    .replace(/েে+/g, 'ে')
    .replace(/ৈৈ+/g, 'ৈ')
    .replace(/্্+/g, '্')
    .replace(/[\u200B-\u200D\uFEFF\uFFFD]/g, '');

  return result;
}

/**
 * Built-in UniJoy keyboard mapping (physical QWERTY key -> Unicode Bengali character).
 */
export const unijoyKeyMap: Record<string, string> = {
  j: 'ক', J: 'খ',
  o: 'গ', O: 'ঘ',
  q: 'ঙ', Q: 'ং',
  y: 'চ', Y: 'ছ',
  u: 'জ', U: 'ঝ',
  I: 'ঞ',
  t: 'ট', T: 'ঠ',
  e: 'ড', E: 'ঢ',
  B: 'ণ',
  k: 'ত', K: 'থ',
  l: 'দ', L: 'ধ',
  b: 'ন',
  r: 'প', R: 'ফ',
  h: 'ব', H: 'ভ',
  m: 'ম',
  w: 'য', W: 'য়',
  p: 'র', P: 'ড়',
  v: 'ল', V: 'ল',
  M: 'শ',
  N: 'ষ',
  n: 'স',
  i: 'হ',
  '\\': 'ঃ',
  '|': 'ৎ',
  '^': 'ঁ',
  '&': 'ঁ',

  F: 'অ',
  f: 'া',
  d: 'ি',
  D: 'ী',
  s: 'ু',
  S: 'ূ',
  a: 'ৃ',
  c: 'ে',
  C: 'ৈ',
  x: 'ো',
  X: 'ৌ',
  g: '্',
  z: '্র',
  Z: '্য',
  A: 'র্',

  '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
  '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
  G: '।',
  $: '৳',
};

export const UNIJOY_VOWEL_COMBINATIONS: Record<string, string> = {
  'া': 'আ',
  'ি': 'ই',
  'ী': 'ঈ',
  'ু': 'উ',
  'ূ': 'ঊ',
  'ৃ': 'ঋ',
  'ে': 'এ',
  'ৈ': 'ঐ',
  'ো': 'ও',
  'ৌ': 'ঔ',
  'অ': 'অ',
};