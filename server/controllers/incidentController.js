const Incident = require('../models/Incident');
const PingLog = require('../models/PingLog');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status.toUpperCase();
  if (req.query.serviceId) filter.serviceId = req.query.serviceId;
  const incidents = await Incident.find(filter).populate('serviceId', 'name url currentStatus').sort({ startedAt: -1 }).limit(200);
  res.json({ success: true, data: incidents });
});

exports.get = asyncHandler(async (req, res) => {
  const incident = await Incident.findById(req.params.id).populate('serviceId', 'name url currentStatus latencyThreshold');
  if (!incident) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Incident not found' } });
  const history = await PingLog.find({ serviceId: incident.serviceId._id })
    .sort({ checkedAt: -1 })
    .limit(100);
  res.json({ success: true, data: { incident, history } });
});
