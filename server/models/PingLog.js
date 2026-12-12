const mongoose = require('mongoose');

const pingLogSchema = new mongoose.Schema({
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceEndpoint', required: true, index: true },
  status: { type: String, enum: ['UP', 'DEGRADED', 'DOWN'], required: true },
  responseTime: { type: Number, min: 0, required: true },
  httpStatusCode: { type: Number, default: null },
  errorMessage: { type: String, maxlength: 500, default: null },
  checkedAt: { type: Date, default: Date.now }
});

pingLogSchema.index({ serviceId: 1, checkedAt: -1 });
pingLogSchema.index({ checkedAt: 1 }, { expireAfterSeconds: Number(process.env.PING_HISTORY_DAYS || 30) * 86400 });

module.exports = mongoose.model('PingLog', pingLogSchema);
