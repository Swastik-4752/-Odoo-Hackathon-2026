const router = require('express').Router();
const { asyncHandler } = require('../../middleware/errorHandler');
const ApiError = require('../../utils/apiError');

// One-time seed endpoint — protected by SEED_SECRET env var.
// Call once after deploy, then remove SEED_SECRET from Railway vars to disable it.
router.post('/', asyncHandler(async (req, res) => {
  const secret = process.env.SEED_SECRET;
  if (!secret || req.headers['x-seed-secret'] !== secret) {
    throw ApiError.forbidden('Missing or invalid seed secret');
  }

  // Import and run seed inline
  const { PrismaClient } = require('@prisma/client');
  const bcrypt = require('bcryptjs');
  const prisma = new PrismaClient();

  try {
    const seed = require('../../../prisma/seed-fn');
    await seed(prisma, bcrypt);
    res.json({ success: true, message: 'Database seeded successfully' });
  } finally {
    await prisma.$disconnect();
  }
}));

module.exports = router;
