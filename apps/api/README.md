# API — Postly (`apps/api`)

Backend NestJS 12: autenticación JWT con sesiones revocables, marcas, cuentas
conectadas (Meta/LinkedIn por OAuth), publicaciones con aprobación
human-in-the-loop, despacho para n8n, generación de contenido con IA
(Gemini → fal.ai → Cloudflare R2) y analítica.

El contrato completo vive en [`docs/backend.md`](../../docs/backend.md);
esta guía es solo la puesta en marcha. Todas las rutas van bajo `/api`
(`dispatch`, `generations` y `prompt-templates` bajo `/api/v1`).

## Requisitos

- Node ≥ 24 y pnpm 11.25.0.
- PostgreSQL local levantada y migrada (`docker compose up -d` en la raíz del
  monorepo, puerto 5433; luego build + migraciones + seed de
  `@postly/database` — pasos completos en el `README.md` raíz).

## Puesta en marcha

```bash
cp apps/api/.env.example apps/api/.env
# Completar secretos reales: JWT_ACCESS_SECRET, ENCRYPTION_KEY (64 hex,
# `openssl rand -hex 32`) y N8N_API_KEY. Sin ellos el API no arranca.
# Los modelos de Gemini van comentados a propósito: sin definirlos usan los
# defaults del código. GEMINI_API_KEY/FAL_KEY/R2_* solo si usarás el panel IA.
pnpm --filter api run dev   # watch en :3001 (prefijo /api)
```

## Scripts principales

| Script | Qué hace |
| --- | --- |
| `dev` | `nest start --watch` |
| `start` / `start:prod` | `nest start` / `node dist/main` |
| `build` | `nest build` |
| `lint` | `oxlint src/ test/` |
| `check-types` | `tsc --noEmit` |
| `test` / `test:e2e` | vitest unitarios / e2e (estos últimos exigen la BD levantada y migrada) |

## Módulos (`src/modules/`)

`auth` · `brand` · `connected-accounts` · `publications` · `dispatch` ·
`analytics` · `generation` · `prompt-templates` · `ai-settings` · `uploads`.
Patrón por módulo: `domain → application → infrastructure → presentation`.
Los datos se acceden solo vía el cliente Prisma de `@postly/database`
(`src/shared/prisma/`); los secretos de IA viven solo en el backend.
