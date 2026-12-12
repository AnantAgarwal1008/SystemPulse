const mongoose = require('mongoose');

const serviceEndpointSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 1000, default: '' },
  url: { type: String, required: true, trim: true },
  method: { type: String, enum: ['GET'], default: 'GET' },
  latencyThreshold: { type: Number, min: 100, max: 30000, default: 1000 },
  monitoringInterval: { type: Number, min: 30, max: 3600, default: 30 },
  enabled: { type: Boolean, default: true },
  currentStatus: { type: String, enum: ['UP', 'DEGRADED', 'DOWN'], default: 'DOWN' },
  consecutiveFailures: { type: Number, min: 0, default: 0 },
  lastCheckedAt: Date
}, { timestamps: true });

serviceEndpointSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
serviceEndpointSchema.index({ enabled: 1, monitoringInterval: 1 });
serviceEndpointSchema.index({ currentStatus: 1 });

module.exports = mongoose.model('ServiceEndpoint', serviceEndpointSchema);
