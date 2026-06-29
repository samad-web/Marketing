-- CreateEnum
CREATE TYPE "Frequency" AS ENUM ('once', 'daily', 'weekly', 'monthly', 'yearly');

-- CreateEnum
CREATE TYPE "SheetAuthMode" AS ENUM ('service_account', 'oauth');

-- CreateEnum
CREATE TYPE "SetStatus" AS ENUM ('pending', 'queued', 'sent', 'failed', 'skipped');

-- CreateEnum
CREATE TYPE "PosterStatus" AS ENUM ('pending', 'queued', 'sent', 'failed', 'skipped');

-- CreateEnum
CREATE TYPE "SendStatus" AS ENUM ('sent', 'failed', 'queued', 'skipped');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('ok', 'nochange', 'error');

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('Admin', 'Editor', 'Viewer');

-- CreateTable
CREATE TABLE "Client" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "evolutionUrl" TEXT,
    "evolutionApiKey" TEXT,
    "evolutionInstance" TEXT,
    "sheetId" TEXT,
    "sheetRange" TEXT DEFAULT 'A1:H',
    "sheetAuthMode" "SheetAuthMode" NOT NULL DEFAULT 'service_account',
    "googleOAuthRefreshToken" TEXT,
    "driveFolderId" TEXT,
    "waFormatId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialFormat" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "SocialFormat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PosterTemplate" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "baseFilePath" TEXT,
    "baseWidth" INTEGER NOT NULL DEFAULT 1080,
    "baseHeight" INTEGER NOT NULL DEFAULT 1080,
    "safeZoneJson" JSONB NOT NULL,
    "layersJson" JSONB NOT NULL,
    "defaultFormats" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PosterTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PosterSet" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "sourceRowHash" TEXT NOT NULL,
    "caption" TEXT,
    "dataJson" JSONB NOT NULL,
    "recipientGroup" TEXT,
    "scheduledFor" TIMESTAMP(3),
    "nextFireAt" TIMESTAMP(3),
    "frequency" "Frequency" NOT NULL DEFAULT 'once',
    "recurrenceRule" TEXT,
    "status" "SetStatus" NOT NULL DEFAULT 'pending',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PosterSet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Poster" (
    "id" TEXT NOT NULL,
    "setId" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "formatId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "localCachePath" TEXT,
    "driveFileId" TEXT,
    "driveViewUrl" TEXT,
    "driveDownloadUrl" TEXT,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "fileSizeBytes" INTEGER,
    "status" "PosterStatus" NOT NULL DEFAULT 'pending',
    "lastAttemptAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Poster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recipient" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "groupTag" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "valid" BOOLEAN NOT NULL DEFAULT true,
    "lastSentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Recipient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SendLog" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "setId" TEXT,
    "recipientId" TEXT,
    "phone" TEXT NOT NULL,
    "format" TEXT NOT NULL,
    "status" "SendStatus" NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "latencyMs" INTEGER,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SendLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncLog" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "added" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "status" "SyncStatus" NOT NULL,
    "durationMs" INTEGER,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'Viewer',
    "clientIds" TEXT[],
    "lastActiveAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Client_slug_key" ON "Client"("slug");

-- CreateIndex
CREATE INDEX "Client_slug_idx" ON "Client"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "SocialFormat_slug_key" ON "SocialFormat"("slug");

-- CreateIndex
CREATE INDEX "PosterTemplate_clientId_idx" ON "PosterTemplate"("clientId");

-- CreateIndex
CREATE INDEX "PosterSet_clientId_status_idx" ON "PosterSet"("clientId", "status");

-- CreateIndex
CREATE INDEX "PosterSet_nextFireAt_idx" ON "PosterSet"("nextFireAt");

-- CreateIndex
CREATE UNIQUE INDEX "PosterSet_clientId_sourceRowHash_key" ON "PosterSet"("clientId", "sourceRowHash");

-- CreateIndex
CREATE INDEX "Poster_clientId_status_idx" ON "Poster"("clientId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Poster_setId_formatId_key" ON "Poster"("setId", "formatId");

-- CreateIndex
CREATE INDEX "Recipient_clientId_groupTag_idx" ON "Recipient"("clientId", "groupTag");

-- CreateIndex
CREATE INDEX "Recipient_clientId_active_idx" ON "Recipient"("clientId", "active");

-- CreateIndex
CREATE INDEX "SendLog_clientId_status_idx" ON "SendLog"("clientId", "status");

-- CreateIndex
CREATE INDEX "SendLog_createdAt_idx" ON "SendLog"("createdAt");

-- CreateIndex
CREATE INDEX "SyncLog_clientId_createdAt_idx" ON "SyncLog"("clientId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- AddForeignKey
ALTER TABLE "PosterTemplate" ADD CONSTRAINT "PosterTemplate_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosterSet" ADD CONSTRAINT "PosterSet_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PosterSet" ADD CONSTRAINT "PosterSet_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "PosterTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Poster" ADD CONSTRAINT "Poster_setId_fkey" FOREIGN KEY ("setId") REFERENCES "PosterSet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Poster" ADD CONSTRAINT "Poster_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Poster" ADD CONSTRAINT "Poster_formatId_fkey" FOREIGN KEY ("formatId") REFERENCES "SocialFormat"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recipient" ADD CONSTRAINT "Recipient_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SendLog" ADD CONSTRAINT "SendLog_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SendLog" ADD CONSTRAINT "SendLog_setId_fkey" FOREIGN KEY ("setId") REFERENCES "PosterSet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SendLog" ADD CONSTRAINT "SendLog_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "Recipient"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SyncLog" ADD CONSTRAINT "SyncLog_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
