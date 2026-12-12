const axios = require('axios');
const ServiceEndpoint = require('../models/ServiceEndpoint');
const PingLog = require('../models/PingLog');
const { validatePublicUrl } = require('../utils/ssrfProtection');
const { recordFailure, recordRecovery } = require('./incidentService');

const runningChecks = new Set();

async function performCheck(serviceId) {
  if (runningChecks.has(String(serviceId))) return null;
  runningChecks.add(String(serviceId));
  try {
    const service = await ServiceEndpoint.findById(serviceId);
    if (!service || !service.enabled) return null;

    const url = await validatePublicUrl(service.url);
    const started = process.hrtime.bigint();
    let status = 'DOWN';
    let responseTime = 0;
    let httpStatusCode = null;
    let errorMessage = null;

    try {
      const timeout = Math.min(Math.max(Number(process.env.REQUEST_TIMEOUT_MS || 5000), 100), 30000);
      const response = await axios.get(url.toString(), {
        method: service.method,
        timeout,
        maxRedirects: 0,
        validateStatus: () => true
      });
      const elapsed = Number(process.hrtime.bigint() - started) / 1e6;
      responseTime = Math.round(elapsed);
      httpStatusCode = response.status;
      if (response.status >= 200 && response.status < 400) {
        status = responseTime <= service.latencyThreshold ? 'UP' : 'DEGRADED';
      } else {
        errorMessage = `HTTP ${response.status}`;
      }
    } catch (error) {
      responseTime = Math.round(Number(process.hrtime.bigint() - started) / 1e6);
      errorMessage = error.code === 'ECONNABORTED'
        ? 'Request timed out'
        : (error.response ? `HTTP ${error.response.status}` : error.message).slice(0, 500);
    }

    const stillExists = await ServiceEndpoint.exists({ _id: service._id, enabled: true });
    if (!stillExists) return null;

    await PingLog.create({ serviceId: service._id, status, responseTime, httpStatusCode, errorMessage, checkedAt: new Date() });
    service.currentStatus = status;
    service.lastCheckedAt = new Date();
    if (status === 'DOWN') await recordFailure(service, status);
    else await recordRecovery(service);

    return await ServiceEndpoint.findById(service._id);
  } finally {
    runningChecks.delete(String(serviceId));
  }
}

module.exports = { performCheck, runningChecks };
