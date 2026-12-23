import { Muxer, ArrayBufferTarget } from 'mp4-muxer';

export type DetectedMediaKind = 'platform' | 'hls' | 'direct' | 'unknown';

export interface DetectedMediaSource {
  kind: DetectedMediaKind;
  label: string;
  platformKey: string;
}

export interface HlsVariant {
  id: string;
  url: string;
  bandwidth: number;
  resolution?: string;
  codecs?: string;
  label: string;
}

export interface HlsSegment {
  index: number;
  url: string;
  duration: number;
}

export interface ParsedM3u8 {
  isMaster: boolean;
  isLive: boolean;
  isEncrypted: boolean;
  mediaSequence: number;
  totalDuration: number;
  initSegmentUrl: string | null;
  variants: HlsVariant[];
  segments: HlsSegment[];
}

export interface RemuxResult {
  blob: Blob;
  extension: 'mp4' | 'ts';
  remuxed: boolean;
}

export function detectMediaSource(rawUrl: string): DetectedMediaSource {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { kind: 'unknown', label: 'Enter a URL', platformKey: 'unknown' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { kind: 'unknown', label: 'Invalid URL', platformKey: 'unknown' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const path = parsed.pathname.toLowerCase();
  const full = trimmed.toLowerCase();

  if (path.endsWith('.m3u8') || full.includes('.m3u8?')) {
    return { kind: 'hls', label: '.m3u8 / HLS Stream', platformKey: 'hls' };
  }

  const directExts = ['.mp4', '.webm', '.mkv', '.mov', '.mp3', '.m4a', '.aac', '.wav'];
  const matchedExt = directExts.find((ext) => path.endsWith(ext));
  if (matchedExt) {
    return {
      kind: 'direct',
      label: `Direct Media (${matchedExt.slice(1).toUpperCase()})`,
      platformKey: 'direct',
    };
  }

  if (host.includes('youtube.com') || host === 'youtu.be') {
    return { kind: 'platform', label: 'YouTube', platformKey: 'youtube' };
  }
  if (host.includes('facebook.com') || host === 'fb.watch' || host.includes('fb.com')) {
    return { kind: 'platform', label: 'Facebook', platformKey: 'facebook' };
  }
  if (host.includes('instagram.com')) {
    return { kind: 'platform', label: 'Instagram', platformKey: 'instagram' };
  }
  if (host.includes('reddit.com') || host === 'redd.it' || host === 'v.redd.it') {
    return { kind: 'platform', label: 'Reddit', platformKey: 'reddit' };
  }
  if (host.includes('tiktok.com')) {
    return { kind: 'platform', label: 'TikTok', platformKey: 'tiktok' };
  }
  if (host === 'x.com' || host.includes('twitter.com') || host === 't.co') {
    return { kind: 'platform', label: 'X / Twitter', platformKey: 'twitter' };
  }
  if (host.includes('vimeo.com')) {
    return { kind: 'platform', label: 'Vimeo', platformKey: 'vimeo' };
  }
  if (host.includes('dailymotion.com') || host === 'dai.ly') {
    return { kind: 'platform', label: 'Dailymotion', platformKey: 'dailymotion' };
  }

  return { kind: 'platform', label: 'Web Video / Link', platformKey: 'web' };
}

function resolvePlaylistUrl(line: string, baseUrl: string): string {
  try {
    return new URL(line.trim(), baseUrl).toString();
  } catch {
    return line.trim();
  }
}

function parseAttributes(attrString: string): Record<string, string> {
  const result: Record<string, string> = {};
  const regex = /([A-Z0-9-]+)=("([^"]*)"|[^,]*)/gi;
  let match: RegExpExecArray | null = regex.exec(attrString);
  while (match) {
    const key = match[1].toUpperCase();
    const val = (match[3] ?? match[2] ?? '').trim();
    result[key] = val;
    match = regex.exec(attrString);
  }
  return result;
}

export function parseM3u8Playlist(content: string, baseUrl: string): ParsedM3u8 {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const variants: HlsVariant[] = [];
  const segments: HlsSegment[] = [];
  let isMaster = false;
  let isLive = true;
  let isEncrypted = false;
  let mediaSequence = 0;
  let totalDuration = 0;
  let initSegmentUrl: string | null = null;
  let pendingDuration = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    if (line.startsWith('#EXT-X-STREAM-INF:')) {
      isMaster = true;
      const attrs = parseAttributes(line.slice('#EXT-X-STREAM-INF:'.length));
      const nextLine = lines[i + 1];
      if (nextLine && !nextLine.startsWith('#')) {
        const bandwidth = Number.parseInt(attrs.BANDWIDTH ?? '0', 10) || 0;
        const resolution = attrs.RESOLUTION;
        const codecs = attrs.CODECS;
        const kbps = bandwidth > 0 ? `${Math.round(bandwidth / 1000)} kbps` : '';
        const label = [resolution, kbps].filter(Boolean).join(' · ') || `Stream ${variants.length + 1}`;
        variants.push({
          id: `v-${variants.length}`,
          url: resolvePlaylistUrl(nextLine, baseUrl),
          bandwidth,
          resolution,
          codecs,
          label,
        });
        i += 1;
      }
      continue;
    }

    if (line.startsWith('#EXT-X-ENDLIST')) {
      isLive = false;
      continue;
    }

    if (line.startsWith('#EXT-X-MEDIA-SEQUENCE:')) {
      mediaSequence = Number.parseInt(line.split(':')[1] ?? '0', 10) || 0;
      continue;
    }

    if (line.startsWith('#EXT-X-KEY:')) {
      const attrs = parseAttributes(line.slice('#EXT-X-KEY:'.length));
      if (attrs.METHOD && attrs.METHOD.toUpperCase() !== 'NONE') {
        isEncrypted = true;
      }
      continue;
    }

    if (line.startsWith('#EXT-X-MAP:')) {
      const attrs = parseAttributes(line.slice('#EXT-X-MAP:'.length));
      if (attrs.URI) {
        initSegmentUrl = resolvePlaylistUrl(attrs.URI, baseUrl);
      }
      continue;
    }

    if (line.startsWith('#EXTINF:')) {
      const durStr = line.slice('#EXTINF:'.length).split(',')[0];
      pendingDuration = Number.parseFloat(durStr) || 0;
      continue;
    }

    if (!line.startsWith('#')) {
      segments.push({
        index: mediaSequence + segments.length,
        url: resolvePlaylistUrl(line, baseUrl),
        duration: pendingDuration,
      });
      totalDuration += pendingDuration;
      pendingDuration = 0;
    }
  }

  variants.sort((a, b) => b.bandwidth - a.bandwidth);

  return {
    isMaster,
    isLive: isMaster ? false : isLive,
    isEncrypted,
    mediaSequence,
    totalDuration,
    initSegmentUrl,
    variants,
    segments,
  };
}

export async function fetchWithProxyFallback(
  url: string,
  responseType: 'text' | 'binary',
  signal?: AbortSignal,
): Promise<{ text?: string; bytes?: Uint8Array; viaProxy: boolean }> {
  const tryFetch = async (target: string): Promise<Response> => {
    const res = await fetch(target, { signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return res;
  };

  let res: Response;
  let viaProxy = false;

  try {
    res = await tryFetch(url);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    viaProxy = true;
    res = await tryFetch(`/api/proxy-url?url=${encodeURIComponent(url)}`);
  }

  if (responseType === 'text') {
    return { text: await res.text(), viaProxy };
  }
  const buf = await res.arrayBuffer();
  return { bytes: new Uint8Array(buf), viaProxy };
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

function isFmp4Segment(data: Uint8Array): boolean {
  if (data.byteLength < 8) return false;
  const tag = String.fromCharCode(data[4], data[5], data[6], data[7]);
  return tag === 'ftyp' || tag === 'moof' || tag === 'styp';
}

interface PesPacket {
  pid: number;
  ptsMs: number;
  dtsMs: number;
  payload: Uint8Array;
}

function parsePtsDts(buf: Uint8Array, offset: number): number {
  const b0 = buf[offset];
  const b1 = buf[offset + 1];
  const b2 = buf[offset + 2];
  const b3 = buf[offset + 3];
  const b4 = buf[offset + 4];
  const pts =
    ((b0 & 0x0e) * 536870912) +
    ((b1 & 0xff) * 4194304) +
    ((b2 & 0xfe) * 16384) +
    ((b3 & 0xff) * 128) +
    ((b4 & 0xfe) >> 1);
  return Math.round((pts / 90_000) * 1_000_000); // microseconds
}

function extractMpegTsPes(tsData: Uint8Array): {
  videoPes: PesPacket[];
  audioPes: PesPacket[];
} {
  const packetSize = 188;
  let startOffset = 0;
  while (startOffset < tsData.length && tsData[startOffset] !== 0x47) {
    startOffset += 1;
  }

  let pmtPid = -1;
  let videoPid = -1;
  let audioPid = -1;

  const pesBuffers = new Map<number, Uint8Array[]>();
  const videoPes: PesPacket[] = [];
  const audioPes: PesPacket[] = [];

  const flushPes = (pid: number) => {
    const chunks = pesBuffers.get(pid);
    if (!chunks || chunks.length === 0) return;
    const full = concatUint8Arrays(chunks);
    pesBuffers.delete(pid);
    if (full.length < 9 || full[0] !== 0x00 || full[1] !== 0x00 || full[2] !== 0x01) {
      return;
    }
    const flags = full[7];
    const headerLen = full[8];
    const payloadStart = 9 + headerLen;
    if (payloadStart >= full.length) return;

    let ptsUs = 0;
    let dtsUs = 0;
    if ((flags & 0x80) !== 0 && full.length >= 14) {
      ptsUs = parsePtsDts(full, 9);
      dtsUs = ptsUs;
      if ((flags & 0x40) !== 0 && full.length >= 19) {
        dtsUs = parsePtsDts(full, 14);
      }
    }

    const item: PesPacket = {
      pid,
      ptsMs: ptsUs,
      dtsMs: dtsUs,
      payload: full.subarray(payloadStart),
    };
    if (pid === videoPid) videoPes.push(item);
    else if (pid === audioPid) audioPes.push(item);
  };

  for (let pos = startOffset; pos + packetSize <= tsData.length; pos += packetSize) {
    if (tsData[pos] !== 0x47) continue;

    const payloadStart = (tsData[pos + 1] & 0x40) !== 0;
    const pid = ((tsData[pos + 1] & 0x1f) << 8) | tsData[pos + 2];
    const afc = (tsData[pos + 3] >> 4) & 0x03;

    if (afc === 0 || afc === 2) continue;

    let offset = pos + 4;
    if (afc === 3) {
      const afLen = tsData[offset];
      offset += 1 + afLen;
    }
    if (offset >= pos + packetSize) continue;

    const payload = tsData.subarray(offset, pos + packetSize);

    if (pid === 0x0000 && payloadStart) {
      const pointer = payload[0];
      const patStart = 1 + pointer;
      if (patStart + 11 < payload.length) {
        pmtPid = ((payload[patStart + 10] & 0x1f) << 8) | payload[patStart + 11];
      }
      continue;
    }

    if (pid === pmtPid && payloadStart) {
      const pointer = payload[0];
      const pmtStart = 1 + pointer;
      if (pmtStart + 12 < payload.length) {
        const sectionLen = ((payload[pmtStart + 1] & 0x0f) << 8) | payload[pmtStart + 2];
        const progInfoLen = ((payload[pmtStart + 10] & 0x0f) << 8) | payload[pmtStart + 11];
        let esPos = pmtStart + 12 + progInfoLen;
        const sectionEnd = Math.min(payload.length, pmtStart + 3 + sectionLen - 4);
        while (esPos + 5 <= sectionEnd) {
          const streamType = payload[esPos];
          const elemPid = ((payload[esPos + 1] & 0x1f) << 8) | payload[esPos + 2];
          const esInfoLen = ((payload[esPos + 3] & 0x0f) << 8) | payload[esPos + 4];
          if (streamType === 0x1b && videoPid === -1) videoPid = elemPid; // H.264
          if ((streamType === 0x0f || streamType === 0x11) && audioPid === -1) audioPid = elemPid; // AAC
          esPos += 5 + esInfoLen;
        }
      }
      continue;
    }

    if (pid === videoPid || pid === audioPid) {
      if (payloadStart) {
        flushPes(pid);
        pesBuffers.set(pid, [payload]);
      } else {
        const existing = pesBuffers.get(pid);
        if (existing) existing.push(payload);
      }
    }
  }

  if (videoPid !== -1) flushPes(videoPid);
  if (audioPid !== -1) flushPes(audioPid);

  return { videoPes, audioPes };
}

function splitAnnexBNalus(data: Uint8Array): Uint8Array[] {
  const nalus: Uint8Array[] = [];
  let i = 0;
  let start = -1;

  while (i < data.length - 3) {
    const is4Byte =
      data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 0 && data[i + 3] === 1;
    const is3Byte = data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 1;

    if (is4Byte || is3Byte) {
      if (start !== -1 && i > start) {
        nalus.push(data.subarray(start, i));
      }
      start = i + (is4Byte ? 4 : 3);
      i = start;
    } else {
      i += 1;
    }
  }
  if (start !== -1 && start < data.length) {
    nalus.push(data.subarray(start));
  }
  return nalus;
}

function toAvccSample(nalus: Uint8Array[]): Uint8Array {
  const filtered = nalus.filter((n) => {
    const type = n[0] & 0x1f;
    return type !== 7 && type !== 8 && type !== 9;
  });
  let total = 0;
  for (const n of filtered) total += 4 + n.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const n of filtered) {
    out[offset] = (n.length >>> 24) & 0xff;
    out[offset + 1] = (n.length >>> 16) & 0xff;
    out[offset + 2] = (n.length >>> 8) & 0xff;
    out[offset + 3] = n.length & 0xff;
    out.set(n, offset + 4);
    offset += 4 + n.length;
  }
  return out;
}

function buildAvcDecoderConfig(sps: Uint8Array, pps: Uint8Array): Uint8Array {
  const out = new Uint8Array(11 + sps.length + pps.length);
  out[0] = 1;
  out[1] = sps[1] ?? 0x42;
  out[2] = sps[2] ?? 0xc0;
  out[3] = sps[3] ?? 0x1e;
  out[4] = 0xff;
  out[5] = 0xe1;
  out[6] = (sps.length >> 8) & 0xff;
  out[7] = sps.length & 0xff;
  out.set(sps, 8);
  const ppsPos = 8 + sps.length;
  out[ppsPos] = 1;
  out[ppsPos + 1] = (pps.length >> 8) & 0xff;
  out[ppsPos + 2] = pps.length & 0xff;
  out.set(pps, ppsPos + 3);
  return out;
}

const ADTS_SAMPLE_RATES = [
  96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350,
];

function stripAdtsFrames(data: Uint8Array): Array<{
  payload: Uint8Array;
  sampleRate: number;
  channels: number;
}> {
  const frames: Array<{ payload: Uint8Array; sampleRate: number; channels: number }> = [];
  let i = 0;
  while (i + 7 <= data.length) {
    if (data[i] === 0xff && (data[i + 1] & 0xf0) === 0xf0) {
      const protectionAbsent = data[i + 1] & 0x01;
      const srIdx = (data[i + 2] >> 2) & 0x0f;
      const channels = ((data[i + 2] & 0x01) << 2) | ((data[i + 3] >> 6) & 0x03);
      const frameLen =
        ((data[i + 3] & 0x03) << 11) | (data[i + 4] << 3) | ((data[i + 5] >> 5) & 0x07);
      const headerLen = protectionAbsent ? 7 : 9;
      if (frameLen > headerLen && i + frameLen <= data.length) {
        frames.push({
          payload: data.subarray(i + headerLen, i + frameLen),
          sampleRate: ADTS_SAMPLE_RATES[srIdx] ?? 44100,
          channels: Math.max(1, channels),
        });
        i += frameLen;
        continue;
      }
    }
    i += 1;
  }
  return frames;
}

/**
 * Remuxes downloaded HLS segments (fMP4 or H.264/AAC MPEG-TS) into a playable MP4 file locally,
 * falling back cleanly to a .ts Blob if the stream uses unsupported codecs.
 */
export function remuxHlsSegmentsToMp4(
  segments: Uint8Array[],
  initSegment?: Uint8Array | null,
): RemuxResult {
  const allChunks = initSegment ? [initSegment, ...segments] : segments;
  if (allChunks.length === 0) {
    return { blob: new Blob([], { type: 'video/mp4' }), extension: 'mp4', remuxed: false };
  }

  // Case 1: Already fragmented MP4 (fMP4)
  if (isFmp4Segment(allChunks[0])) {
    const merged = concatUint8Arrays(allChunks);
    const buffer = merged.buffer.slice(merged.byteOffset, merged.byteOffset + merged.byteLength) as ArrayBuffer;
    return {
      blob: new Blob([buffer], { type: 'video/mp4' }),
      extension: 'mp4',
      remuxed: true,
    };
  }

  // Case 2: Try remuxing MPEG-TS (H.264 + AAC) via mp4-muxer
  try {
    const mergedTs = concatUint8Arrays(allChunks);
    const { videoPes, audioPes } = extractMpegTsPes(mergedTs);

    if (videoPes.length === 0) {
      throw new Error('No H.264 video track found in TS');
    }

    let sps: Uint8Array | null = null;
    let pps: Uint8Array | null = null;
    for (const pes of videoPes) {
      const nalus = splitAnnexBNalus(pes.payload);
      for (const n of nalus) {
        const type = n[0] & 0x1f;
        if (type === 7 && !sps) sps = n;
        if (type === 8 && !pps) pps = n;
      }
      if (sps && pps) break;
    }

    if (!sps || !pps) {
      throw new Error('Missing H.264 SPS/PPS headers');
    }

    const firstAudioFrames = audioPes.length > 0 ? stripAdtsFrames(audioPes[0].payload) : [];
    const hasAudio = firstAudioFrames.length > 0;
    const sampleRate = firstAudioFrames[0]?.sampleRate ?? 44100;
    const channels = firstAudioFrames[0]?.channels ?? 2;

    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
      video: {
        codec: 'avc',
        width: 1280,
        height: 720,
      },
      ...(hasAudio
        ? {
            audio: {
              codec: 'aac',
              numberOfChannels: channels,
              sampleRate,
            },
          }
        : {}),
    });

    const avcConfig = buildAvcDecoderConfig(sps, pps);
    let sentConfig = false;
    const basePts = videoPes[0].ptsMs;

    for (let i = 0; i < videoPes.length; i += 1) {
      const pes = videoPes[i];
      const nalus = splitAnnexBNalus(pes.payload);
      const isKey = nalus.some((n) => (n[0] & 0x1f) === 5);
      const avcc = toAvccSample(nalus);
      if (avcc.byteLength === 0) continue;

      const tsUs = Math.max(0, pes.ptsMs - basePts);
      const nextPts = videoPes[i + 1]?.ptsMs ?? pes.ptsMs + 33_333;
      const durUs = Math.max(1_000, nextPts - pes.ptsMs);

      muxer.addVideoChunkRaw(
        avcc,
        isKey ? 'key' : 'delta',
        tsUs,
        durUs,
        !sentConfig
          ? {
              decoderConfig: {
                codec: 'avc1.42E01E',
                description: avcConfig,
              },
            }
          : undefined,
      );
      sentConfig = true;
    }

    if (hasAudio) {
      const frameDurUs = Math.round((1024 / sampleRate) * 1_000_000);
      let audioTsUs = 0;
      let sentAudioConfig = false;
      for (const pes of audioPes) {
        const frames = stripAdtsFrames(pes.payload);
        for (const frame of frames) {
          muxer.addAudioChunkRaw(
            frame.payload,
            'key',
            audioTsUs,
            frameDurUs,
            !sentAudioConfig
              ? {
                  decoderConfig: {
                    codec: 'mp4a.40.2',
                    numberOfChannels: frame.channels,
                    sampleRate: frame.sampleRate,
                  },
                }
              : undefined,
          );
          sentAudioConfig = true;
          audioTsUs += frameDurUs;
        }
      }
    }

    muxer.finalize();
    return {
      blob: new Blob([target.buffer], { type: 'video/mp4' }),
      extension: 'mp4',
      remuxed: true,
    };
  } catch {
    // Graceful fallback to raw MPEG-TS container
    const merged = concatUint8Arrays(allChunks);
    const buffer = merged.buffer.slice(merged.byteOffset, merged.byteOffset + merged.byteLength) as ArrayBuffer;
    return {
      blob: new Blob([buffer], { type: 'video/mp2t' }),
      extension: 'ts',
      remuxed: false,
    };
  }
}

export function formatBytesCompact(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / 1024 ** idx;
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}
