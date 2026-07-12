const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const prisma = require('../../config/db');
const ApiError = require('../../utils/apiError');
const logActivity = require('../../utils/activityLogger');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '12h',
  });
}

const publicUser = { id: true, name: true, email: true, role: true, departmentId: true, isActive: true };

exports.signup = async ({ name, email, password }) => {
  if (!name || !name.trim()) throw ApiError.badRequest('Name is required');
  if (!email || !EMAIL_RE.test(email)) throw ApiError.badRequest('A valid email is required');
  if (!password || password.length < 6) throw ApiError.badRequest('Password must be at least 6 characters');

  const existing = await prisma.employee.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) throw ApiError.conflict('An account with this email already exists', 'EMAIL_TAKEN');

  // Role is hardcoded server-side: everyone signs up as EMPLOYEE.
  // Only an Admin can promote from the Employee Directory.
  const user = await prisma.employee.create({
    data: {
      name: name.trim(),
      email: email.toLowerCase(),
      passwordHash: await bcrypt.hash(password, 10),
      role: 'EMPLOYEE',
    },
    select: publicUser,
  });
  logActivity(user.id, 'SIGNED_UP', 'Employee', user.id);
  return user;
};

exports.login = async ({ email, password }) => {
  if (!email || !password) throw ApiError.badRequest('Email and password are required');

  const user = await prisma.employee.findUnique({ where: { email: email.toLowerCase() } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');

  const token = signToken(user);
  const { passwordHash, resetToken, resetTokenExpiry, ...safe } = user;
  return { token, user: safe };
};

exports.me = async (id) => {
  return prisma.employee.findUnique({
    where: { id },
    select: { ...publicUser, department: { select: { id: true, name: true, code: true } } },
  });
};

exports.forgotPassword = async (email) => {
  if (!email) throw ApiError.badRequest('Email is required');
  const user = await prisma.employee.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) return; // silent — don't reveal which emails exist

  const token = crypto.randomBytes(24).toString('hex');
  await prisma.employee.update({
    where: { id: user.id },
    data: { resetToken: token, resetTokenExpiry: new Date(Date.now() + 30 * 60 * 1000) },
  });
  // No email service in a local demo — surface the token on the server console.
  console.log(`[PASSWORD RESET] token for ${email}: ${token}`);
};

exports.resetPassword = async ({ token, password }) => {
  if (!token || !password || password.length < 6) {
    throw ApiError.badRequest('Token and a password of at least 6 characters are required');
  }
  const user = await prisma.employee.findFirst({
    where: { resetToken: token, resetTokenExpiry: { gt: new Date() } },
  });
  if (!user) throw ApiError.badRequest('Invalid or expired reset token');

  await prisma.employee.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(password, 10), resetToken: null, resetTokenExpiry: null },
  });
};
