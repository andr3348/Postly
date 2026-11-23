-- CreateEnum
CREATE TYPE "PublicationAuditAction" AS ENUM ('CREATED', 'SUBMITTED', 'APPROVED', 'REJECTED', 'RETRIED', 'DISPATCHED', 'REPORTED', 'EXPIRED');

-- CreateTable
CREATE TABLE "PublicationAuditEvent" (
    "id" TEXT NOT NULL,
    "publicationId" TEXT NOT NULL,
    "actorUserId" TEXT,
    "action" "PublicationAuditAction" NOT NULL,
    "fromStatus" "PublicationStatus",
    "toStatus" "PublicationStatus",
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublicationAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PublicationAuditEvent_publicationId_createdAt_idx" ON "PublicationAuditEvent"("publicationId", "createdAt");

-- CreateIndex
CREATE INDEX "PublicationAuditEvent_actorUserId_createdAt_idx" ON "PublicationAuditEvent"("actorUserId", "createdAt");

-- AddForeignKey
ALTER TABLE "PublicationAuditEvent" ADD CONSTRAINT "PublicationAuditEvent_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "Publication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicationAuditEvent" ADD CONSTRAINT "PublicationAuditEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
