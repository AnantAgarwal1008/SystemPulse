const Incident = require('../models/Incident');

async function recordFailure(service) {
  service.consecutiveFailures = (service.consecutiveFailures || 0) + 1;
  if (service.consecutiveFailures >= 3) {
    const active = await Incident.findOne({ serviceId: service._id, status: 'OPEN' });
    if (!active) {
      await Incident.create({
        serviceId: service._id,
        title: `${service.name} is unavailable`,
        description: `${service.name} has failed three consecutive health checks.`,
        severity: 'HIGH',
        status: 'OPEN',
        startedAt: new Date()
      });
    }
  }
  await service.save();
}

async function recordDegraded(service) {
  service.consecutiveFailures = 0;
  await service.save();
}

async function recordRecovery(service) {
  service.consecutiveFailures = 0;
  await service.save();
  const active = await Incident.findOne({ serviceId: service._id, status: 'OPEN' }).sort({ startedAt: -1 });
  if (active) {
    const resolvedAt = new Date();
    active.status = 'RESOLVED';
    active.resolvedAt = resolvedAt;
    active.duration = resolvedAt.getTime() - active.startedAt.getTime();
    await active.save();
  }
}

module.exports = { recordFailure, recordDegraded, recordRecovery };
