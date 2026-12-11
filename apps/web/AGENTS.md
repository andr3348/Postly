<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Convenciones del proyecto Postly (esta app)

El detalle vive en `docs/frontend.md` (§2–§3); lo esencial para no romperlas:

- **Rutas en inglés** (`/login`, `/dashboard/brands`, …) y `page.tsx` delgadas: la lógica vive en `src/features/<feature>/` (`api.ts` tipado + `schemas.ts` Zod + componentes).
- **Sin `fetch`/axios crudo en componentes**: todo pasa por `src/lib/api.ts` (axios, `withCredentials`, refresh-on-401 single-flight) vía el `api.ts` de cada feature. Nunca a `:3001` directo: el cliente usa base `/api` y el proxy same-origin (`src/app/api/[...path]/route.ts`, `API_ORIGIN`) reenvía al backend.
- **Zod cliente espeja al backend** con `z.email()`/`z.url()` top-level (nada de métodos deprecados de `z.string()`); el backend siempre revalida.
- **Formularios**: `React.SubmitEvent`; en `catch`, `unknown` + narrowing, nunca `any`.
- **Roles**: no hay alta pública. MARKETING solo consulta marcas/cuentas (la UI oculta las mutaciones y el API responde 403); ADMIN es siempre global. La sesión se hidrata con `GET /auth/me` (`src/features/auth/session.ts`).
- **Comandos**: `pnpm --filter web run dev|lint|check-types|build`; despliegue en Cloudflare Workers (`preview`/`deploy`/`upload`), no en Vercel. Variables: ver `.env.example` (local) y `.dev.vars.example` (preview).
