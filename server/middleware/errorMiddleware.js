function notFound(req, res) {
  res.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found' } });
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const isUrlError = /URL|hostname|network|private|credentials|HTTP/i.test(error.message);
  const status = error.status || (isUrlError ? 400 : 500);
  res.status(status).json({
    success: false,
    error: {
      code: status === 400 ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR',
      message: status === 400 ? error.message : 'An unexpected server error occurred'
    }
  });
}

module.exports = { notFound, errorHandler };
