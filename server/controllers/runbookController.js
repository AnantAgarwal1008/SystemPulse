const Runbook = require('../models/Runbook');
const ServiceEndpoint = require('../models/ServiceEndpoint');
const mongoose = require('mongoose');
const asyncHandler = require('../utils/asyncHandler');

exports.list = asyncHandler(async (req, res) => {
  const filter = req.query.serviceId ? { serviceId: req.query.serviceId } : {};
  const runbooks = await Runbook.find(filter).populate('serviceId', 'name').sort({ title: 1 });
  res.json({ success: true, data: runbooks });
});

exports.get = asyncHandler(async (req, res) => {
  const runbook = await Runbook.findById(req.params.id).populate('serviceId', 'name');
  if (!runbook) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Runbook not found' } });
  res.json({ success: true, data: runbook });
});

exports.create = asyncHandler(async (req, res) => {
  try {
    const data = normalizeRunbook(req.body);
    await validateService(data.serviceId);
    const runbook = await Runbook.create(data);
    res.status(201).json({ success: true, data: runbook });
  } catch (error) {
    if (error.status === 400 || error.name === 'ValidationError') {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: error.message } });
    }
    throw error;
  }
});

exports.update = asyncHandler(async (req, res) => {
  try {
    const data = normalizeRunbook(req.body);
    await validateService(data.serviceId);
    const runbook = await Runbook.findById(req.params.id);
    if (!runbook) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Runbook not found' } });
    runbook.set(data);
    await runbook.save();
    res.json({ success: true, data: runbook });
  } catch (error) {
    if (error.status === 400 || error.name === 'ValidationError') {
      return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: error.message } });
    }
    throw error;
  }
});

exports.remove = asyncHandler(async (req, res) => {
  const runbook = await Runbook.findByIdAndDelete(req.params.id);
  if (!runbook) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Runbook not found' } });
  res.json({ success: true, data: { deleted: true } });
});

function normalizeRunbook(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw validationError('A runbook object is required');
  }
  if (!Array.isArray(body.steps) || body.steps.length === 0) {
    throw validationError('At least one troubleshooting step is required');
  }
  const steps = body.steps.map((step, index) => {
    if (!step || typeof step !== 'object' || Array.isArray(step) || typeof step.text !== 'string' || !step.text.trim()) {
      throw validationError(`Step ${index + 1} must contain nonblank text`);
    }
    const order = step.order === undefined ? index + 1 : Number(step.order);
    if (!Number.isInteger(order) || order < 1) {
      throw validationError(`Step ${index + 1} must have a positive integer order`);
    }
    return { order, text: step.text.trim() };
  });
  if (new Set(steps.map((step) => step.order)).size !== steps.length) {
    throw validationError('Step orders must be unique');
  }
  return { serviceId: body.serviceId, title: body.title, description: body.description, steps };
}

async function validateService(serviceId) {
  if (!mongoose.Types.ObjectId.isValid(serviceId)) {
    throw validationError('A valid serviceId is required');
  }
  if (!await ServiceEndpoint.exists({ _id: serviceId })) {
    throw validationError('The referenced service does not exist');
  }
}

function validationError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}
