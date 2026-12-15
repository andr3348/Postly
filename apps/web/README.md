# Web — Postly (`apps/web`)

Dashboard Next.js 16.3.5 (React 19, Tailwind 4, Shadcn + Recharts): login con
cookies HttpOnly, prompt → generación IA → preview → aprobación, biblioteca
de medios, cuentas conectadas, analítica con insights por IA y gestión de
usuarios/marcas/plantillas.

El detalle de vistas y convenciones vive en
[`docs/frontend.md`](../../docs/frontend.md) y las convenciones para agentes
en [`AGENTS.md`](AGENTS.md).

## Puesta en marcha

```bash
cp apps/web/.env.example apps/web/.env.local
# API_ORIGIN por defecto: http://localhost:3001 (el API debe estar corriendo;
# ver apps/api/README.md y el README raíz para BD + seed de cuentas demo)
pnpm --filter web run dev   # http://localhost:3000
```

El navegador nunca llama al API directo: el cliente (`src/lib/api.ts`) usa la
base `/api` y el route handler `src/app/api/[...path]/route.ts` reenvía
same-origin a `API_ORIGIN`, conservando las cookies de sesión. La protección
de rutas vive en `src/proxy.ts`.

## Scripts principales

| Script | Qué hace |
| --- | --- |
| `dev` | `next dev` |
| `build` | `next build` |
| `lint` | `eslint` |
| `check-types` | `tsc --noEmit` |
| `preview` / `deploy` / `upload` | OpenNext → Cloudflare Workers (`wrangler.jsonc`; en producción `API_ORIGIN` va ahí, no en `.env.local`) |

## Estructura (`src/`)

- `app/` — rutas App Router (delgadas: solo componen features).
- `features/<feature>/` — negocio por dominio: `api.ts` tipado sobre el
  cliente central + `schemas.ts` (Zod) + componentes. Sin fetch/axios crudo
  en componentes.
- `shared/` — UI (Shadcn), iconos, temas y utilidades.
