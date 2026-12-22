import crypto from 'crypto';

export interface ParsedImageForensics {
  sha256: string;
  byteSize: number;
  detectedFormat: string;
  dimensions?: string;
  width?: number;
  height?: number;
  hasExif: boolean;
  hasGps: boolean;
  hasC2pa: boolean;
  exifSoftware?: string;
  exifSummary: string;
}

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 20 * 1024 * 1024;

export function decodeBase64Payload(raw: string): {
  buffer: Buffer;
  cleanBase64: string;
  dataMime?: string;
} {
  let cleanBase64 = raw.trim();
  let dataMime: string | undefined;
  if (cleanBase64.startsWith('data:')) {
    const commaIdx = cleanBase64.indexOf(',');
    if (commaIdx === -1) {
      throw new Error('Malformed base64 data URL.');
    }
    const header = cleanBase64.slice(5, commaIdx);
    const mimeMatch = header.match(/^([^;]+)/);
    dataMime = mimeMatch?.[1]?.toLowerCase();
    cleanBase64 = cleanBase64.slice(commaIdx + 1);
  }
  const buffer = Buffer.from(cleanBase64, 'base64');
  return { buffer, cleanBase64, dataMime };
}

export function validateUploadSizeAndMime(params: {
  modality: 'image' | 'video';
  mimeType: string;
  byteSize: number;
}): { ok: boolean; error?: string } {
  const allowedImage = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
  ]);
  const allowedVideo = new Set(['video/mp4', 'video/quicktime', 'video/webm']);

  const mime = params.mimeType.toLowerCase();
  if (params.byteSize <= 0) {
    return { ok: false, error: 'Uploaded file appears to be empty.' };
  }

  if (params.modality === 'image') {
    if (mime && !allowedImage.has(mime)) {
      return {
        ok: false,
        error: `Unsupported image MIME type "${mime}". Allowed: JPG, PNG, WEBP, GIF.`,
      };
    }
    if (params.byteSize > MAX_IMAGE_BYTES) {
      return { ok: false, error: 'Image file exceeds the 10 MB server limit.' };
    }
  } else {
    if (mime && !allowedVideo.has(mime)) {
      return {
        ok: false,
        error: `Unsupported video MIME type "${mime}". Allowed: MP4, MOV, WEBM.`,
      };
    }
    if (params.byteSize > MAX_VIDEO_BYTES) {
      return { ok: false, error: 'Video file exceeds the 20 MB server limit.' };
    }
  }

  return { ok: true };
}

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf.toString('ascii', 12, 16) === 'IHDR'
  ) {
    return {
      width: buf.readUInt32BE(16),
      height: buf.readUInt32BE(20),
    };
  }
  return null;
}

function parseGifDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 10) return null;
  const sig = buf.toString('ascii', 0, 6);
  if (sig === 'GIF87a' || sig === 'GIF89a') {
    return {
      width: buf.readUInt16LE(6),
      height: buf.readUInt16LE(8),
    };
  }
  return null;
}

function parseJpegInfo(buf: Buffer): {
  width?: number;
  height?: number;
  hasExif: boolean;
  hasGps: boolean;
  exifSoftware?: string;
} {
  let offset = 2;
  let width: number | undefined;
  let height: number | undefined;
  let hasExif = false;
  let hasGps = false;
  let exifSoftware: string | undefined;

  while (offset + 4 < buf.length) {
    if (buf[offset] !== 0xff) break;
    const marker = buf[offset + 1];
    offset += 2;
    if (marker === 0xd8 || marker === 0xd9) continue;
    if (offset + 2 > buf.length) break;
    const len = buf.readUInt16BE(offset);
    if (len < 2 || offset + len > buf.length) break;

    const segment = buf.subarray(offset + 2, offset + len);

    // APP1 EXIF marker
    if (marker === 0xe1 && segment.length > 6 && segment.toString('ascii', 0, 4) === 'Exif') {
      hasExif = true;
      const segAscii = segment.toString('latin1');
      if (segAscii.includes('GPS') || segment.includes(Buffer.from([0x88, 0x25])) || segment.includes(Buffer.from([0x25, 0x88]))) {
        hasGps = true;
      }
      const swMatch = segAscii.match(/(Adobe Photoshop[^ \x00]*|Lightroom|GIMP|Stable Diffusion|Midjourney|Canva|DALL-E|Snapseed)/i);
      if (swMatch) {
        exifSoftware = swMatch[1];
      }
    }

    // SOF0 / SOF1 / SOF2 markers for dimensions
    if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && segment.length >= 5) {
      height = segment.readUInt16BE(1);
      width = segment.readUInt16BE(3);
    }

    offset += len;
  }

  return { width, height, hasExif, hasGps, exifSoftware };
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') {
    return null;
  }
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X' && buf.length >= 30) {
    const width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width, height };
  }
  if (chunk === 'VP8L' && buf.length >= 25 && buf[20] === 0x2f) {
    const bits = buf.readUInt32LE(21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    };
  }
  return null;
}

export function inspectMediaBuffer(buffer: Buffer, declaredMime?: string): ParsedImageForensics {
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const byteSize = buffer.length;

  let detectedFormat = declaredMime ? declaredMime.toUpperCase() : 'UNKNOWN';
  let width: number | undefined;
  let height: number | undefined;
  let hasExif = false;
  let hasGps = false;
  let exifSoftware: string | undefined;

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    detectedFormat = 'JPEG';
    const info = parseJpegInfo(buffer);
    width = info.width;
    height = info.height;
    hasExif = info.hasExif;
    hasGps = info.hasGps;
    exifSoftware = info.exifSoftware;
  } else if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    detectedFormat = 'PNG';
    const dim = parsePngDimensions(buffer);
    width = dim?.width;
    height = dim?.height;
  } else if (buffer.length >= 6 && buffer.toString('ascii', 0, 3) === 'GIF') {
    detectedFormat = 'GIF';
    const dim = parseGifDimensions(buffer);
    width = dim?.width;
    height = dim?.height;
  } else if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    detectedFormat = 'WEBP';
    const dim = parseWebpDimensions(buffer);
    width = dim?.width;
    height = dim?.height;
  }

  // Check for C2PA / JUMBF / Content Credentials markers anywhere in the container header
  const headerSlice = buffer.subarray(0, Math.min(buffer.length, 512 * 1024));
  const asciiHeader = headerSlice.toString('latin1');
  const hasC2pa =
    asciiHeader.includes('c2pa') ||
    asciiHeader.includes('jumb') ||
    asciiHeader.includes('ContentCredentials') ||
    asciiHeader.includes('caBX');

  if (!hasExif && asciiHeader.includes('Exif')) {
    hasExif = true;
  }

  if (!exifSoftware) {
    const swMatch = asciiHeader.match(/(Adobe Photoshop|Lightroom|GIMP|Stable Diffusion|Midjourney|Canva|DALL-E|Flux|ComfyUI|Automatic1111)/i);
    if (swMatch) exifSoftware = swMatch[1];
  }

  const parts: string[] = [];
  parts.push(hasExif ? 'EXIF metadata segment present.' : 'No EXIF metadata segment detected (common on social media re-uploads or synthetic exports).');
  if (hasGps) parts.push('Embedded GPS tag reference detected in header.');
  if (hasC2pa) parts.push('C2PA / JUMBF provenance manifest marker detected.');
  if (exifSoftware) parts.push(`Software tag signature spotted: ${exifSoftware}.`);

  return {
    sha256,
    byteSize,
    detectedFormat,
    dimensions: width && height ? `${width} × ${height}` : undefined,
    width,
    height,
    hasExif,
    hasGps,
    hasC2pa,
    exifSoftware,
    exifSummary: parts.join(' '),
  };
}
