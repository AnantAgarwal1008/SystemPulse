process.env.DEMO_ALLOW_LOOPBACK = 'false';
const dns = require('dns').promises;
const { validatePublicUrl, resolvePublicUrl, isPrivateAddress } = require('../utils/ssrfProtection');
const { createPinnedLookup } = require('../services/healthCheckService');

describe('SSRF protection', () => {
  test('rejects loopback URLs', async () => {
    await expect(validatePublicUrl('http://127.0.0.1/demo')).rejects.toThrow(/private|local/i);
  });

  test('rejects private IPv4 URLs', async () => {
    await expect(validatePublicUrl('http://10.0.0.10/health')).rejects.toThrow(/private|local/i);
  });

  test('rejects cloud metadata address', async () => {
    await expect(validatePublicUrl('http://169.254.169.254/latest/meta-data')).rejects.toThrow(/private|local/i);
  });

  test('rejects non-http protocols', async () => {
    await expect(validatePublicUrl('ftp://example.com/file')).rejects.toThrow(/HTTP/i);
  });

  test.each(['::ffff:127.0.0.1', '::ffff:10.1.2.3', '::ffff:192.168.1.2'])(
    'classifies IPv4-mapped private address %s as private',
    (address) => {
      expect(isPrivateAddress(address)).toBe(true);
    }
  );

  test('allows a public IPv4-mapped address', () => {
    expect(isPrivateAddress('::ffff:8.8.8.8')).toBe(false);
  });

  test('validates and returns DNS addresses for pinning', async () => {
    const lookup = jest.spyOn(dns, 'lookup').mockResolvedValue([
      { address: '93.184.216.34', family: 4 }
    ]);
    try {
      const { url, addresses } = await resolvePublicUrl('https://example.test/health');
      expect(url.hostname).toBe('example.test');
      expect(addresses).toEqual([{ address: '93.184.216.34', family: 4 }]);
      expect(lookup).toHaveBeenCalledWith('example.test', { all: true, verbatim: true });
    } finally {
      lookup.mockRestore();
    }
  });

  test('rejects a hostname with any private DNS answer', async () => {
    const lookup = jest.spyOn(dns, 'lookup').mockResolvedValue([
      { address: '93.184.216.34', family: 4 },
      { address: '10.0.0.8', family: 4 }
    ]);
    try {
      await expect(resolvePublicUrl('https://mixed.test/health')).rejects.toThrow(/private|local/i);
    } finally {
      lookup.mockRestore();
    }
  });

  test('pinned lookup returns only the validated address and rejects other hosts', () => {
    const lookup = createPinnedLookup('api.example.test', [
      { address: '93.184.216.34', family: 4 }
    ]);
    lookup('api.example.test', {}, (error, address, family) => {
      expect(error).toBeNull();
      expect(address).toBe('93.184.216.34');
      expect(family).toBe(4);
    });
    lookup('redirected.example.test', {}, (error) => {
      expect(error.code).toBe('ENOTFOUND');
    });
  });
});
