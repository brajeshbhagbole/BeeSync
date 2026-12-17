module.exports = function errorHandler(err, _req, res, _next) {
  const status = err.status
    || (err.code === 'LIMIT_FILE_SIZE' ? 413 : null)
    || (err.name === 'ValidationError' || err.name === 'CastError' ? 400 : null)
    || (err.code === 11000 ? 409 : 500);
  if (status >= 500) console.error(err.message);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
};
