import { NextRequest, NextResponse } from 'next/server';
import { cacheLife, cacheTag, revalidateTag } from 'next/cache';
import type { NewsApiResponse, NewsHeadlineItem } from '@/types/news';

const GOOGLE_NEWS_BD_RSS_URL =
  'https://news.google.com/rss?hl=bn&gl=BD&ceid=BD:bn';

const MAX_HEADLINES = 20;

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

const BENGALI_MONTHS_SHORT = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
] as const;

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  lsquo: '‘',
  rsquo: '’',
  ldquo: '“',
  rdquo: '”',
  hellip: '…',
};

let lastKnownGoodNews: NewsHeadlineItem[] = [];

function toBengaliDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

function stripCdata(value: string): string {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1').trim();
}

function decodeHtmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith('#x')) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : match;
    }
    if (lower.startsWith('#')) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[lower] ?? match;
  });
}

function extractTagContent(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = regex.exec(block);
  if (!match?.[1]) return '';
  return decodeHtmlEntities(stripCdata(match[1])).replace(/\s+/g, ' ').trim();
}

function splitTitleAndSource(
  rawTitle: string,
  rawSourceTag: string
): { title: string; source: string } {
  const cleanedSourceTag = rawSourceTag.trim();

  if (cleanedSourceTag) {
    for (const sep of [' - ', ' – ', ' — ']) {
      const suffix = `${sep}${cleanedSourceTag}`;
      if (rawTitle.endsWith(suffix)) {
        const headline = rawTitle.slice(0, rawTitle.length - suffix.length).trim();
        if (headline) {
          return { title: headline, source: cleanedSourceTag };
        }
      }
    }
  }

  for (const sep of [' - ', ' – ', ' — ']) {
    const idx = rawTitle.lastIndexOf(sep);
    if (idx > 0) {
      const left = rawTitle.slice(0, idx).trim();
      const right = rawTitle.slice(idx + sep.length).trim();
      if (left && right && right.length <= 60) {
        return {
          title: left,
          source: cleanedSourceTag || right,
        };
      }
    }
  }

  return {
    title: rawTitle,
    source: cleanedSourceTag || 'সংবাদ',
  };
}

function formatDhakaBengaliTime(rawPubDate: string): string {
  if (!rawPubDate) return '';
  const date = new Date(rawPubDate);
  if (Number.isNaN(date.getTime())) return '';

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Dhaka',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const parts = formatter.formatToParts(date);
    const getPart = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? '';

    const monthIndex = Number.parseInt(getPart('month'), 10) - 1;
    const dayRaw = getPart('day').padStart(2, '0');
    const hourRaw = getPart('hour').padStart(2, '0');
    const minuteRaw = getPart('minute').padStart(2, '0');
    const dayPeriod = getPart('dayPeriod').toUpperCase() || 'AM';

    const monthBangla = BENGALI_MONTHS_SHORT[monthIndex] ?? '';
    if (!monthBangla) return '';

    return `${toBengaliDigits(dayRaw)} ${monthBangla}, ${toBengaliDigits(
      hourRaw
    )}:${toBengaliDigits(minuteRaw)} ${dayPeriod}`;
  } catch {
    return '';
  }
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function parseGoogleNewsRss(xml: string): NewsHeadlineItem[] {
  const items: NewsHeadlineItem[] = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;

  while ((match = itemRegex.exec(xml)) !== null && items.length < MAX_HEADLINES) {
    const itemXml = match[1];
    const rawTitle = extractTagContent(itemXml, 'title');
    const rawLink = extractTagContent(itemXml, 'link');
    const rawPubDate = extractTagContent(itemXml, 'pubDate');
    const rawSource = extractTagContent(itemXml, 'source');
    const rawGuid = extractTagContent(itemXml, 'guid');

    if (!rawTitle || !isSafeHttpUrl(rawLink)) {
      continue;
    }

    const { title, source } = splitTitleAndSource(rawTitle, rawSource);
    const formattedTime = formatDhakaBengaliTime(rawPubDate);

    items.push({
      id: rawGuid || `${items.length}-${rawLink.slice(-24)}`,
      title,
      source,
      link: rawLink,
      pubDate: rawPubDate,
      formattedTime,
    });
  }

  return items;
}

async function fetchLiveBanglaNews(): Promise<NewsApiResponse> {
  const response = await fetch(GOOGLE_NEWS_BD_RSS_URL, {
    headers: {
      Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      'User-Agent': 'BiswasBox/1.0 (+https://biswas-box.local)',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`RSS upstream returned HTTP ${response.status}`);
  }

  const xml = await response.text();
  const items = parseGoogleNewsRss(xml);

  if (items.length === 0) {
    throw new Error('RSS feed returned zero headlines');
  }

  lastKnownGoodNews = items;

  return {
    items,
    fetchedAt: new Date().toISOString(),
  };
}

async function getCachedBanglaNews(): Promise<NewsApiResponse> {
  'use cache';
  cacheLife({
    stale: 300,
    revalidate: 900,
    expire: 3600,
  });
  cacheTag('bangla-news');

  return fetchLiveBanglaNews();
}

export async function GET(request: NextRequest) {
  const forceRefresh = request.nextUrl.searchParams.get('refresh') === '1';

  try {
    let payload: NewsApiResponse;

    if (forceRefresh) {
      payload = await fetchLiveBanglaNews();
      revalidateTag('bangla-news', 'max');
    } else {
      payload = await getCachedBanglaNews();
    }

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        'Cache-Control': forceRefresh
          ? 'no-store'
          : 'public, s-maxage=900, stale-while-revalidate=300',
      },
    });
  } catch (err) {
    console.warn('[GET /api/news] RSS fetch fallback:', err);

    const fallbackPayload: NewsApiResponse = {
      items: lastKnownGoodNews,
      fetchedAt: new Date().toISOString(),
      fallback: true,
    };

    return NextResponse.json(fallbackPayload, {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  }
}
