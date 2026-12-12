const mongoose = require('mongoose');

const runbookSchema = new mongoose.Schema({
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceEndpoint', required: true, index: true },
  title: { type: String, required: true, trim: true, minlength: 2, maxlength: 150 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  steps: [{
    order: { type: Number, required: true, min: 1 },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 500 }
  }]
}, { timestamps: true });

runbookSchema.index({ serviceId: 1, title: 1 });

module.exports = mongoose.model('Runbook', runbookSchema);
