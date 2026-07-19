-- AlterTable
ALTER TABLE "Poster" ADD COLUMN     "backupLocation" TEXT NOT NULL DEFAULT 'cache_only',
ADD COLUMN     "backupReason" TEXT;

-- AlterTable
ALTER TABLE "PosterSet" ADD COLUMN     "renderErrors" TEXT;
