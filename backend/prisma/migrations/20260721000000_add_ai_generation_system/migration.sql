-- CreateTable ClientBrandProfile
CREATE TABLE "ClientBrandProfile" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "businessName" TEXT NOT NULL DEFAULT '',
    "industry" TEXT NOT NULL DEFAULT '',
    "subIndustry" TEXT,
    "businessDescription" TEXT,
    "personality" TEXT,
    "preferredStyle" TEXT,
    "preferredTone" TEXT,
    "colorPalette" JSONB,
    "preferredImagery" TEXT[],
    "preferredComposition" TEXT,
    "targetAudience" TEXT,
    "campaignGoals" TEXT[],
    "keywords" TEXT[],
    "negativeKeywords" TEXT[],
    "visualQuality" TEXT,
    "lightingPreference" TEXT,
    "aspectRatioPreference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedBy" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "generationCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ClientBrandProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable AIGenerationHistory
CREATE TABLE "AIGenerationHistory" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "userPrompt" TEXT NOT NULL,
    "optimizedPrompt" TEXT NOT NULL,
    "industryDetected" TEXT,
    "styleUsed" TEXT,
    "compositionUsed" TEXT,
    "generationMethod" TEXT NOT NULL DEFAULT 'ai',
    "openAIModel" TEXT,
    "openAIImageUrl" TEXT,
    "posterSetId" TEXT,
    "qualityScore" DECIMAL(65,30),
    "qualityChecksPassed" BOOLEAN,
    "qualityCheckDetails" JSONB,
    "aiReviewScore" DECIMAL(65,30),
    "aiReviewDetails" JSONB,
    "userFeedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "durationMs" INTEGER,

    CONSTRAINT "AIGenerationHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable PromptHistory
CREATE TABLE "PromptHistory" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "userPrompt" TEXT NOT NULL,
    "optimizedPrompt" TEXT NOT NULL,
    "generationAttempts" INTEGER NOT NULL DEFAULT 1,
    "successCount" INTEGER NOT NULL DEFAULT 0,
    "successRate" DECIMAL(65,30),
    "userLikes" INTEGER NOT NULL DEFAULT 0,
    "userRejects" INTEGER NOT NULL DEFAULT 0,
    "avgQualityScore" DECIMAL(65,30),
    "industry" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),

    CONSTRAINT "PromptHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable FeedbackTracker
CREATE TABLE "FeedbackTracker" (
    "id" TEXT NOT NULL,
    "generationId" TEXT,
    "clientId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "actionContext" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FeedbackTracker_pkey" PRIMARY KEY ("id")
);

-- CreateTable StylePreset
CREATE TABLE "StylePreset" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "colorTone" TEXT,
    "photographyStyle" TEXT,
    "composition" TEXT,
    "promptKeywords" TEXT[],
    "applicableIndustries" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "StylePreset_pkey" PRIMARY KEY ("id")
);

-- CreateTable CompositionPreset
CREATE TABLE "CompositionPreset" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "aspectRatios" TEXT[],
    "promptInstructions" TEXT,
    "safeZone" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "CompositionPreset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex ClientBrandProfile_clientId_key
CREATE UNIQUE INDEX "ClientBrandProfile_clientId_key" ON "ClientBrandProfile"("clientId");

-- CreateIndex ClientBrandProfile_clientId_idx
CREATE INDEX "ClientBrandProfile_clientId_idx" ON "ClientBrandProfile"("clientId");

-- CreateIndex AIGenerationHistory_clientId_createdAt_idx
CREATE INDEX "AIGenerationHistory_clientId_createdAt_idx" ON "AIGenerationHistory"("clientId", "createdAt");

-- CreateIndex AIGenerationHistory_userFeedback_idx
CREATE INDEX "AIGenerationHistory_userFeedback_idx" ON "AIGenerationHistory"("userFeedback");

-- CreateIndex PromptHistory_clientId_idx
CREATE INDEX "PromptHistory_clientId_idx" ON "PromptHistory"("clientId");

-- CreateIndex FeedbackTracker_clientId_createdAt_idx
CREATE INDEX "FeedbackTracker_clientId_createdAt_idx" ON "FeedbackTracker"("clientId", "createdAt");

-- CreateIndex FeedbackTracker_action_idx
CREATE INDEX "FeedbackTracker_action_idx" ON "FeedbackTracker"("action");

-- CreateIndex StylePreset_isActive_idx
CREATE INDEX "StylePreset_isActive_idx" ON "StylePreset"("isActive");

-- CreateIndex StylePreset_name_key
CREATE UNIQUE INDEX "StylePreset_name_key" ON "StylePreset"("name");

-- CreateIndex CompositionPreset_isActive_idx
CREATE INDEX "CompositionPreset_isActive_idx" ON "CompositionPreset"("isActive");

-- CreateIndex CompositionPreset_name_key
CREATE UNIQUE INDEX "CompositionPreset_name_key" ON "CompositionPreset"("name");

-- AddForeignKey ClientBrandProfile
ALTER TABLE "ClientBrandProfile" ADD CONSTRAINT "ClientBrandProfile_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey AIGenerationHistory
ALTER TABLE "AIGenerationHistory" ADD CONSTRAINT "AIGenerationHistory_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey PromptHistory
ALTER TABLE "PromptHistory" ADD CONSTRAINT "PromptHistory_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey FeedbackTracker
ALTER TABLE "FeedbackTracker" ADD CONSTRAINT "FeedbackTracker_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;
