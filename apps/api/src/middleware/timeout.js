const DEFAULT_MS = 30 * 1000;
const UPLOAD_MS = 15 * 60 * 1000;

// No request may hang forever. Uploads get longer because a 250 MB video takes time.
export const requestTimeout = ({ ms = DEFAULT_MS, uploadMs = UPLOAD_MS } = {}) => (req, res, next) => {
  const isUpload = req.is('multipart/form-data');
  const timer = setTimeout(() => {
    if (res.headersSent) return;
    req.log?.error({ route: req.originalUrl.split('?')[0] }, 'request timed out');
    res.status(503).json({ error: 'This took too long. Please try again.' });
    // The slow handler may still finish later; its answer has nowhere to go.
    res.json = res.send = () => res;
  }, isUpload ? uploadMs : ms);
  res.once('close', () => clearTimeout(timer));
  next();
};
