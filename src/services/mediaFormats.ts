export const SUPPORTED_AUDIO_EXTENSIONS = ['.mp3', '.wav', '.aac', '.m4a', '.flac'] as const;
export const SUPPORTED_VIDEO_EXTENSIONS = ['.mp4', '.mov', '.mkv', '.avi', '.webm'] as const;
export const SUPPORTED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'] as const;

export const EXTENSION_TO_MIME: Record<string, string> = {
  // Audio
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.aac': 'audio/aac',
  '.m4a': 'audio/mp4',
  '.flac': 'audio/flac',
  // Video
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.avi': 'video/x-msvideo',
  '.webm': 'video/webm',
  // Image
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
};

export const AUDIO_FILE_ACCEPT =
  '.mp3,.wav,.aac,.m4a,.flac,audio/mpeg,audio/wav,audio/x-wav,audio/aac,audio/mp4,audio/x-m4a,audio/flac,audio/x-flac';

export const VIDEO_FILE_ACCEPT =
  '.mp4,.mov,.mkv,.avi,.webm,video/mp4,video/quicktime,video/x-matroska,video/x-msvideo,video/avi,video/webm';

export const IMAGE_FILE_ACCEPT =
  '.jpg,.jpeg,.png,.gif,.webp,.svg,image/jpeg,image/png,image/gif,image/webp,image/svg+xml';

export const MEDIA_POOL_ACCEPT = `${IMAGE_FILE_ACCEPT},${VIDEO_FILE_ACCEPT}`;

const SUPPORTED_AUDIO_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/aac',
  'audio/mp4',
  'audio/x-m4a',
  'audio/flac',
  'audio/x-flac',
]);

const SUPPORTED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/quicktime',
  'video/x-matroska',
  'video/x-msvideo',
  'video/avi',
  'video/webm',
]);

const SUPPORTED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/svg+xml',
]);

export function getFileExtension(fileName: string): string {
  const clean = (fileName || '').trim().toLowerCase();
  const lastDot = clean.lastIndexOf('.');
  if (lastDot < 0 || lastDot === clean.length - 1) return '';
  return clean.slice(lastDot);
}

export function detectMediaKind(file: {
  name: string;
  type?: string;
}): 'audio' | 'video' | 'image' | null {
  const ext = getFileExtension(file.name);
  if (ext) {
    if ((SUPPORTED_AUDIO_EXTENSIONS as readonly string[]).includes(ext)) return 'audio';
    if ((SUPPORTED_VIDEO_EXTENSIONS as readonly string[]).includes(ext)) return 'video';
    if ((SUPPORTED_IMAGE_EXTENSIONS as readonly string[]).includes(ext)) return 'image';
    return null;
  }

  const mime = (file.type || '').trim().toLowerCase();
  if (!mime) return null;
  if (SUPPORTED_AUDIO_MIMES.has(mime)) return 'audio';
  if (SUPPORTED_VIDEO_MIMES.has(mime)) return 'video';
  if (SUPPORTED_IMAGE_MIMES.has(mime)) return 'image';
  return null;
}

export function inferMediaMimeType(file: { name: string; type?: string }): string {
  const mime = (file.type || '').trim();
  if (mime && mime !== 'application/octet-stream') {
    return mime;
  }
  const ext = getFileExtension(file.name);
  return EXTENSION_TO_MIME[ext] || 'application/octet-stream';
}

export function ensureTypedBlob(file: Blob & { name?: string }): Blob {
  const mime = inferMediaMimeType({ name: file.name || '', type: file.type });
  if (!file.type || file.type === 'application/octet-stream') {
    return new Blob([file], { type: mime });
  }
  return file;
}

export function createTypedObjectUrl(file: File): string {
  return URL.createObjectURL(ensureTypedBlob(file));
}
