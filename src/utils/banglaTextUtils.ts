/**
 * Bengali & English text statistics and cleanup transformations.
 */

export interface TextStats {
  words: number;
  charsWithSpaces: number;
  charsWithoutSpaces: number;
  sentences: number;
  paragraphs: number;
  readingTimeLabel: string;
}

const EN_TO_BN_DIGITS: Record<string, string> = {
  '0': '০', '1': '১', '2': '২', '3': '৩', '4': '৪',
  '5': '৫', '6': '৬', '7': '৭', '8': '৮', '9': '৯',
};

const BN_TO_EN_DIGITS: Record<string, string> = {
  '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
  '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
};

const WORD_CHAR_REGEX = /[\p{L}\p{N}\u0980-\u09FF]/u;

export function analyzeBanglaText(text: string): TextStats {
  if (!text) {
    return {
      words: 0,
      charsWithSpaces: 0,
      charsWithoutSpaces: 0,
      sentences: 0,
      paragraphs: 0,
      readingTimeLabel: '0 sec',
    };
  }

  const charsWithSpaces = text.length;
  const charsWithoutSpaces = text.replace(/\s/g, '').length;

  const words = text
    .trim()
    .split(/\s+/)
    .filter((token) => WORD_CHAR_REGEX.test(token)).length;

  const sentences = text
    .split(/[।.!?]+/)
    .filter((part) => WORD_CHAR_REGEX.test(part)).length;

  const paragraphs = text
    .split(/\n\s*\n+|\n+/)
    .filter((block) => block.trim().length > 0).length;

  // Average reading speed ~200 words per minute
  let readingTimeLabel = '0 sec';
  if (words > 0) {
    const totalSeconds = Math.max(1, Math.ceil((words / 200) * 60));
    if (totalSeconds < 60) {
      readingTimeLabel = `${totalSeconds} sec`;
    } else {
      const mins = Math.floor(totalSeconds / 60);
      const secs = totalSeconds % 60;
      readingTimeLabel = secs > 0 ? `${mins} min ${secs} sec` : `${mins} min`;
    }
  }

  return {
    words,
    charsWithSpaces,
    charsWithoutSpaces,
    sentences,
    paragraphs,
    readingTimeLabel,
  };
}

/**
 * Removes duplicate horizontal spaces, trims each line, and collapses excessive blank lines.
 */
export function cleanExtraSpaces(text: string): string {
  if (!text) return '';
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Merges single line breaks (common from PDF copy-paste) while preserving paragraph breaks.
 */
export function fixLineBreaks(text: string): string {
  if (!text) return '';
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((paragraph) =>
      paragraph
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .join(' ')
        .replace(/[ \t]+/g, ' ')
    )
    .filter(Boolean)
    .join('\n\n');
}

export function convertDigitsToBangla(text: string): string {
  return text.replace(/[0-9]/g, (d) => EN_TO_BN_DIGITS[d] ?? d);
}

export function convertDigitsToEnglish(text: string): string {
  return text.replace(/[০-৯]/g, (d) => BN_TO_EN_DIGITS[d] ?? d);
}

/**
 * Converts sentence-ending periods (.) preceded by Bengali letters/punctuation
 * into Bengali Dari (।), while preserving numeric decimals like ১২.৫০ or 12.50.
 */
export function convertPeriodsToDari(text: string): string {
  return text.replace(
    /([\u0980-\u09FF\u09E6-\u09EF])\.(\s|$|["'”’)\]])/g,
    (match, prevChar: string, after: string) => {
      // If prevChar is a Bangla digit and next char is also a digit, keep decimal point
      if (/[\u09E6-\u09EF]/.test(prevChar) && !after) {
        return match;
      }
      return `${prevChar}।${after}`;
    }
  );
}

/**
 * Converts Bengali Dari (।) into standard period (.).
 */
export function convertDariToPeriods(text: string): string {
  return text.replace(/।/g, '.');
}
