const PDF_SIGNATURE = Buffer.from('%PDF-');
const WEBM_SIGNATURE = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);
const OGG_SIGNATURE = Buffer.from('OggS');
const FLAC_SIGNATURE = Buffer.from('fLaC');
const RIFF_SIGNATURE = Buffer.from('RIFF');
const WAVE_SIGNATURE = Buffer.from('WAVE');
const ID3_SIGNATURE = Buffer.from('ID3');
const FTYP_SIGNATURE = Buffer.from('ftyp');

function startsWith(buffer: Buffer, signature: Buffer): boolean {
  if (buffer.length < signature.length) {
    return false;
  }
  return buffer.subarray(0, signature.length).equals(signature);
}

function isWavBuffer(buffer: Buffer): boolean {
  if (buffer.length < 12) {
    return false;
  }
  return buffer.subarray(0, 4).equals(RIFF_SIGNATURE) && buffer.subarray(8, 12).equals(WAVE_SIGNATURE);
}

function isMp3Buffer(buffer: Buffer): boolean {
  if (startsWith(buffer, ID3_SIGNATURE)) {
    return true;
  }
  if (buffer.length < 2) {
    return false;
  }
  return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
}

function isIsoBmffBuffer(buffer: Buffer): boolean {
  if (buffer.length < 12) {
    return false;
  }
  return buffer.subarray(4, 8).equals(FTYP_SIGNATURE);
}

function isAacAdtsBuffer(buffer: Buffer): boolean {
  if (buffer.length < 2) {
    return false;
  }
  return buffer[0] === 0xff && (buffer[1] & 0xf6) === 0xf0;
}

export function isPdfBuffer(buffer: Buffer): boolean {
  return startsWith(buffer, PDF_SIGNATURE);
}

export function isMatchingAudioMimeType(buffer: Buffer, mimeType: string): boolean {
  switch (mimeType) {
    case 'audio/webm':
      return startsWith(buffer, WEBM_SIGNATURE);
    case 'audio/wav':
    case 'audio/wave':
    case 'audio/x-wav':
      return isWavBuffer(buffer);
    case 'audio/mp3':
    case 'audio/mpeg':
      return isMp3Buffer(buffer);
    case 'audio/mp4':
    case 'audio/x-m4a':
      return isIsoBmffBuffer(buffer);
    case 'audio/ogg':
      return startsWith(buffer, OGG_SIGNATURE);
    case 'audio/flac':
      return startsWith(buffer, FLAC_SIGNATURE);
    case 'audio/aac':
      return isAacAdtsBuffer(buffer) || isIsoBmffBuffer(buffer);
    default:
      return false;
  }
}
