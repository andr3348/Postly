-- Cache persistente de Insights IA por marca. Un solo registro por Brand:
-- se reutiliza mientras el hash del resumen de Analytics no cambie.
CREATE TABLE "AnalyticsInsight" (
    "id" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "recommendations" TEXT[],
    "dataHash" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "tokensUsed" INTEGER,
    "generatedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnalyticsInsight_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AnalyticsInsight_brandId_key" ON "AnalyticsInsight"("brandId");

ALTER TABLE "AnalyticsInsight"
  ADD CONSTRAINT "AnalyticsInsight_brandId_fkey"
  FOREIGN KEY ("brandId") REFERENCES "Brand"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
