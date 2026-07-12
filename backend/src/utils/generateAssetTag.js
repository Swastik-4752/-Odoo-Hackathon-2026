// Generates sequential asset tags: AF-0001, AF-0002, ...
// Accepts a Prisma client (or transaction client) so it can run inside transactions.
async function generateAssetTag(db) {
  const last = await db.asset.findFirst({
    orderBy: { assetTag: 'desc' },
    select: { assetTag: true },
  });
  const lastNum = last ? parseInt(last.assetTag.split('-')[1], 10) : 0;
  return `AF-${String(lastNum + 1).padStart(4, '0')}`;
}

module.exports = generateAssetTag;
