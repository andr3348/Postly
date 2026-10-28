# syntax=docker/dockerfile:1.7

# Backend de Postly para Render (Docker). El contexto de build es la raíz del
# monorepo; este Dockerfile solo publica el API + @postly/database.
FROM node:24-bookworm-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@11.25.0 --activate
WORKDIR /app

FROM base AS build
# argon2 puede necesitar compilar; Prisma necesita openssl para generate.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ openssl \
  && rm -rf /var/lib/apt/lists/*

# Manifiestos primero para aprovechar la caché de Render/Docker.
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/database/package.json packages/database/
COPY packages/eslint-config/package.json packages/eslint-config/
COPY packages/typescript-config/package.json packages/typescript-config/
COPY packages/ui/package.json packages/ui/
RUN pnpm install --frozen-lockfile

COPY . .
# `dist` está gitignored y `pnpm deploy` no lo copia.
RUN pnpm --filter database run build \
  && pnpm --filter api run build \
  && pnpm --filter api deploy --prod --legacy /app/runtime \
  && cp -a /app/apps/api/dist /app/runtime/dist \
  && cp /app/apps/api/prisma.runtime.config.mjs /app/runtime/prisma.runtime.config.mjs \
  && cp /app/apps/api/docker-entrypoint.sh /app/runtime/docker-entrypoint.sh \
  && chmod +x /app/runtime/docker-entrypoint.sh

# pnpm deja el CLI de Prisma en el store virtual (dev dependency de
# @postly/database). Se expone para que Render pueda correr migraciones antes
# del deploy con `node node_modules/prisma/build/index.js migrate deploy ...`.
RUN set -eux; \
  prisma_dir="$(find /app/runtime/node_modules/.pnpm -maxdepth 4 -type d -path '*/node_modules/prisma' | head -n 1)"; \
  test -n "$prisma_dir"; \
  ln -s "${prisma_dir#/app/runtime/node_modules/}" /app/runtime/node_modules/prisma

# El deploy incluye fuentes y tests; no se necesitan en runtime.
RUN rm -rf \
  /app/runtime/src \
  /app/runtime/test \
  /app/runtime/tsconfig*.json \
  /app/runtime/vitest*.ts \
  /app/runtime/nest-cli.json \
  /app/runtime/README.md \
  /app/runtime/.env.example \
  /app/runtime/oxlint.json \
  /app/runtime/.prettierrc

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates openssl \
  && rm -rf /var/lib/apt/lists/*

COPY --from=build /app/runtime/ ./

# Render inyecta PORT (default 10000); main.ts ya lo respeta.
EXPOSE 10000
CMD ["/app/docker-entrypoint.sh"]
