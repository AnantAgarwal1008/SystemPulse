const axios = require('axios');
const http = require('http');
const https = require('https');
const ServiceEndpoint = require('../models/ServiceEndpoint');
const PingLog = require('../models/PingLog');
const { resolvePublicUrl } = require('../utils/ssrfProtection');
const { recordFailure, recordDegraded, recordRecovery } = require('./incidentService');

const runningChecks = new Set();

function createPinnedLookup(expectedHostname, addresses) {
  const expected = expectedHostname.replace(/^\[|\]$/g, '').toLowerCase();
  return (hostname, options, callback) => {
    if (typeof options === 'function') {
      callback = options;
      options = {};
    }
    const requested = hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (requested !== expected) {
      const error = new Error('Pinned DNS lookup rejected an unexpected hostname');
      error.code = 'ENOTFOUND';
      callback(error);
      return;
    }

    const candidates = options && options.family
      ? addresses.filter(({ family }) => family === options.family)
      : addresses;
    if (!candidates.length) {
      const error = new Error('No validated address matches the requested address family');
      error.code = 'ENOTFOUND';
      callback(error);
      return;
    }
    if (options && options.all) {
      callback(null, candidates.map(({ address, family }) => ({ address, family })));
      return;
    }
    callback(null, candidates[0].address, candidates[0].family);
  };
}

async function performCheck(serviceId) {
  if (runningChecks.has(String(serviceId))) return null;
  runningChecks.add(String(serviceId));
  try {
    const service = await ServiceEndpoint.findById(serviceId);
    if (!service || !service.enabled) return null;

    const { url, addresses } = await resolvePublicUrl(service.url);
    const started = process.hrtime.bigint();
    let status = 'DOWN';
    let responseTime = 0;
    let httpStatusCode = null;
    let errorMessage = null;
    let httpAgent;
    let httpsAgent;

    try {
      const timeout = Math.min(Math.max(Number(process.env.REQUEST_TIMEOUT_MS || 5000), 100), 30000);
      const lookup = createPinnedLookup(url.hostname, addresses);
      httpAgent = new http.Agent({ keepAlive: false, lookup });
      httpsAgent = new https.Agent({ keepAlive: false, lookup });
      const response = await axios.get(url.toString(), {
        method: service.method,
        timeout,
        maxRedirects: 0,
        validateStatus: () => true,
        httpAgent,
        httpsAgent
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
    } finally {
      if (httpAgent) httpAgent.destroy();
      if (httpsAgent) httpsAgent.destroy();
    }

    const stillExists = await ServiceEndpoint.exists({ _id: service._id, enabled: true });
    if (!stillExists) return null;

    await PingLog.create({ serviceId: service._id, status, responseTime, httpStatusCode, errorMessage, checkedAt: new Date() });
    service.currentStatus = status;
    service.lastCheckedAt = new Date();
    if (status === 'DOWN') await recordFailure(service);
    else if (status === 'UP') await recordRecovery(service);
    else await recordDegraded(service);

    return await ServiceEndpoint.findById(service._id);
  } finally {
    runningChecks.delete(String(serviceId));
  }
}

module.exports = { performCheck, runningChecks, createPinnedLookup };
