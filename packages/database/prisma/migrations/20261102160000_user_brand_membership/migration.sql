-- Marca asignada a cada usuario. `NULL` = ADMIN bootstrap global.
ALTER TABLE "User" ADD COLUMN "brandId" TEXT;

CREATE INDEX "User_brandId_idx" ON "User"("brandId");

ALTER TABLE "User"
ADD CONSTRAINT "User_brandId_fkey"
FOREIGN KEY ("brandId") REFERENCES "Brand"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
