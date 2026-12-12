process.env.DEMO_ALLOW_LOOPBACK = 'false';
const { validatePublicUrl } = require('../utils/ssrfProtection');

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
});
