/**
 * Configuración de Prisma para la imagen de Render.
 *
 * No importa dotenv a propósito: en Render las variables llegan por entorno.
 * Las rutas son relativas a /app (WORKDIR), donde `pnpm deploy` dejó el
 * paquete @postly/database con schema.prisma y migrations.
 */
export default {
  schema: './node_modules/@postly/database/prisma/schema.prisma',
  migrations: {
    path: './node_modules/@postly/database/prisma/migrations',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
};
