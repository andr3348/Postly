-- CreateEnum
CREATE TYPE "LinkedInOAuthSessionStatus" AS ENUM ('PENDING', 'READY', 'FAILED', 'COMPLETED');

-- AlterEnum
ALTER TYPE "AccountAuthType" ADD VALUE 'LINKEDIN_OAUTH';

-- AlterTable
ALTER TABLE "ConnectedAccount" ADD COLUMN     "refreshTokenExpiresAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "LinkedInOAuthSession" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "stateHash" TEXT NOT NULL,
    "status" "LinkedInOAuthSessionStatus" NOT NULL DEFAULT 'PENDING',
    "encryptedPayload" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "stateConsumedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LinkedInOAuthSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LinkedInOAuthSession_stateHash_key" ON "LinkedInOAuthSession"("stateHash");

-- CreateIndex
CREATE INDEX "LinkedInOAuthSession_brandId_userId_idx" ON "LinkedInOAuthSession"("brandId", "userId");

-- CreateIndex
CREATE INDEX "LinkedInOAuthSession_expiresAt_idx" ON "LinkedInOAuthSession"("expiresAt");

-- AddForeignKey
ALTER TABLE "LinkedInOAuthSession" ADD CONSTRAINT "LinkedInOAuthSession_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE CASCADE ON UPDATE CASCADE;
