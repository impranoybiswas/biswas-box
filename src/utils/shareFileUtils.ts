export type SharePreviewKind =
  | 'image'
  | 'pdf'
  | 'audio'
  | 'video'
  | 'text'
  | 'binary';

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'json',
  'csv',
  'tsv',
  'log',
  'xml',
  'yaml',
  'yml',
  'ini',
  'env',
  'conf',
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'html',
  'htm',
  'css',
  'scss',
  'sql',
  'sh',
  'bat',
  'ps1',
  'java',
  'c',
  'cpp',
  'h',
  'go',
  'rs',
  'php',
  'rb',
  'svg',
]);

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'bmp',
  'avif',
  'ico',
]);

const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'wav',
  'ogg',
  'm4a',
  'aac',
  'flac',
  'opus',
]);

const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'mkv', 'm4v']);

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  if (idx <= 0 || idx === fileName.length - 1) return '';
  return fileName.slice(idx + 1).toLowerCase();
}

export function classifyFilePreview(
  mimeType: string,
  fileName: string
): SharePreviewKind {
  const mime = (mimeType || '').toLowerCase();
  const ext = getFileExtension(fileName);

  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';

  if (
    (mime.startsWith('image/') && !mime.includes('svg')) ||
    IMAGE_EXTENSIONS.has(ext)
  ) {
    return 'image';
  }

  if (mime.startsWith('video/') || VIDEO_EXTENSIONS.has(ext)) {
    return 'video';
  }

  if (mime.startsWith('audio/') || AUDIO_EXTENSIONS.has(ext)) {
    return 'audio';
  }

  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    mime === 'application/javascript' ||
    mime === 'application/x-yaml' ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }

  return 'binary';
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 1 : 2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function formatReadableFileType(
  mimeType: string,
  fileName: string
): string {
  const ext = getFileExtension(fileName).toUpperCase();
  const kind = classifyFilePreview(mimeType, fileName);

  if (ext) {
    switch (kind) {
      case 'image':
        return `${ext} Image`;
      case 'pdf':
        return 'PDF Document';
      case 'audio':
        return `${ext} Audio`;
      case 'video':
        return `${ext} Video`;
      case 'text':
        return `${ext} Text / Code`;
      default:
        return `${ext} File`;
    }
  }
  return mimeType || 'Binary File';
}

export function formatShareDateTime(iso: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
