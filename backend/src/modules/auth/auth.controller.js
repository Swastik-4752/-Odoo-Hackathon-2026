const { asyncHandler } = require('../../middleware/errorHandler');
const service = require('./auth.service');

exports.signup = asyncHandler(async (req, res) => {
  const user = await service.signup(req.body);
  res.status(201).json({ success: true, data: user, message: 'Account created. You can now log in.' });
});

exports.login = asyncHandler(async (req, res) => {
  const result = await service.login(req.body);
  res.json({ success: true, data: result, message: 'Logged in' });
});

exports.me = asyncHandler(async (req, res) => {
  const user = await service.me(req.user.id);
  res.json({ success: true, data: user });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  await service.forgotPassword(req.body.email);
  // Same response whether or not the email exists — do not leak accounts.
  res.json({ success: true, message: 'If that email exists, a reset token has been issued (check server console in this demo).' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  await service.resetPassword(req.body);
  res.json({ success: true, message: 'Password has been reset. Please log in.' });
});
