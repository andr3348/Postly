-- Biblioteca de medios: publicaciones de una marca ordenadas por fecha.
CREATE INDEX "Publication_brandId_createdAt_idx" ON "Publication"("brandId", "createdAt");
