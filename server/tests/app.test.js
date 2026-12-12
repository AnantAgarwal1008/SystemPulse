process.env.NODE_ENV = 'test';
process.env.DEMO_ALLOW_LOOPBACK = 'true';
const request = require('supertest');
const app = require('../app');

describe('SystemPulse API', () => {
  test('health endpoint responds', async () => {
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('UP');
  });

  test('demo endpoints are predictable', async () => {
    const healthy = await request(app).get('/demo/healthy');
    const failing = await request(app).get('/demo/failing');
    expect(healthy.status).toBe(200);
    expect(failing.status).toBe(503);
  });

  test('unknown route returns a safe JSON 404', async () => {
    const response = await request(app).get('/api/not-a-route');
    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
  });

  test('invalid service id is rejected', async () => {
    const response = await request(app).get('/api/services/not-an-id');
    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_ID');
  });
});
