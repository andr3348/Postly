-- Backfill seguro: si la instalación tiene una sola marca, los usuarios
-- MARKETING existentes pasan a pertenecer a ella. Los ADMIN existentes se
-- dejan globales; los nuevos ADMIN se crean siempre con brandId.
UPDATE "User"
SET "brandId" = (SELECT "id" FROM "Brand" ORDER BY "createdAt" ASC LIMIT 1)
WHERE "brandId" IS NULL
  AND "role" = 'MARKETING'
  AND (SELECT COUNT(*) FROM "Brand") = 1;
