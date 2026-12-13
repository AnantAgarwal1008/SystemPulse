const dns = require('dns').promises;
const net = require('net');

function mappedIpv4(address) {
  const normalized = address.toLowerCase().split('%')[0];
  if (!normalized.includes(':')) return null;

  const halves = normalized.split('::');
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(':') : [];
  const right = halves[1] ? halves[1].split(':') : [];
  if (left.some((part) => part.includes('.')) || right.some((part) => part.includes('.'))) {
    const tail = right.length ? right.pop() : left.pop();
    if (!tail || !net.isIPv4(tail)) return null;
    const octets = tail.split('.').map(Number);
    const hexTail = [
      ((octets[0] << 8) | octets[1]).toString(16),
      ((octets[2] << 8) | octets[3]).toString(16)
    ];
    if (right.length) right.push(...hexTail);
    else left.push(...hexTail);
  }

  const missing = 8 - left.length - right.length;
  if (missing < 0 || (halves.length === 1 && missing !== 0)) return null;
  const words = [...left, ...Array(missing).fill('0'), ...right].map((part) => Number.parseInt(part || '0', 16));
  if (words.length !== 8 || words.slice(0, 5).some((word) => word !== 0) || words[5] !== 0xffff) return null;
  return [
    words[6] >> 8,
    words[6] & 255,
    words[7] >> 8,
    words[7] & 255
  ].join('.');
}

function isPrivateAddress(address) {
  const mapped = mappedIpv4(address);
  if (mapped) return isPrivateAddress(mapped);

  if (net.isIPv4(address)) {
    const octets = address.split('.').map(Number);
    return (
      octets[0] === 10 ||
      octets[0] === 127 ||
      (octets[0] === 169 && octets[1] === 254) ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168) ||
      (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127) ||
      octets[0] === 0 ||
      (octets[0] === 192 && octets[1] === 0 && octets[2] === 0) ||
      (octets[0] === 198 && (octets[1] === 18 || octets[1] === 19)) ||
      octets[0] >= 224
    );
  }
  const normalized = address.toLowerCase().split('%')[0];
  const firstWord = Number.parseInt(normalized.split(':')[0] || '0', 16);
  return normalized === '::1' ||
    normalized === '::' ||
    (firstWord & 0xfe00) === 0xfc00 ||
    (firstWord & 0xffc0) === 0xfe80 ||
    normalized.startsWith('ff');
}

function loopbackAllowed(hostname) {
  return process.env.DEMO_ALLOW_LOOPBACK === 'true' &&
    ['localhost', '127.0.0.1', '::1'].includes(hostname.toLowerCase());
}

async function resolvePublicUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('A valid HTTP or HTTPS URL is required');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only HTTP and HTTPS URLs are allowed');
  if (url.username || url.password) throw new Error('Credentials in endpoint URLs are not allowed');

  const hostname = url.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  const isIp = net.isIP(hostname);
  const allowLoopback = loopbackAllowed(hostname);
  if (isIp) {
    if (isPrivateAddress(hostname) && !allowLoopback) {
      throw new Error('Private and local network addresses are not allowed');
    }
    return { url, addresses: [{ address: hostname, family: net.isIP(hostname) }] };
  }

  const records = await dns.lookup(hostname, { all: true, verbatim: true });
  if (!records.length) throw new Error('Endpoint hostname could not be resolved');
  if (!allowLoopback && records.some(({ address }) => isPrivateAddress(address))) {
    throw new Error('Endpoint hostname resolves to a private or local network address');
  }
  return { url, addresses: records };
}

async function validatePublicUrl(rawUrl) {
  const { url } = await resolvePublicUrl(rawUrl);
  return url;
}

module.exports = { validatePublicUrl, resolvePublicUrl, isPrivateAddress, mappedIpv4 };
