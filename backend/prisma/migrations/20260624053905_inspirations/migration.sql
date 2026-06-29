-- CreateTable
CREATE TABLE "InspirationCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "stylePrompt" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InspirationCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Inspiration" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    "sizeBytes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Inspiration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_ClientInspirationCategories" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "InspirationCategory_slug_key" ON "InspirationCategory"("slug");

-- CreateIndex
CREATE INDEX "InspirationCategory_slug_idx" ON "InspirationCategory"("slug");

-- CreateIndex
CREATE INDEX "Inspiration_categoryId_idx" ON "Inspiration"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "_ClientInspirationCategories_AB_unique" ON "_ClientInspirationCategories"("A", "B");

-- CreateIndex
CREATE INDEX "_ClientInspirationCategories_B_index" ON "_ClientInspirationCategories"("B");

-- AddForeignKey
ALTER TABLE "Inspiration" ADD CONSTRAINT "Inspiration_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "InspirationCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ClientInspirationCategories" ADD CONSTRAINT "_ClientInspirationCategories_A_fkey" FOREIGN KEY ("A") REFERENCES "Client"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_ClientInspirationCategories" ADD CONSTRAINT "_ClientInspirationCategories_B_fkey" FOREIGN KEY ("B") REFERENCES "InspirationCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
