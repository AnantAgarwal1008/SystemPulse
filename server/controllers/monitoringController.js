const PingLog = require('../models/PingLog');
const { performCheck } = require('../services/healthCheckService');
const dashboardService = require('../services/dashboardService');
const asyncHandler = require('../utils/asyncHandler');

exports.overview = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await dashboardService.getOverview() });
});

exports.history = asyncHandler(async (req, res) => {
  const ranges = { '1h': 1, '24h': 24, '7d': 168, '30d': 720 };
  const hours = ranges[req.query.range] || 24;
  const from = new Date(Date.now() - hours * 60 * 60 * 1000);
  const history = await PingLog.find({ serviceId: req.params.serviceId, checkedAt: { $gte: from } })
    .sort({ checkedAt: 1 })
    .limit(5000);
  res.json({ success: true, data: history });
});

exports.manualCheck = asyncHandler(async (req, res) => {
  const service = await performCheck(req.params.serviceId);
  if (!service) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND_OR_DISABLED', message: 'Service not found or disabled' } });
  const latest = await PingLog.findOne({ serviceId: service._id }).sort({ checkedAt: -1 });
  res.json({ success: true, data: { service, latest } });
});
