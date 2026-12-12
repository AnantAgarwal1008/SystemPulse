const Runbook = require('../models/Runbook');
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
    const runbook = await Runbook.create(normalizeRunbook(req.body));
    res.status(201).json({ success: true, data: runbook });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: error.message } });
    throw error;
  }
});

exports.update = asyncHandler(async (req, res) => {
  try {
    const runbook = await Runbook.findByIdAndUpdate(req.params.id, normalizeRunbook(req.body), { new: true, runValidators: true });
    if (!runbook) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Runbook not found' } });
    res.json({ success: true, data: runbook });
  } catch (error) {
    if (error.name === 'ValidationError') return res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: error.message } });
    throw error;
  }
});

exports.remove = asyncHandler(async (req, res) => {
  const runbook = await Runbook.findByIdAndDelete(req.params.id);
  if (!runbook) return res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Runbook not found' } });
  res.json({ success: true, data: { deleted: true } });
});

function normalizeRunbook(body) {
  const steps = Array.isArray(body.steps)
    ? body.steps.map((step, index) => ({ order: Number(step.order || index + 1), text: String(step.text || step).trim() })).filter((step) => step.text)
    : [];
  return { serviceId: body.serviceId, title: body.title, description: body.description, steps };
}
