/**
 * Lightweight, accurate Avro Phonetic transliterator (English phonetic -> Bengali Unicode).
 * Supports standard Avro Phonetic rules: vowels, kars, conjuncts via automatic virama,
 * nasalization (ng, Ng, NG), phalas (r, y/Z, w), digits, and punctuation.
 */

interface PhoneticToken {
  pattern: string;
  type: 'vowel' | 'consonant' | 'symbol';
  standalone: string;
  kar?: string; // for vowels after a consonant
}

const AVRO_TOKENS: PhoneticToken[] = [
  // Multi-char vowels (longest first)
  { pattern: 'rri', type: 'vowel', standalone: 'ঋ', kar: 'ৃ' },
  { pattern: 'OI', type: 'vowel', standalone: 'ঐ', kar: 'ৈ' },
  { pattern: 'OU', type: 'vowel', standalone: 'ঔ', kar: 'ৌ' },
  { pattern: 'ee', type: 'vowel', standalone: 'ঈ', kar: 'ী' },
  { pattern: 'oo', type: 'vowel', standalone: 'উ', kar: 'ু' },
  { pattern: 'uu', type: 'vowel', standalone: 'ঊ', kar: 'ূ' },
  { pattern: 'au', type: 'vowel', standalone: 'ঔ', kar: 'ৌ' },
  { pattern: 'ai', type: 'vowel', standalone: 'ঐ', kar: 'ৈ' },

  // Single-char vowels
  { pattern: 'a', type: 'vowel', standalone: 'আ', kar: 'া' },
  { pattern: 'A', type: 'vowel', standalone: 'আ', kar: 'া' },
  { pattern: 'i', type: 'vowel', standalone: 'ই', kar: 'ি' },
  { pattern: 'I', type: 'vowel', standalone: 'ঈ', kar: 'ী' },
  { pattern: 'u', type: 'vowel', standalone: 'উ', kar: 'ু' },
  { pattern: 'U', type: 'vowel', standalone: 'ঊ', kar: 'ূ' },
  { pattern: 'e', type: 'vowel', standalone: 'এ', kar: 'ে' },
  { pattern: 'E', type: 'vowel', standalone: 'এ', kar: 'ে' },
  { pattern: 'O', type: 'vowel', standalone: 'ও', kar: 'ো' },
  { pattern: 'o', type: 'vowel', standalone: 'অ', kar: '' },

  // Multi-char special consonants & conjunct shortcuts
  { pattern: 'kSh', type: 'consonant', standalone: 'ক্ষ' },
  { pattern: 'ksh', type: 'consonant', standalone: 'ক্ষ' },
  { pattern: 'chh', type: 'consonant', standalone: 'ছ' },
  { pattern: 'Chh', type: 'consonant', standalone: 'ছ' },
  { pattern: 'jNG', type: 'consonant', standalone: 'জ্ঞ' },
  { pattern: 'kh', type: 'consonant', standalone: 'খ' },
  { pattern: 'gh', type: 'consonant', standalone: 'ঘ' },
  { pattern: 'Ng', type: 'consonant', standalone: 'ঙ' },
  { pattern: 'NG', type: 'consonant', standalone: 'ঞ' },
  { pattern: 'ch', type: 'consonant', standalone: 'চ' },
  { pattern: 'Ch', type: 'consonant', standalone: 'ছ' },
  { pattern: 'jh', type: 'consonant', standalone: 'ঝ' },
  { pattern: 'Th', type: 'consonant', standalone: 'ঠ' },
  { pattern: 'Dh', type: 'consonant', standalone: 'ঢ' },
  { pattern: 'th', type: 'consonant', standalone: 'থ' },
  { pattern: 'dh', type: 'consonant', standalone: 'ধ' },
  { pattern: 'ph', type: 'consonant', standalone: 'ফ' },
  { pattern: 'bh', type: 'consonant', standalone: 'ভ' },
  { pattern: 'sh', type: 'consonant', standalone: 'শ' },
  { pattern: 'Sh', type: 'consonant', standalone: 'ষ' },
  { pattern: 'Rh', type: 'consonant', standalone: 'ঢ়' },
  { pattern: 'ng', type: 'symbol', standalone: 'ং' },
  { pattern: 't`', type: 'symbol', standalone: 'ৎ' },

  // Single-char consonants
  { pattern: 'k', type: 'consonant', standalone: 'ক' },
  { pattern: 'K', type: 'consonant', standalone: 'ক' },
  { pattern: 'g', type: 'consonant', standalone: 'গ' },
  { pattern: 'G', type: 'consonant', standalone: 'গ' },
  { pattern: 'c', type: 'consonant', standalone: 'চ' },
  { pattern: 'C', type: 'consonant', standalone: 'চ' },
  { pattern: 'j', type: 'consonant', standalone: 'জ' },
  { pattern: 'J', type: 'consonant', standalone: 'জ' },
  { pattern: 'T', type: 'consonant', standalone: 'ট' },
  { pattern: 'D', type: 'consonant', standalone: 'ড' },
  { pattern: 'N', type: 'consonant', standalone: 'ণ' },
  { pattern: 't', type: 'consonant', standalone: 'ত' },
  { pattern: 'd', type: 'consonant', standalone: 'দ' },
  { pattern: 'n', type: 'consonant', standalone: 'ন' },
  { pattern: 'p', type: 'consonant', standalone: 'প' },
  { pattern: 'P', type: 'consonant', standalone: 'প' },
  { pattern: 'f', type: 'consonant', standalone: 'ফ' },
  { pattern: 'F', type: 'consonant', standalone: 'ফ' },
  { pattern: 'b', type: 'consonant', standalone: 'ব' },
  { pattern: 'B', type: 'consonant', standalone: 'ব' },
  { pattern: 'v', type: 'consonant', standalone: 'ভ' },
  { pattern: 'V', type: 'consonant', standalone: 'ভ' },
  { pattern: 'm', type: 'consonant', standalone: 'ম' },
  { pattern: 'M', type: 'consonant', standalone: 'ম' },
  { pattern: 'z', type: 'consonant', standalone: 'য' },
  { pattern: 'r', type: 'consonant', standalone: 'র' },
  { pattern: 'l', type: 'consonant', standalone: 'ল' },
  { pattern: 'L', type: 'consonant', standalone: 'ল' },
  { pattern: 'S', type: 'consonant', standalone: 'শ' },
  { pattern: 's', type: 'consonant', standalone: 'স' },
  { pattern: 'h', type: 'consonant', standalone: 'হ' },
  { pattern: 'H', type: 'consonant', standalone: 'হ' },
  { pattern: 'R', type: 'consonant', standalone: 'ড়' },
  { pattern: 'y', type: 'consonant', standalone: 'য়' },
  { pattern: 'Y', type: 'consonant', standalone: 'য়' },
  { pattern: 'w', type: 'consonant', standalone: 'ব' },
  { pattern: 'Z', type: 'symbol', standalone: '্য' },
  { pattern: 'x', type: 'consonant', standalone: 'ক্ষ' },

  // Symbols, digits & punctuation
  { pattern: '..', type: 'symbol', standalone: '.' },
  { pattern: '.', type: 'symbol', standalone: '।' },
  { pattern: ':', type: 'symbol', standalone: 'ঃ' },
  { pattern: '^', type: 'symbol', standalone: 'ঁ' },
  { pattern: '$', type: 'symbol', standalone: '৳' },
  { pattern: ',,', type: 'symbol', standalone: '্' },
  { pattern: '0', type: 'symbol', standalone: '০' },
  { pattern: '1', type: 'symbol', standalone: '১' },
  { pattern: '2', type: 'symbol', standalone: '২' },
  { pattern: '3', type: 'symbol', standalone: '৩' },
  { pattern: '4', type: 'symbol', standalone: '৪' },
  { pattern: '5', type: 'symbol', standalone: '৫' },
  { pattern: '6', type: 'symbol', standalone: '৬' },
  { pattern: '7', type: 'symbol', standalone: '৭' },
  { pattern: '8', type: 'symbol', standalone: '৮' },
  { pattern: '9', type: 'symbol', standalone: '৯' },
];

// Ensure greedy longest-pattern match
const SORTED_TOKENS = [...AVRO_TOKENS].sort((a, b) => b.pattern.length - a.pattern.length);

/**
 * Converts an English phonetic string into Bengali Unicode text.
 */
export function convertAvroPhonetic(input: string): string {
  if (!input) return '';

  let out = '';
  let i = 0;
  let prevType: 'none' | 'vowel' | 'consonant' | 'symbol' = 'none';

  while (i < input.length) {
    // Explicit join-breaker ` (backtick) forces standalone next char / cancels virama
    if (input[i] === '`') {
      prevType = 'none';
      i += 1;
      continue;
    }

    let matched: PhoneticToken | null = null;
    for (const token of SORTED_TOKENS) {
      if (input.startsWith(token.pattern, i)) {
        matched = token;
        break;
      }
    }

    if (!matched) {
      out += input[i];
      prevType = 'none';
      i += 1;
      continue;
    }

    if (matched.type === 'vowel') {
      if (prevType === 'consonant') {
        out += matched.kar ?? '';
      } else {
        out += matched.standalone;
      }
      prevType = 'vowel';
    } else if (matched.type === 'consonant') {
      // Special Avro behavior: 'y' after a consonant acts as ya-phala (্য) unless preceded by ZWNJ
      if (matched.pattern === 'y' && prevType === 'consonant') {
        out += '্য';
        prevType = 'consonant';
      } else if (prevType === 'consonant') {
        out += '্' + matched.standalone;
        prevType = 'consonant';
      } else {
        out += matched.standalone;
        prevType = 'consonant';
      }
    } else {
      // symbol (e.g. ng -> ং, Z -> ্য, punctuation)
      if (matched.pattern === 'Z' && prevType === 'consonant') {
        out += '্য';
        prevType = 'consonant';
      } else {
        out += matched.standalone;
        prevType = 'symbol';
      }
    }

    i += matched.pattern.length;
  }

  return out;
}
