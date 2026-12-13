process.env.NODE_ENV = 'test';
require('dotenv').config();
process.env.DEMO_ALLOW_LOOPBACK = 'true';


const mongoose = require('mongoose');
const axios = require('axios');
const request = require('supertest');
const app = require('../app');
const ServiceEndpoint = require('../models/ServiceEndpoint');
const PingLog = require('../models/PingLog');
const Incident = require('../models/Incident');
const Runbook = require('../models/Runbook');
const { performCheck } = require('../services/healthCheckService');

const testMongoUri = process.env.TEST_MONGODB_URI;
const databaseIntegration = testMongoUri ? describe : describe.skip;

if (!testMongoUri) {
  console.info('Skipping MongoDB integration tests: TEST_MONGODB_URI is not configured.');
}

async function clearTestCollections() {
  await Promise.all([
    ServiceEndpoint.deleteMany({}),
    PingLog.deleteMany({}),
    Incident.deleteMany({}),
    Runbook.deleteMany({})
  ]);
}

databaseIntegration('MongoDB-backed API integration', () => {
  jest.setTimeout(60000); 
  beforeAll(async () => {
    let databaseName;
    try {
      databaseName = decodeURIComponent(new URL(testMongoUri).pathname.replace(/^\//, ''));
    } catch {
      throw new Error('TEST_MONGODB_URI must be a valid MongoDB URI for the dedicated systempulse_test database.');
    }
    if (databaseName !== 'systempulse_test') {
      throw new Error('TEST_MONGODB_URI must target the dedicated systempulse_test database.');
    }

    await mongoose.connect(testMongoUri);
    await Promise.all(Object.values(mongoose.connection.models).map((model) => model.init()));
    await clearTestCollections();
  }, 60000);

  beforeEach(async () => {
    await clearTestCollections();
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      try {
        await clearTestCollections();
      } finally {
        await mongoose.disconnect();
      }
    }
  }, 60000);

  test('service CRUD persists changes in the isolated database', async () => {
    const created = await request(app)
      .post('/api/services')
      .send({ name: 'Integration API', url: 'http://localhost:5000/demo/healthy' });

    expect(created.status).toBe(201);
    const serviceId = created.body.data._id;
    expect(await ServiceEndpoint.countDocuments()).toBe(1);

    const fetched = await request(app).get(`/api/services/${serviceId}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.name).toBe('Integration API');

    const updated = await request(app)
      .put(`/api/services/${serviceId}`)
      .send({ name: 'Updated Integration API' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe('Updated Integration API');

    const toggled = await request(app).patch(`/api/services/${serviceId}/toggle`);
    expect(toggled.status).toBe(200);
    expect(toggled.body.data.enabled).toBe(false);

    const removed = await request(app).delete(`/api/services/${serviceId}`);
    expect(removed.status).toBe(200);
    expect(await ServiceEndpoint.countDocuments()).toBe(0);
  });

  test('runbooks require existing services and nonblank object steps', async () => {
    const service = await ServiceEndpoint.create({
      name: 'Runbook API',
      url: 'http://localhost:5000/demo/healthy'
    });

    const valid = await request(app)
      .post('/api/runbooks')
      .send({ serviceId: service._id, title: 'Recovery', steps: [{ text: 'Restart the service' }] });
    expect(valid.status).toBe(201);
    expect(valid.body.data.steps).toHaveLength(1);

    for (const steps of [[], ['step'], [{}], [{ text: '   ' }], [{ text: {} }]]) {
      const invalid = await request(app)
        .post('/api/runbooks')
        .send({ serviceId: service._id, title: 'Invalid', steps });
      expect(invalid.status).toBe(400);
      expect(invalid.body.error.message).not.toContain('[object Object]');
    }

    const missingService = await request(app)
      .post('/api/runbooks')
      .send({
        serviceId: new mongoose.Types.ObjectId(),
        title: 'Missing service',
        steps: [{ text: 'Check the logs' }]
      });
    expect(missingService.status).toBe(400);
    expect(await Runbook.countDocuments()).toBe(1);
  });

  test('three failed checks create one incident, degraded retains it, and UP resolves it', async () => {
    const service = await ServiceEndpoint.create({
      name: 'Incident API',
      url: 'http://localhost:5000/demo/healthy',
      latencyThreshold: 100
    });
    const check = jest.spyOn(axios, 'get').mockResolvedValue({ status: 503 });

    try {
      await performCheck(service._id);
      await performCheck(service._id);
      await performCheck(service._id);
      expect(await Incident.countDocuments({ serviceId: service._id, status: 'OPEN' })).toBe(1);

      await performCheck(service._id);
      expect(await Incident.countDocuments({ serviceId: service._id, status: 'OPEN' })).toBe(1);

      check.mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 120));
        return { status: 200 };
      });
      await performCheck(service._id);
      expect(await Incident.countDocuments({ serviceId: service._id, status: 'OPEN' })).toBe(1);
      expect((await ServiceEndpoint.findById(service._id)).consecutiveFailures).toBe(0);

      check.mockResolvedValue({ status: 200 });
      await performCheck(service._id);
      const incident = await Incident.findOne({ serviceId: service._id });
      expect(incident.status).toBe('RESOLVED');
      expect(incident.resolvedAt).toBeInstanceOf(Date);
      expect(incident.duration).toBeGreaterThanOrEqual(0);
    } finally {
      check.mockRestore();
    }
  });

  test('service deletion removes all related records in one transaction', async () => {
    const service = await ServiceEndpoint.create({
      name: 'Deletion API',
      url: 'http://localhost:5000/demo/healthy'
    });
    await Promise.all([
      PingLog.create({ serviceId: service._id, status: 'UP', responseTime: 10 }),
      Incident.create({ serviceId: service._id, title: 'Test incident', severity: 'HIGH' }),
      Runbook.create({ serviceId: service._id, title: 'Test runbook', steps: [{ order: 1, text: 'Check logs' }] })
    ]);

    const response = await request(app).delete(`/api/services/${service._id}`);
    expect(response.status).toBe(200);
    expect(await Promise.all([
      ServiceEndpoint.countDocuments({ _id: service._id }),
      PingLog.countDocuments({ serviceId: service._id }),
      Incident.countDocuments({ serviceId: service._id }),
      Runbook.countDocuments({ serviceId: service._id })
    ])).toEqual([0, 0, 0, 0]);
  });

  test('service deletion failure aborts all cleanup and returns an explicit error', async () => {
    const service = await ServiceEndpoint.create({
      name: 'Rollback API',
      url: 'http://localhost:5000/demo/healthy'
    });
    await Promise.all([
      PingLog.create({ serviceId: service._id, status: 'UP', responseTime: 10 }),
      Incident.create({ serviceId: service._id, title: 'Test incident', severity: 'HIGH' }),
      Runbook.create({ serviceId: service._id, title: 'Test runbook', steps: [{ order: 1, text: 'Check logs' }] })
    ]);
    const deleteRunbooks = jest.spyOn(Runbook, 'deleteMany').mockRejectedValue(new Error('Injected cleanup failure'));

    try {
      const response = await request(app).delete(`/api/services/${service._id}`);
      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('SERVICE_DELETE_FAILED');
      expect(await Promise.all([
        ServiceEndpoint.countDocuments({ _id: service._id }),
        PingLog.countDocuments({ serviceId: service._id }),
        Incident.countDocuments({ serviceId: service._id }),
        Runbook.countDocuments({ serviceId: service._id })
      ])).toEqual([1, 1, 1, 1]);
    } finally {
      deleteRunbooks.mockRestore();
    }
  });
});
