-- CreateTable
CREATE TABLE "PromptTemplate" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT,
    "textPrompt" TEXT NOT NULL,
    "mediaPrompt" TEXT NOT NULL,
    "defaultPlatform" "Platform",
    "defaultFormat" "PublicationFormat",
    "defaultMediaType" "MediaType",
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PromptTemplate_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Publication"
ADD COLUMN "promptTemplateId" TEXT;

-- CreateIndex
CREATE INDEX "PromptTemplate_brandId_isActive_sortOrder_idx" ON "PromptTemplate"("brandId", "isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "Publication_promptTemplateId_idx" ON "Publication"("promptTemplateId");

-- AddForeignKey
ALTER TABLE "PromptTemplate" ADD CONSTRAINT "PromptTemplate_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Publication" ADD CONSTRAINT "Publication_promptTemplateId_fkey" FOREIGN KEY ("promptTemplateId") REFERENCES "PromptTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
