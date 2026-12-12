const mongoose = require('mongoose');

module.exports = (req, res, next) => {
  const id = req.params.id || req.params.serviceId;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_ID', message: 'Invalid resource identifier' } });
  }
  next();
};
