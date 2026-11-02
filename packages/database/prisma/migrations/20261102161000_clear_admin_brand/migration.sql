-- Los ADMIN son globales por definición. Limpia cualquier asignación de
-- marca creada por la versión anterior del panel.
UPDATE "User"
SET "brandId" = NULL
WHERE "role" = 'ADMIN'
  AND "brandId" IS NOT NULL;
