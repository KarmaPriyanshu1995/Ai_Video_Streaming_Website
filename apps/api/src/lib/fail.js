// The one way a route reports an unexpected error: log the cause, tell the visitor little.
export function fail(res, err, message) {
  if (err?.name === 'CastError') return res.status(400).json({ error: 'Invalid ID or value' });
  if (err?.name === 'ValidationError') {
    const fields = Object.keys(err.errors || {}).join(', ');
    return res.status(400).json({ error: `Please check what you entered: ${fields} is missing or not valid.` });
  }
  const status = err?.status || 500;
  res.log?.[status >= 500 ? 'error' : 'warn']({ err }, message);
  return res.status(status).json({ error: err?.status ? err.message : message });
}
