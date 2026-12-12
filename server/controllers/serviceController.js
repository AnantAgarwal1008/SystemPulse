const ServiceEndpoint = require('../models/ServiceEndpoint');
const PingLog = require('../models/PingLog');
const Incident = require('../models/Incident');
const Runbook = require('../models/Runbook');
const asyncHandler = require('../utils/asyncHandler');
const { validatePublicUrl } = require('../utils/ssrfProtection');

async function normalizeService(body) {
  const data = {};
  for (const key of ['name', 'description', 'url', 'method', 'latencyThreshold', 'monitoringInterval', 'enabled']) {
    if (body[key] !== undefined) data[key] = body[key];
  }
  if (data.url) await validatePublicUrl(data.url);
  return data;
}

exports.list = asyncHandler(async (req, res) => {
  const services = await ServiceEndpoint.find().sort({ createdAt: -1 });
  res.json({ success: true, data: services });
});

exports.get = asyncHandler(async (req, res) => {
  const service = await ServiceEndpoint.findById(req.params.id);
  if (!service) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Service not found' } });
  res.json({ success: true, data: service });
});

exports.create = asyncHandler(async (req, res) => {
  const data = await normalizeService(req.body);
  if (!data.name || !data.url) {
    return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Name and URL are required' } });
  }
  try {
    const service = await ServiceEndpoint.create(data);
    res.status(201).json({ success: true, data: service });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, error: { code: 'DUPLICATE_SERVICE', message: 'A service with this name already exists' } });
    if (error.name === 'ValidationError') return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: error.message } });
    throw error;
  }
});

exports.update = asyncHandler(async (req, res) => {
  const data = await normalizeService(req.body);
  try {
    const service = await ServiceEndpoint.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!service) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Service not found' } });
    res.json({ success: true, data: service });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, error: { code: 'DUPLICATE_SERVICE', message: 'A service with this name already exists' } });
    if (error.name === 'ValidationError') return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: error.message } });
    throw error;
  }
});

exports.toggle = asyncHandler(async (req, res) => {
  const service = await ServiceEndpoint.findById(req.params.id);
  if (!service) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Service not found' } });
  service.enabled = !service.enabled;
  await service.save();
  res.json({ success: true, data: service });
});

exports.remove = asyncHandler(async (req, res) => {
  const service = await ServiceEndpoint.findById(req.params.id);
  if (!service) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Service not found' } });
  await PingLog.deleteMany({ serviceId: service._id });
  await Incident.deleteMany({ serviceId: service._id });
  await Runbook.deleteMany({ serviceId: service._id });
  await service.deleteOne();
  res.json({ success: true, data: { deleted: true } });
});
