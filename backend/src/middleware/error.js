exports.notFound = (req, res) => res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found` });

exports.errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message;
  if (err.code === 11000) { status = 409; message = 'Duplicate value: resource already exists'; }
  if (err.name === 'CastError') { status = 400; message = 'Invalid ID'; }
  if (status === 500) { console.error(err); message = 'Internal server error'; }
  res.status(status).json({ success: false, message, ...(err.details && { errors: err.details }) });
};
