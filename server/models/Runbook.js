const mongoose = require('mongoose');

const runbookStepSchema = new mongoose.Schema({
  order: {
    type: Number,
    required: true,
    min: 1,
    validate: { validator: Number.isInteger, message: 'Step order must be a positive integer' }
  },
  text: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 }
}, { _id: false });

const runbookSchema = new mongoose.Schema({
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceEndpoint', required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  steps: {
    type: [runbookStepSchema],
    required: true,
    validate: { validator: (steps) => steps.length > 0, message: 'At least one troubleshooting step is required' }
  }
}, { timestamps: true });

runbookSchema.index({ serviceId: 1, title: 1 });

module.exports = mongoose.model('Runbook', runbookSchema);
