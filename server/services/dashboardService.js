const ServiceEndpoint = require('../models/ServiceEndpoint');
const PingLog = require('../models/PingLog');
const Incident = require('../models/Incident');

exports.getOverview = async function () {
  const [services, totalLogs, recentLogs, recentIncidents, latestLogs] = await Promise.all([
    ServiceEndpoint.find().sort({ name: 1 }),
    PingLog.countDocuments(),
    PingLog.aggregate([
      { $match: { checkedAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } },
      { $group: { _id: null, avgResponseTime: { $avg: '$responseTime' }, total: { $sum: 1 }, successful: { $sum: { $cond: [{ $ne: ['$status', 'DOWN'] }, 1, 0] } } } }
    ]),
    Incident.find().populate('serviceId', 'name').sort({ startedAt: -1 }).limit(10),
    PingLog.aggregate([
      { $sort: { checkedAt: -1 } },
      { $group: { _id: '$serviceId', latestResponseTime: { $first: '$responseTime' } } }
    ])
  ]);
  const metrics = recentLogs[0] || { avgResponseTime: 0, total: 0, successful: 0 };
  const latestByService = new Map(latestLogs.map((item) => [String(item._id), item.latestResponseTime]));
  const servicesWithLatest = services.map((service) => ({
    ...service.toObject(),
    latestResponseTime: latestByService.get(String(service._id)) ?? null
  }));
  return {
    summary: {
      totalServices: services.length,
      healthyServices: services.filter((service) => service.currentStatus === 'UP').length,
      degradedServices: services.filter((service) => service.currentStatus === 'DEGRADED').length,
      downServices: services.filter((service) => service.currentStatus === 'DOWN').length,
      averageResponseTime: Math.round(metrics.avgResponseTime || 0),
      uptime: metrics.total ? Number(((metrics.successful / metrics.total) * 100).toFixed(2)) : 100,
      totalPingLogs: totalLogs
    },
    services: servicesWithLatest,
    recentIncidents
  };
};
