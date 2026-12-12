const dns = require('dns').promises;
const net = require('net');

function isPrivateAddress(address) {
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
  return normalized === '::1' ||
    normalized === '::' ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80') ||
    normalized.startsWith('ff');
}

async function validatePublicUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error('A valid HTTP or HTTPS URL is required');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only HTTP and HTTPS URLs are allowed');
  if (url.username || url.password) throw new Error('Credentials in endpoint URLs are not allowed');

  const hostname = url.hostname.replace(/^\[|\]$/g, '');
  const isIp = net.isIP(hostname);
  const allowLoopback = process.env.DEMO_ALLOW_LOOPBACK === 'true' &&
    ['localhost', '127.0.0.1', '::1'].some((value) => hostname.toLowerCase() === value);
  if (isIp && isPrivateAddress(hostname) && !allowLoopback) {
    throw new Error('Private and local network addresses are not allowed');
  }

  if (!isIp) {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    if (!records.length) throw new Error('Endpoint hostname could not be resolved');
    if (!allowLoopback && records.some(({ address }) => isPrivateAddress(address))) {
      throw new Error('Endpoint hostname resolves to a private or local network address');
    }
  }
  return url;
}

module.exports = { validatePublicUrl, isPrivateAddress };
