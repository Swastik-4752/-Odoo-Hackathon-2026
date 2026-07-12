const ApiError = require('../utils/apiError');

function notFound(req, res) {
  res.status(404).json({ success: false, error: `Route not found: ${req.method} ${req.originalUrl}`, code: 'ROUTE_NOT_FOUND' });
}

// Central error handler — every error in the app funnels through here
// so the client always receives the same response shape.
function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Prisma known errors worth translating
  if (err.code === 'P2002') {
    return res.status(409).json({
      success: false,
      error: `A record with this ${(err.meta?.target || []).join(', ')} already exists`,
      code: 'DUPLICATE',
    });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ success: false, error: 'Resource not found', code: 'NOT_FOUND' });
  }

  console.error('[UNHANDLED ERROR]', err);
  res.status(500).json({ success: false, error: 'Internal server error', code: 'INTERNAL' });
}

// Wrap async route handlers so thrown errors reach errorHandler
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = { errorHandler, notFound, asyncHandler };
