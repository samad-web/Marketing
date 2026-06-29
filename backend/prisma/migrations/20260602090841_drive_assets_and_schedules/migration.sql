-- CreateTable
CREATE TABLE "DriveAsset" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "driveFileId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT,
    "webViewLink" TEXT,
    "webContentLink" TEXT,
    "thumbnailLink" TEXT,
    "sizeBytes" INTEGER,
    "source" TEXT NOT NULL DEFAULT 'drive',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "driveModifiedAt" TIMESTAMP(3),

    CONSTRAINT "DriveAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssetSchedule" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "caption" TEXT,
    "recipientGroup" TEXT,
    "frequency" "Frequency" NOT NULL DEFAULT 'once',
    "scheduledFor" TIMESTAMP(3) NOT NULL,
    "nextFireAt" TIMESTAMP(3),
    "status" "SetStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AssetSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DriveAsset_driveFileId_key" ON "DriveAsset"("driveFileId");

-- CreateIndex
CREATE INDEX "DriveAsset_clientId_idx" ON "DriveAsset"("clientId");

-- CreateIndex
CREATE INDEX "AssetSchedule_nextFireAt_idx" ON "AssetSchedule"("nextFireAt");

-- CreateIndex
CREATE INDEX "AssetSchedule_clientId_status_idx" ON "AssetSchedule"("clientId", "status");

-- AddForeignKey
ALTER TABLE "DriveAsset" ADD CONSTRAINT "DriveAsset_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetSchedule" ADD CONSTRAINT "AssetSchedule_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetSchedule" ADD CONSTRAINT "AssetSchedule_assetId_fkey" FOREIGN KEY ("assetId") REFERENCES "DriveAsset"("id") ON DELETE CASCADE ON UPDATE CASCADE;
