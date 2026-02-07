import dns from 'node:dns/promises';
import net from 'node:net';

export type UrlValidationResult =
  | { valid: true }
  | { valid: false; error: string };

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata.goog',
  'metadata',
  'instance-data',
]);

function isBlockedIPv4(ip: string): boolean {
  const parts = ip.split('.').map((part) => Number(part));
  if (parts.length !== 4 || parts.some((part) => Number.isNaN(part) || part < 0 || part > 255)) {
    return true;
  }

  const [a, b, c] = parts;

  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 0) return true;
  if (a === 192 && b === 0 && c === 0) return true;
  if ((a === 192 && b === 0 && c === 2) || (a === 198 && b === 51 && c === 100) || (a === 203 && b === 0 && c === 113)) return true;
  if (a >= 224) return true;

  return false;
}

function isBlockedIPv6(ip: string): boolean {
  const normalized = ip.toLowerCase();

  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) return true;

  if (normalized.startsWith('::ffff:')) {
    const mappedIPv4 = normalized.slice('::ffff:'.length);
    if (net.isIP(mappedIPv4) === 4) {
      return isBlockedIPv4(mappedIPv4);
    }
  }

  return false;
}

function isBlockedIpAddress(ip: string): boolean {
  const ipVersion = net.isIP(ip);
  if (ipVersion === 4) return isBlockedIPv4(ip);
  if (ipVersion === 6) return isBlockedIPv6(ip);
  return true;
}

export async function validateUrlForSSRF(urlString: string): Promise<UrlValidationResult> {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(urlString);
  } catch {
    return { valid: false, error: 'Invalid URL' };
  }

  if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
    return { valid: false, error: 'Invalid URL' };
  }

  if (parsedUrl.username || parsedUrl.password) {
    return { valid: false, error: 'Invalid URL' };
  }

  const hostname = parsedUrl.hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(hostname)) {
    return { valid: false, error: 'URL host is not allowed' };
  }

  if (net.isIP(hostname) !== 0 && isBlockedIpAddress(hostname)) {
    return { valid: false, error: 'URL host is not allowed' };
  }

  try {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    if (records.length === 0) {
      return { valid: false, error: 'URL host is not allowed' };
    }

    if (records.some((record) => isBlockedIpAddress(record.address))) {
      return { valid: false, error: 'URL host is not allowed' };
    }
  } catch {
    return { valid: false, error: 'Unable to resolve URL host' };
  }

  return { valid: true };
}
