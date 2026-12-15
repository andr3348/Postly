# Postly — Plataforma web con IA generativa y orquestación omnicanal

> **Contexto de tesis (SENATI, Arequipa — 2026).**
> Título formal: _"Desarrollo e implementación de una plataforma web con inteligencia
> artificial generativa y orquestación omnicanal para optimizar la creación y difusión
> de contenido publicitario en la empresa [Nombre de la Empresa], en Arequipa durante
> el periodo 2026"_.
>
> Este README resume el proyecto y cómo ponerlo en marcha. El detalle vive en
> [`docs/`](docs/): [`backend.md`](docs/backend.md) · [`frontend.md`](docs/frontend.md)
> · [`database.md`](docs/database.md) · [`n8n.md`](docs/n8n.md) ·
> [`deployment.md`](docs/deployment.md). Si algo contradice a esos docs, los docs mandan.

## 1. El problema

Marketing produce contenido de forma **fragmentada y manual**: copys en IAs
aisladas, multimedia en plataformas externas, programación manual red por red.
Consecuencias: **30–45 min por publicación**, activos dispersos sin repositorio
corporativo, tono de marca inconsistente y sobrecosto de suscripciones.

**Objetivo:** bajar a **~3–5 min por post** (revisión + aprobación humana),
liberando >85% del tiempo (≈15 h/mes con 20 posts/mes), con **B/C ≥ 1.4–1.6**.

## 2. La solución

```text
Marketing (Next.js) → prompt → IA texto/imagen/video → preview + aprobación
(Human-in-the-loop) → NestJS persiste en PostgreSQL → n8n programa/publica
→ LinkedIn/Facebook/Instagram/TikTok APIs → métricas vuelven a la plataforma
```

Monorepo Turborepo: backend NestJS (campañas, auth JWT, persistencia, webhooks
↔ n8n), dashboard Next.js (prompt → preview → aprobación + Analytics con
Insights por IA), PostgreSQL + Prisma, n8n autoalojado (workflow de
Facebook/Instagram activo).

## 3. Flujo de uso (MARKETING, ADMIN, n8n)

Cada flecha es un endpoint implementado y testeado del backend; el frontend
solo orquesta estas llamadas (sin lógica propia). Leyenda de estados:
`DRAFT → PENDING_APPROVAL → SCHEDULED → PROCESSING → PUBLISHED/PARTIAL/FAILED`.

```text
MARKETING                          ADMIN                              n8n (x-api-key)
   |                                 |                                   |
   |-- login: POST /api/auth/login       |                                   |
   |   (cookies HttpOnly)            |                                   |
   |-- crear: POST /api/publications     |                                   |
   |   --> DRAFT (generado, editable)|                                   |
   |-- canales: POST /api/publications/:id/targets    |                                   |
   |   (platform + format FEED/REEL) |                                   |
   |   --> (409 si duplica)          |                                   |
   |-- enviar: POST /api/publications/:id/submit      |                                   |
   |   --> PENDING_APPROVAL          |                                   |
   |       (>= 1 canal, si no 400)   |                                   |
   |                                 |                                   |
   |                                 |-- bandeja:                        |
   |                                 |   GET /api/publications               |
   |                                 |   ?status=PENDING_APPROVAL        |
   |                                 |-- aprobar: POST /api/publications/:id/approve      |
   |                                 |   --> SCHEDULED (+auditoría)      |
   |                                 |-- rechazar: POST /api/publications/:id/reject      |
   |                                 |   --> DRAFT (re-trabajo)          |
   |                                 |-- publicar ahora:                 |
   |                                 |   POST /api/publications/:id/publish-now           |
   |                                 |   --> SCHEDULED (now) + webhook   |
   |                                 |       n8n (x-webhook-secret)      |
   |                                 |                                   |
   |                                 |                                   |-- poll:
   |                                 |                                   |   POST /api/v1/dispatch/claim
   |                                 |                                   |   (atómico; si nada:
   |                                 |                                   |    publication: null;
   |                                 |                                   |    lease vencido: reencola si
   |                                 |                                   |    nada se reportó (si no, FAILED);
   |                                 |                                   |    400 sin credenciales)
   |                                 |                                   |-- publica en cada red
   |                                 |                                   |   (token descifrado; Feed/Reel
   |                                 |                                   |    según target.format)
   |                                 |                                   |-- reporta:
   |                                 |                                   |   POST /api/v1/dispatch/targets/:id/report
   |                                 |                                   |   --> SUCCESS/FAILED
   |                                 |                                   |   auto: PUBLISHED/PARTIAL/FAILED
   |                                 |                                   |
   |                                 |                                   |-- métricas (cron 6 h):
   |                                 |                                   |   GET /api/v1/dispatch/metrics-targets
   |                                 |                                   |   POST /api/v1/dispatch/targets/:id/metrics
   |                                 |                                   |   --> TargetMetric (Analytics)
   |                                 |                                   |
   |-- GET /api/analytics/summary (ambos roles: totales, engagement, por plataforma)
```

El webhook de "publicar ahora" solo despierta a n8n (header `x-webhook-secret`,
sin body); el worker sigue reclamando con `/dispatch/claim`. Si el webhook falla,
el cron de n8n (1 min) publica igual: acelera, no reemplaza. Las métricas se
recolectan aparte cada 6 horas: crecen con el tiempo y no bloquean el reporte de
publicación.

En Instagram ambos formatos (`FEED` y `REEL`) se publican como `REELS` con
`share_to_feed=true`, así que aparecen en el feed y en la pestaña Reels. En
Facebook el formato sí elige el flujo (`/videos` o `video_reels`).

**Caso extremo ADMIN** (todo lo de MARKETING, más): aprueba/rechaza/publica
ahora, gestiona marcas (`/api/brands`), cuentas (`/api/brands/:id/accounts`, incluyendo
desconectar `EXPIRED`) y usuarios (`/api/users`: alta, edición, desactivación con
motivo, reactivación y auditoría; no hay borrado), y ve todo sin filtro de
autor. El
sistema es privado: no hay auto-registro; el primer ADMIN nace del seed y es
**global** (sin marca). Los ADMIN siempre son globales y los MARKETING siempre
pertenecen a una marca; al crear/editar se valida esa regla, y al promover un
MARKETING a ADMIN se limpia su marca. Cada usuario MARKETING queda limitado a
su marca: el switcher, marcas, publicaciones, cuentas, analytics, uploads y
generación rechazan otra marca. No se permite degradar al último ADMIN ni
cambiarse el propio rol. Marcas y cuentas
son de **solo lectura para MARKETING**: las mutaciones exigen ADMIN. Límite honesto: el
login es tradicional (OAuth de usuario queda fuera por ahora). Las sesiones sí
son revocables: multisesión por dispositivo con refresh rotatorio y logout en
servidor.

## 4. Stack

| Capa            | Tecnología                                                            |
| --------------- | --------------------------------------------------------------------- |
| Monorepo        | Turborepo 2.10.12, pnpm 11.25.0, Node ≥ 24                            |
| Backend         | NestJS 12, `@nestjs/jwt` + `argon2` + `zod`, `vitest`, `oxlint`       |
| Datos           | Prisma **7.10.0** (NO v8 RC), PostgreSQL **17-alpine**                |
| Frontend        | Next.js 16.3.5, React 19, Tailwind 4 (Shadcn + Recharts instalados)  |
| Orquestación/IA | n8n (publicación FB/IG + recolección de métricas) + Gemini para Ideas y modo Agente (fal.ai + Cloudflare R2) — LinkedIn/TikTok planificados; conexión de LinkedIn por OAuth lista |

## 5. Estructura

```text
Postly/
├── apps/api/          # NestJS — detalle en docs/backend.md
├── apps/web/          # Next.js — detalle en docs/frontend.md
├── packages/database/ # @postly/database, esquema y conexión — docs/database.md
├── docs/              # backend.md · frontend.md · database.md · n8n.md · deployment.md
│                      #   + n8n/*.workflow.json · uml/ · mockups/
└── compose.yaml       # PG local :5433 (postly/postly/postly) + n8n local :5678
```

> **Despliegue de muestra:** la guía free tier (Cloudflare Workers + Render +
> Supabase + R2) está en [`docs/deployment.md`](docs/deployment.md). Ojo: n8n
> en Render free no es fiable para workflows programados; la guía explica las
> alternativas.

## 6. Puesta en marcha (5 minutos)

```bash
pnpm install
cp packages/database/.env.example packages/database/.env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
docker compose up -d

# Cliente Prisma + dist de @postly/database (el api los resuelve en runtime):
pnpm --filter database run build
# Migraciones al PostgreSQL local + seed (admin, marca y publicación demo):
pnpm --filter database exec prisma migrate deploy
pnpm --filter database exec prisma db seed

# Completar secretos reales en apps/api/.env (openssl rand -hex 32):
#   JWT_ACCESS_SECRET · ENCRYPTION_KEY · N8N_API_KEY
# N8N_DISPATCH_WEBHOOK_URL / INTERNAL_WEBHOOK_SECRET pueden quedar como
# placeholder en dev: el api arranca y, sin n8n, `publish-now` cae al claim
# del cron.
# IA de texto (opcional para levantar; requerida para el panel Gemini):
#   GEMINI_API_KEY (ver apps/api/.env.example)
# Respaldo opcional compatible con OpenAI (OPENAI_COMPATIBLE_*), ver
# docs/backend.md §9.1.1.
# Meta OAuth (opcional; sin estas variables Facebook/Instagram responden 503):
#   META_APP_ID · META_APP_SECRET
#   META_OAUTH_REDIRECT_URI=http://localhost:3001/api/connected-accounts/meta/oauth/callback
#   WEB_APP_URL=http://localhost:3000
#   META_OAUTH_CONFIG_ID (opcional; checklist completo en docs/backend.md §6)

pnpm dev                            # api + web
pnpm check-types && pnpm lint       # verificación
pnpm --filter api run test:e2e      # e2e (DB levantada y migrada)

# Tras un pull con migraciones nuevas:
#   pnpm --filter database exec prisma migrate deploy && pnpm --filter database run build
```

## 7. Roadmap (objetivos específicos)

- [x] Obj. 1 (parcial): flujo actual analizado y documentado.
- [x] Obj. 2: monorepo + esquema relacional **definido, migrado y verificado** +
      diagramas UML (arquitectura, casos de uso, clases, secuencias, estados,
      paquetes y despliegue) en [`docs/uml/`](docs/uml/README.md).
- [x] Obj. 3: backend — campañas, persistencia, LLMs/difusión.
      Hecho: auth, marcas, cuentas conectadas (+ verificación real), publications
      con targets/métricas, superficie de despacho n8n, resumen analítico,
      generación de ideas con Gemini (`POST /api/v1/generations/text`) y modo
      agente (`POST /api/v1/generations/agent`: Gemini → fal.ai → Cloudflare R2
      → DRAFT). Pendiente ambiental: probar con credenciales reales de fal.ai/R2
      (el código y los tests usan mocks).
- [x] Obj. 4: dashboard — prompt → preview → aprobación + Analytics/Insights.
      Hecho: Marcas, Cuentas y Publicaciones (bandeja, crear con asistente IA,
      detalle con flujo DRAFT → … → PUBLICADO y métricas) + vista Analytics —
      contra los contratos reales (`GET /api/analytics/summary` + proxy same-origin)
      + **Insights Estratégicos por IA** (`POST /api/analytics/insights`): Gemini
      interpreta KPIs y gráficos, con cache por hash en `AnalyticsInsight`,
      aviso de datos desactualizados y actualización manual con cooldown.
- [ ] Obj. 5: n8n — **Facebook/Instagram completo; faltan LinkedIn/TikTok y
      producción.** Dos workflows: `Post Content` (Facebook/Instagram
      Feed/Reel, cron de 1 min + `publish-now`, claim atómico, lease de 15 min
      que reencola o cierra despachos abandonados y reporte por target) y
      `Collect Metrics` (insights FB/IG cada 6 h → `TargetMetric` → Analytics),
      ver `docs/n8n.md`.
      TODO para cerrar n8n (detalle y criterios en `docs/n8n.md` §9):
      - [ ] LinkedIn/TikTok: ramas de publicación y recolección de insights.
            La conexión de LinkedIn por OAuth ya está lista.
      - [ ] Validación real con Meta (Page + Instagram profesional, Feed/Reel,
            permisos, tokens y `appsecret_proof`).
      - [ ] Despliegue en VPS (HTTPS, proxy, backups, retención de ejecuciones).
      - [ ] Operación: workflow de error/alertas, monitoreo y rotación de
            secretos.
- [ ] Obj. 6: pruebas unitarias/integración/rendimiento.
- [ ] Obj. 7: medición 45 min → 3–5 min y cálculo B/C.

### 7.1 TODO — cierre del MVP (orden acordado)

1. [x] **Vista Analytics** (`/dashboard/analytics`): la última vista planificada
   (`docs/frontend.md` §4). Resumen con `GET /api/analytics/summary` + gráficos de
   engagement por canal; **Shadcn + Recharts** ya instalados y en uso.
2. [ ] **Pulido general** (post-MVP, sobre lo ya hecho): restricciones por rol
   en `/api/brands` y `/api/brands/:id/accounts` **[hecho]**; gestión de usuarios con
   desactivación/auditoría **[hecho]**; pendientes: paginación de la bandeja de
   publicaciones, cambio de contraseña propio y Swagger.
3. [x] **Generación de ideas con Gemini (MVP)** — `POST /api/v1/generations/text`
   (`IDEAS`) con contexto de `Brand`, JSON estructurado, Zod y fallback
   `gemini-3.8-flash` → `gemini-3.5-flash-lite`. Superficies actuales: el chat
   de ideas (`/dashboard/ideas`, con handoff a crear) y el panel de ideas del
   editor de borrador («Más ideas» acumulativo); la generación no persiste
   publicaciones. Los errores de Gemini se explican por causa y solo ofrecen
   **Reintentar** cuando son reintentables.
   [x] **Fase 2 — pasos separados copy + media (un prompt → DRAFT):** en
   `/dashboard/publications/new`, `CopyGeneratorPanel` genera el texto
   (`POST /api/v1/generations/copy`) y `MediaGeneratorPanel` la imagen/video
   (`POST /api/v1/generations/media`, fal.ai → Cloudflare R2); recién al guardar
   se crea el `DRAFT`, auditando `modelText`/`modelMedia`/`tokensUsed`. El
   modo agente (`POST /api/v1/generations/agent`: Gemini → fal.ai →
   Cloudflare R2 → DRAFT) queda como atajo API-only, sin uso en la UI nueva;
   el formulario manual sigue disponible y n8n sigue siendo solo despacho.
   Backend (`docs/backend.md` §9.1–9.3) y paneles (`docs/frontend.md`
   §4.2–4.3) completos; probar con credenciales reales de fal.ai/R2 queda
   pendiente (sin keys en este entorno).
   Base lista: `Publication.title` opcional (migración + UI; en el dashboard
   `copy` se muestra como «Descripción»), `caption` fusionada por target en el
   claim de n8n y título prellenado por la IA.

## 8. Tesis — datos para capítulos V y VI

- Línea base: **20 posts/mes × 45 min = 15 h/mes**.
- Meta: **3–5 min/post** → **>85% de tiempo liberado**.
- Ahorro indirecto: consolidación de suscripciones dispersas.
- Meta financiera: **B/C ≥ 1.4–1.6**.
