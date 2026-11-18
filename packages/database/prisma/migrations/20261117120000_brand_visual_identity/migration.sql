-- AlterTable
ALTER TABLE "Brand" ADD COLUMN "brandColors" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "visualStyle" TEXT;
