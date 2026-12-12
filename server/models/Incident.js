const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceEndpoint', required: true, index: true },
  title: { type: String, required: true, maxlength: 200 },
  description: { type: String, maxlength: 2000, default: '' },
  severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], required: true },
  status: { type: String, enum: ['OPEN', 'RESOLVED'], default: 'OPEN', index: true },
  startedAt: { type: Date, required: true, default: Date.now },
  resolvedAt: Date,
  duration: { type: Number, min: 0 }
}, { timestamps: true });

incidentSchema.index({ serviceId: 1, status: 1 });
incidentSchema.index(
  { serviceId: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: 'OPEN' } }
);
incidentSchema.index({ startedAt: -1 });

module.exports = mongoose.model('Incident', incidentSchema);
