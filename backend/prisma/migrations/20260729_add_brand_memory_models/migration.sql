-- CreateTable
CREATE TABLE "BrandMemory" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "memoryType" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "description" TEXT,
    "confidenceScore" DECIMAL(65,30) NOT NULL DEFAULT 0.5,
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "successCount" INTEGER NOT NULL DEFAULT 0,
    "failureCount" INTEGER NOT NULL DEFAULT 0,
    "sourceType" TEXT NOT NULL DEFAULT 'user_provided',
    "sourceId" TEXT,
    "discoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "BrandMemory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GenerationContext" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "userPrompt" TEXT NOT NULL,
    "generationMode" TEXT NOT NULL DEFAULT 'ai',
    "selectedFormats" TEXT[],
    "brandKitId" TEXT,
    "promptTemplateId" TEXT,
    "optimizedPrompt" TEXT NOT NULL,
    "contextScore" DECIMAL(65,30),
    "brandMemoriesUsed" TEXT[],
    "userApproved" BOOLEAN,
    "userFeedback" TEXT,
    "qualityScore" DECIMAL(65,30),
    "generationDurationMs" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GenerationContext_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrainState" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "totalMemories" INTEGER NOT NULL DEFAULT 0,
    "activeMemories" INTEGER NOT NULL DEFAULT 0,
    "avgConfidence" DECIMAL(65,30) NOT NULL DEFAULT 0.5,
    "successRate" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "lastLearningAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrainState_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BrandMemory_clientId_memoryType_idx" ON "BrandMemory"("clientId", "memoryType");

-- CreateIndex
CREATE INDEX "BrandMemory_clientId_isActive_idx" ON "BrandMemory"("clientId", "isActive");

-- CreateIndex
CREATE INDEX "BrandMemory_clientId_value_idx" ON "BrandMemory"("clientId", "value");

-- CreateIndex
CREATE INDEX "BrandMemory_confidenceScore_idx" ON "BrandMemory"("confidenceScore");

-- CreateIndex
CREATE INDEX "BrandMemory_discoveredAt_idx" ON "BrandMemory"("discoveredAt");

-- CreateIndex
CREATE INDEX "GenerationContext_clientId_createdAt_idx" ON "GenerationContext"("clientId", "createdAt");

-- CreateIndex
CREATE INDEX "GenerationContext_userApproved_idx" ON "GenerationContext"("userApproved");

-- CreateIndex
CREATE UNIQUE INDEX "BrainState_clientId_key" ON "BrainState"("clientId");

-- AddForeignKey
ALTER TABLE "BrandMemory" ADD CONSTRAINT "BrandMemory_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GenerationContext" ADD CONSTRAINT "GenerationContext_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrainState" ADD CONSTRAINT "BrainState_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

