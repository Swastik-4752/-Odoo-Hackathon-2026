-- Add QR code identifier to assets
ALTER TABLE "Asset" ADD COLUMN "qrCode" TEXT;
CREATE UNIQUE INDEX "Asset_qrCode_key" ON "Asset"("qrCode");

-- Employee-initiated return requests on allocations
ALTER TABLE "Allocation" ADD COLUMN "returnRequested" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Allocation" ADD COLUMN "returnRequestNote" TEXT;
