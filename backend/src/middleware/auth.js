const jwt = require('jsonwebtoken');
const prisma = require('../config/db');
const ApiError = require('../utils/apiError');
const { asyncHandler } = require('./errorHandler');

// Verifies the JWT and loads the current user from the database.
// Role is always taken from the DB row, never trusted from the client.
const auth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw ApiError.unauthorized('Missing bearer token');

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw ApiError.unauthorized('Invalid or expired token');
  }

  const user = await prisma.employee.findUnique({
    where: { id: payload.sub },
    select: { id: true, name: true, email: true, role: true, departmentId: true, isActive: true },
  });
  if (!user || !user.isActive) throw ApiError.unauthorized('Account is inactive or no longer exists');

  req.user = user;
  next();
});

module.exports = auth;
