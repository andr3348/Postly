-- CreateTable
CREATE TABLE "BrandAiSettings" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "geminiApiKey" TEXT,
    "geminiTextModel" TEXT,
    "geminiTextFallbackModel" TEXT,
    "falKey" TEXT,
    "falImageModel" TEXT,
    "falVideoModel" TEXT,
    "falPollIntervalMs" INTEGER,
    "falTimeoutMs" INTEGER,
    "r2AccountId" TEXT,
    "r2AccessKeyId" TEXT,
    "r2SecretAccessKey" TEXT,
    "r2Bucket" TEXT,
    "r2PublicBaseUrl" TEXT,
    "r2Endpoint" TEXT,
    "r2MaxUploadBytes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrandAiSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BrandAiSettings_brandId_key" ON "BrandAiSettings"("brandId");

-- AddForeignKey
ALTER TABLE "BrandAiSettings" ADD CONSTRAINT "BrandAiSettings_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;
