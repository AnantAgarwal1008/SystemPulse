const cron = require('node-cron');
const ServiceEndpoint = require('../models/ServiceEndpoint');
const { performCheck, runningChecks } = require('../services/healthCheckService');

let scheduledTask = null;

function startMonitoringJob() {
  if (scheduledTask) return scheduledTask;
  scheduledTask = cron.schedule('*/30 * * * * *', async () => {
    const services = await ServiceEndpoint.find({ enabled: true });
    const now = Date.now();
    const due = services.filter((service) => {
      if (!service.lastCheckedAt) return true;
      return now - service.lastCheckedAt.getTime() >= service.monitoringInterval * 1000;
    }).filter((service) => !runningChecks.has(String(service._id)));

    const concurrency = Math.max(1, Math.min(20, Number(process.env.MONITORING_CONCURRENCY || 5)));
    let index = 0;
    const workers = Array.from({ length: Math.min(concurrency, due.length) }, async () => {
      while (index < due.length) {
        const service = due[index++];
        try { await performCheck(service._id); } catch (error) { console.error(`Monitoring check failed for ${service.name}:`, error.message); }
      }
    });
    await Promise.all(workers);
  }, { timezone: 'UTC' });
  return scheduledTask;
}

function stopMonitoringJob() {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
}

module.exports = { startMonitoringJob, stopMonitoringJob };
