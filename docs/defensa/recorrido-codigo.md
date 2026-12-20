# Recorrido del código — Postly (para mostrar en GitHub)

**Uso:** guía para cuando el jurado pida *ver el código* (no es para la demo en vivo).
**Forma de mostrarlo:** se navega el repo **directamente en GitHub** desde el navegador (no hay VS Code ni ejecución local en la laptop). Si piden ver funcionando, se muestra la **app ya desplegada**.
**Repo:** `https://github.com/andr3348/Postly` (rama `main`).
**Nota:** esta guía y los demás archivos de `docs/defensa/` son locales (rama `defensa/sustentacion`, sin push); en GitHub se ve `main`, que tiene el código y la documentación (`README.md`, `docs/`).

---

## 0. Cómo navegar GitHub sin instalar nada (30 s)

1. Abrir `https://github.com/andr3348/Postly` en una pestaña (dejarla abierta antes de la sustentación).
2. **Ir directo a un archivo:** pulsar la tecla `t` dentro del repo → escribir parte del nombre (p. ej. `claim-dispatch`) → Enter. También sirve **Go to file** en el botón de arriba.
3. **Ir a una línea:** clic en el número de línea (la URL cambia a `#L20`); o agregar `#L20` al final de la URL del archivo. Para un rango: `#L51-L63`.
4. **Ver el contexto:** `Code` (arriba) → carpeta; el `README.md` aparece primero y explica el proyecto.
5. **No correr nada:** si preguntan "¿lo podemos ver?" → "sí, está desplegado" (abrir la app). Si piden el código → abrir el archivo en GitHub.

**Truco de URL:** todas las rutas de esta guía se abren como
`https://github.com/andr3348/Postly/blob/main/<ruta>#L<a>-L<b>`.

**App desplegada (para mostrar, no para iniciar demo):**
- Frontend: Worker de Cloudflare (`postly-web`). Usar la URL que ya tengas en favoritos.
- API: `https://postly-xmk5.onrender.com` (ver `apps/web/wrangler.jsonc` → `"API_ORIGIN"`), con prefijo `/api`. En el plan gratuito de Render la primera petición puede tardar (cold start).
- `GET https://postly-xmk5.onrender.com/api` responde un saludo (`Hello World`) y sirve para "despertar" la API.

---

## 1. Mapa del repo en 20 segundos

```
Postly/
├── apps/
│   ├── api/                 # Backend NestJS 12 (TypeScript) → /api
│   └── web/                 # Frontend Next.js 16 (React 19, Tailwind 4) → /dashboard
├── packages/
│   └── database/            # @postly/database: schema Prisma + cliente + migraciones + seed
├── docs/                    # backend.md · frontend.md · database.md · n8n.md · deployment.md
│   ├── uml/                 # diagramas (.puml/.png/.svg)
│   └── n8n/                 # workflows JSON (post-content, collect-metrics)
├── compose.yaml             # PostgreSQL local (:5433) + n8n local (:5678)
├── package.json / pnpm-workspace.yaml / turbo.json
└── README.md
```

**Si preguntan "¿qué es esto?":** monorepo con Turborepo + pnpm. El backend (`apps/api`) concentra la lógica; el frontend (`apps/web`) solo consume sus contratos; `packages/database` comparte esquema y cliente Prisma; n8n orquesta el despacho externo.

---

## 2. Stack y versiones (para "¿con qué está hecho?")

| Capa | Tecnología y versión | Dónde verlo |
|---|---|---|
| Monorepo | Turborepo 2.10.12, pnpm 11.25.0, Node ≥ 24 | `package.json`, `pnpm-workspace.yaml`, `turbo.json` |
| Backend | NestJS 12, TypeScript, `@nestjs/jwt`, `argon2`, `zod`, Vitest, oxlint | `apps/api/package.json` |
| Base de datos | PostgreSQL 17 + Prisma 7.10.0 (`@prisma/adapter-pg`) | `packages/database/package.json`, `compose.yaml` |
| Frontend | Next.js 16.3.5, React 19.2.8, Tailwind CSS 4, Shadcn/Radix, Recharts, axios, zod | `apps/web/package.json` |
| Despliegue | Cliente en Cloudflare Workers (OpenNext), API en Render, PostgreSQL en Supabase, media en Cloudflare R2, n8n en Oracle Cloud Always Free | `apps/web/wrangler.jsonc`, `docs/deployment.md` |
| IA | Gemini (`gemini-3.8-flash` → fallback `gemini-3.5-flash-lite`), fal.ai (imagen/video), respaldo OpenAI-compatible opcional | `apps/api/.env.example`, `docs/backend.md` §9 |

---

## 3. Backend — `apps/api` (NestJS)

### 3.1 Arranque y piezas globales

| Qué | Archivo | Qué decir |
|---|---|---|
| Entrada | `apps/api/src/main.ts` | Crea la app, fija prefijo global `/api` y escucha en `PORT` (3001 por defecto). |
| Configuración común | `apps/api/src/setup-app.ts` | Versionado por URI (`/api/v1/...` para dispatch, generations, prompt-templates), `cookie-parser` y CORS con `WEB_ORIGIN` + credenciales. |
| Módulo raíz | `apps/api/src/app.module.ts` | Registra los módulos; `APP_PIPE` = `StandardSchemaValidationPipe` (Zod) y `APP_FILTER` = `DomainExceptionFilter` (errores de dominio → HTTP). |
| Guard global | `apps/api/src/modules/auth/auth.module.ts:68` (`{ provide: APP_GUARD, useClass: JwtAuthGuard }`) + `modules/auth/infrastructure/jwt-auth.guard.ts:29-67` | Todo exige sesión salvo lo marcado `@Public()`. El guard verifica el JWT de la cookie `accessToken` y además consulta la BD: sesión activa y usuario activo; rol y marca salen de BD (no del token). |
| Errores | `apps/api/src/shared/filters.ts` | Traduce error de dominio a código HTTP (p. ej. `MissingConnectedAccountError` → 400, líneas 172-176). |
| Acceso por marca | `apps/api/src/shared/brand-access.ts` (`canAccessBrand`, `assertBrandAccess`) | Un usuario con `brandId` no nulo solo opera su marca. `publications/infrastructure/publication-brand.guard.ts` lo aplica a `/publications/:id`. |
| Cifrado | `apps/api/src/shared/encryption.ts` | Tokens de redes cifrados con AES-256-GCM. |

### 3.2 Módulos (10) — todos con la misma estructura

Cada carpeta en `apps/api/src/modules/` sigue **domain → application → infrastructure → presentation**:

| Módulo | Para qué | Archivo ancla |
|---|---|---|
| `auth` | Login, refresh, logout, sesiones, usuarios, contraseñas | `presentation/auth.controller.ts`, `presentation/users.controller.ts` |
| `brand` | CRUD de marcas | `presentation/brand.controller.ts` |
| `connected-accounts` | Cuentas de Facebook/Instagram/LinkedIn + OAuth | `presentation/connected-accounts.controller.ts`, `meta-oauth.controller.ts`, `linkedin-oauth.controller.ts` |
| `publications` | Borradores, envío, aprobación, rechazo, reintento, destinos, auditoría | `presentation/publications.controller.ts`, `domain/publication.entity.ts` |
| `dispatch` | Endpoints que consume n8n (claim, reporte, métricas) | `presentation/dispatch.controller.ts` |
| `generation` | IA: ideas, copy, media y modo agente | `presentation/generation.controller.ts` |
| `prompt-templates` | Plantillas de prompt por marca | `presentation/prompt-templates.controller.ts` |
| `ai-settings` | Configuración de IA/R2 por marca (solo ADMIN) | `presentation/brand-ai-settings.controller.ts` |
| `analytics` | Resumen de métricas + insights por IA | `presentation/analytics.controller.ts` |
| `uploads` | Subida de archivos manuales a R2 | `presentation/uploads.controller.ts` (+ `application`, sin `domain`/`infrastructure` propias) |

### 3.3 Autenticación (el flujo que más preguntan)

**Endpoints** (`apps/api/src/modules/auth/presentation/auth.controller.ts`):
`POST /api/auth/login` · `POST /api/auth/refresh` · `POST /api/auth/logout` · `GET /api/auth/me` · `GET /api/auth/sessions` · `DELETE /api/auth/sessions/:sessionId` · `POST /api/auth/sessions/revoke-others`.
Usuarios (solo ADMIN): `apps/api/src/modules/auth/presentation/users.controller.ts` → `GET/POST /api/users`, `PATCH /api/users/:id`, `POST /api/users/:id/deactivate`, `POST /api/users/:id/reactivate`, `GET /api/users/:id/audit`.

**Piezas clave:**
- `apps/api/src/modules/auth/infrastructure/auth-cookies.ts`: cookies **HttpOnly** `accessToken` y `refreshToken`, `sameSite: 'lax'`, `secure` solo en producción (líneas 38-48). Los tokens nunca van en el JSON.
- `apps/api/src/modules/auth/infrastructure/argon2-password-hasher.ts:13-17`: `argon2id`, `memoryCost 19_456`, `timeCost 2`, `parallelism 1`.
- `apps/api/src/modules/auth/infrastructure/crypto-refresh-token.service.ts`: refresh opaco aleatorio; en BD se guarda solo su hash **SHA-256** (líneas 34-35).
- `apps/api/src/modules/auth/application/refresh.use-case.ts`: rota el refresh en cada uso (línea 43); si el token ya fue consumido no rota y el repositorio revoca la sesión (comentario de la clase).
- TTL por defecto: access **900 s** y refresh **604 800 s** (7 días) → `apps/api/.env.example:12-13`.
- `JwtAuthGuard` (`modules/auth/infrastructure/jwt-auth.guard.ts`): lee el access de la cookie, verifica firma/expiración y consulta `sessions.isActive(...)`; además recarga rol/marca/activo de BD (líneas 44-67). Revocar sesión surte efecto inmediato.

### 3.4 Publicaciones — la máquina de estados

**Endpoints** (`apps/api/src/modules/publications/presentation/publications.controller.ts`):

| Método y ruta | Para qué (línea del archivo) |
|---|---|
| `POST /api/publications` / `GET /api/publications` | Crear/listar (l. 108, 118) |
| `GET /api/publications/:id` / `PATCH /api/publications/:id` | Leer / editar borrador (l. 152, 179) |
| `POST /api/publications/:id/submit` | `DRAFT → PENDING_APPROVAL` (l. 192) |
| `POST /api/publications/:id/approve` | `PENDING_APPROVAL → SCHEDULED` con `scheduledAt` (l. 201) |
| `POST /api/publications/:id/reject` | `PENDING_APPROVAL → DRAFT` (l. 238) |
| `POST /api/publications/:id/publish-now` | aprueba con `scheduledAt = ahora` y despierta a n8n (l. 215) |
| `POST /api/publications/:id/retry` | reintenta destinos fallidos (l. 224) |
| `GET/POST/PATCH/DELETE .../targets...` | destinos por canal (l. 247-308) |
| `GET /api/publications/audit` / `GET /api/publications/:id/audit` | bitácora (l. 137, 157) |

**Estados** (`apps/api/src/modules/publications/domain/publication.entity.ts:9-11`): `DRAFT`, `PENDING_APPROVAL`, `SCHEDULED`, `PROCESSING`, `PUBLISHED`, `PARTIAL`, `FAILED`.

**Transiciones desde el dashboard** (`publication.entity.ts:51-63`):
`DRAFT → PENDING_APPROVAL`; `PENDING_APPROVAL → SCHEDULED` o `DRAFT`; los estados siguientes no se mueven desde la API de usuarios. **Las transiciones de despacho** (`SCHEDULED → PROCESSING → PUBLISHED/PARTIAL/FAILED`, o `SCHEDULED` si vence el lease) las hacen los casos de uso de `dispatch` y el repositorio (`markProcessing`).

**Reglas que se ven en los casos de uso:**
- `approve-publication.use-case.ts`: exige `isAdmin` (Forbidden si no), `canTransition(...SCHEDULED)`, y **≥ 1 target** (`PublicationWithoutTargetsError` → 400); guarda `approvedById`, `approvedAt` y evento `APPROVED` en la auditoría.
- `reject-publication.use-case.ts`: solo ADMIN; devuelve a `DRAFT` y registra `REJECTED`.
- `publish-now.use-case.ts`: reutiliza la aprobación con `scheduledAt = now` y llama al notificador del webhook (`DISPATCH_NOTIFIER`); si el webhook falla, la publicación sigue `SCHEDULED` vencida y el cron la levanta igual.
- `submit-publication.use-case.ts`: `DRAFT → PENDING_APPROVAL` (dueño o admin; exige ≥ 1 canal).
- Reintento: solo ADMIN, solo destinos `FAILED` reintentables (hoy Facebook/Instagram), máximo 3 intentos manuales; `UNKNOWN_OUTCOME` no se reintenta → `docs/n8n.md` y `docs/uml/07_estados_publication.puml`.

### 3.5 Dispatch (lo que consume n8n) — y el bug conocido

`apps/api/src/modules/dispatch/presentation/dispatch.controller.ts` — protegido a nivel de clase por `N8nApiKeyGuard` (l. 36):
- `POST /api/v1/dispatch/claim` (l. 55) — n8n reclama la próxima publicación vencida.
- `POST /api/v1/dispatch/targets/:targetId/report` (l. 65) — reporta SUCCESS/FAILED por destino.
- `GET /api/v1/dispatch/metrics-targets` (l. 80) — destinos a los que refrescar métricas.
- `POST /api/v1/dispatch/targets/:targetId/metrics` (l. 86) — guarda un snapshot de métricas.

**`claim-dispatch.use-case.ts` (`apps/api/src/modules/dispatch/application/claim-dispatch.use-case.ts`):**
- `CLAIM_BATCH_SIZE = 10` (l. 33): busca hasta 10 publicaciones `SCHEDULED` con `scheduledAt <= now`, orden `scheduledAt asc` (`prisma-publications.repository.ts:157-164`).
- Antes de reclamar ejecuta `expireStaleClaims` (l. 59): leases vencidos se reencolan o cierran.
- Por cada publicación pide credenciales descifradas (l. 67-70), reclama con `markProcessing` (l. 72) y devuelve publicación + targets con su `caption`.
- **Bug conocido (explicar con seguridad):** si una publicación vencida tiene un destino sin cuenta `CONNECTED`, `GetCredentialsUseCase` lanza `MissingConnectedAccountError` (`get-credentials.use-case.ts:39`) → `filters.ts:172-176` la vuelve **HTTP 400**. Esa excepción sale del bucle de `claim`, así que **las siguientes vencidas no se reclaman**; como la afectada sigue `SCHEDULED` y es la primera por `scheduledAt asc`, se queda en la cabeza de la cola cada minuto (head-of-line blocking). Solo cuentan cuentas `CONNECTED` (`prisma-connected-accounts.repository.ts:298-303`), así que `EXPIRED` también bloquea. **Mitigación propuesta:** tratar el fallo por publicación (saltar/registrar la que no tiene credenciales y seguir con las demás). Hoy no hay riesgo operativo porque no hay publicaciones programadas rezagadas.
- `markProcessing` (`prisma-publications.repository.ts:166-191`): `updateMany({ where: { id, status: 'SCHEDULED' }, data: { status: 'PROCESSING', dispatchedAt, dispatchAttemptId } })` dentro de una transacción + evento de auditoría. Solo un worker gana (si `count === 0`, otro la tomó).
- `expire-stale-claims.use-case.ts`: lease de 15 minutos.

**Autenticación de n8n (`apps/api/src/modules/dispatch/infrastructure/n8n-api-key.guard.ts`):**
- Lee `N8N_API_KEY` (l. 16) y compara con el header `x-api-key` (l. 27) usando `timingSafeEqual` sobre hashes SHA-256 (l. 14-31). No usa JWT de usuario. Si el header no coincide → 401.
- El webhook `publish-now` (API → n8n) usa `x-webhook-secret` (`INTERNAL_WEBHOOK_SECRET`) — `docs/n8n.md` §2.

**n8n workflows:** `docs/n8n/post-content.workflow.json` (cron cada minuto + webhook `publish-now`, publica FB/IG Feed/Reel, reporta) y `docs/n8n/collect-metrics.workflow.json` (cron cada 6 h). Explicados en `docs/n8n.md`. **n8n no decide qué publicar: solo ejecuta piezas que el backend ya tiene en `SCHEDULED`.**

### 3.6 Generación (IA), media y uploads

`apps/api/src/modules/generation/presentation/generation.controller.ts` — todas protegidas por el guard global y validan acceso a marca (`assertBrandAccess`):
- `POST /api/v1/generations/text` (l. 34) — ideas / texto (body con `brandId`).
- `POST /api/v1/generations/copy` (l. 44) — copy (misma ruta de generación en modo COPY).
- `POST /api/v1/generations/media` (l. 54) — imagen o video con fal.ai (sin persistir).
- `POST /api/v1/generations/agent` (l. 64) — encadena texto + media + R2 + creación del `DRAFT`.
- `POST /api/uploads` (`uploads/presentation/uploads.controller.ts:45`) — subida multipart autenticada a R2 (`FileInterceptor`, límite 100 MB); el archivo temporal se borra en el caso de uso.
- Pruebas de proveedores: `POST /api/brands/:brandId/ai-settings/verify` (`ai-settings/presentation/brand-ai-settings.controller.ts:64`).

Variables y proveedores: `apps/api/.env.example` (`GEMINI_API_KEY`, `FAL_KEY`, `R2_*`, opcionales `OPENAI_COMPATIBLE_*`) y `docs/backend.md` §9.

### 3.7 Otros endpoints que pueden preguntar

| Recurso | Prefijo / archivo |
|---|---|
| Marcas | `/api/brands` → `brand/presentation/brand.controller.ts` |
| Cuentas conectadas y OAuth | `/api/brands/:brandId/accounts` → `connected-accounts/...`; `.../meta/oauth/{start, callback}`, `.../linkedin/oauth/{start, callback}` (los callback son `/api/connected-accounts/{meta,linkedin}/oauth/callback`) |
| Plantillas IA | `/api/v1/prompt-templates` → `prompt-templates/presentation/prompt-templates.controller.ts` (incluye `POST /seed-defaults`) |
| Configuración IA | `/api/brands/:brandId/ai-settings` → `ai-settings/presentation/brand-ai-settings.controller.ts` (GET/PUT `/verify`; solo ADMIN) |
| Analítica | `GET /api/analytics/summary` y `POST /api/analytics/insights` → `analytics/presentation/analytics.controller.ts` |
| Salud | `GET /api` → `apps/api/src/app.controller.ts` (`@Public()`; devuelve "Hello World!") |

---

## 4. Base de datos — `packages/database`

- **Esquema:** `packages/database/prisma/schema.prisma` → **15 modelos, 12 enums**.
  Modelos: `User`, `UserAuditLog`, `AuthSession`, `RefreshToken`, `Brand`, `PromptTemplate`, `BrandAiSettings`, `ConnectedAccount`, `MetaOAuthSession`, `LinkedInOAuthSession`, `Publication`, `PublicationAuditEvent`, `PublicationTarget`, `TargetMetric`, `AnalyticsInsight`.
  Enums: `Role`, `UserAuditAction`, `MediaType`, `PublicationFormat`, `PublicationStatus`, `PublicationAuditAction`, `Platform`, `PlatformStatus`, `AccountStatus`, `AccountAuthType`, `MetaOAuthSessionStatus`, `LinkedInOAuthSessionStatus`.
- **Relaciones núcleo:** `Brand 1—* Publication 1—* PublicationTarget 1—* TargetMetric`; `Publication 1—* PublicationAuditEvent`; `Brand 1—* ConnectedAccount`; `User 1—* AuthSession 1—* RefreshToken`. Diagrama: `docs/uml/03d_der_postgresql.puml` (DER).
- **Migraciones:** `packages/database/prisma/migrations/` (21 carpetas). **Seed:** `packages/database/prisma/seed.ts` (admin inicial, marca, publicación demo).
- **Uso en el API:** `PrismaService` y repositorios en `apps/api/src/modules/*/infrastructure/prisma-*.ts`.
- **Precisión transaccional (claim):** `prisma-publications.repository.ts:166-191` (ver §3.5).

---

## 5. Frontend — `apps/web` (Next.js 16, App Router)

### 5.1 Estructura

```
apps/web/src/
├── app/                        # rutas (page.tsx delgadas) + api/[...path]/route.ts (proxy)
│   ├── (auth)/login/page.tsx
│   ├── dashboard/…/page.tsx    # 15 vistas del panel
│   ├── globals.css
│   └── page.tsx                # (boilerplate de Next; la raíz la resuelve proxy.ts)
├── features/<feature>/         # lógica: api.ts (axios tipado) + schemas.ts (Zod) + components/
├── lib/api.ts                  # cliente axios baseURL '/api' + refresh-on-401 single-flight
├── shared/                     # componentes compartidos (p. ej. AlmaLogo)
└── proxy.ts                    # middleware de sesión (redirige a /login o /dashboard)
```

- El **proxy same-origin** `apps/web/src/app/api/[...path]/route.ts` reenvía `/api/*` al backend (`API_ORIGIN`) reenviando cookies `Set-Cookie` por separado (líneas 56-99). El navegador nunca llama a Render directo.
- `apps/web/src/proxy.ts` (middleware): si no hay cookie `accessToken`/`refreshToken` → `/login`; si hay sesión y vas a `/login` → `/dashboard`; deja pasar Server Actions (líneas 13-38).
- `apps/web/src/features/auth/session.ts`: el usuario se cachea en `localStorage` (`postly-user`) y se revalida contra `GET /api/auth/me` (single-flight, cada 60 s); ante `postly:session-expired` limpia y redirige al login.

### 5.2 Mapa de vistas (page.tsx → componente principal)

| Ruta | Archivo / componente |
|---|---|
| `/login` | `app/(auth)/login/page.tsx` → `features/auth/components/LoginForm.tsx` |
| `/dashboard` | `dashboard/page.tsx` → `features/dashboard/components/DashboardHomeLoader.tsx` (`DashboardHome.tsx`) |
| `/dashboard/publications` | `features/publications/components/PublicationsLoader.tsx` → `PublicationsTray.tsx` |
| `/dashboard/publications/new` | `app/dashboard/publications/new/page.tsx` → `features/ai/components/CopyGeneratorPanel.tsx` + `MediaGeneratorPanel.tsx` |
| `/dashboard/publications/[id]` | `PublicationsLoader` → `PublicationDetail.tsx` (`PublicationAuditSection`, `PublicationFailures`, `PublicationAuditTimeline`…) |
| `/dashboard/publications/[id]/edit` | `PublicationsLoader` → `PublicationEditor.tsx` |
| `/dashboard/ideas` | `features/ideas/...` (chat de ideas) |
| `/dashboard/brands` | `features/brands/...` (`BrandsManagerLoader`) |
| `/dashboard/accounts` | `features/connected-accounts/...` (`ConnectedAccountsLoader`) |
| `/dashboard/library` | `features/library/...` (`MediaLibraryLoader`) |
| `/dashboard/prompts` | `features/prompts/...` (`PromptsManager`) |
| `/dashboard/ai-settings` | `features/ai-settings/...` (`AiSettingsLoader`) |
| `/dashboard/analytics` | `features/analytics/...` (`AnalyticsLoader` → `AnalyticsView`, `StrategicInsightsCard`) |
| `/dashboard/users` | `features/users/...` (`UsersManagerLoader`) |
| `/dashboard/profile` | `ProfileCard` + `SessionsCard` |
| `/dashboard/audit` | `PublicationsLoader` (vista de auditoría) |

### 5.3 Data flow (explicar en 30 s)

`page.tsx` (delgada) → componente de `features/<x>/components` → función de `features/<x>/api.ts` → `apiJson()` de `src/lib/api.ts` (axios, `baseURL: '/api'`, `withCredentials: true`) → `app/api/[...path]/route.ts` (proxy) → vuelve a Render `/api/...` → controlador NestJS. Los componentes **no** hacen `fetch` crudo. Los schemas Zod del front (`features/*/schemas.ts`) espejan los límites del backend, que siempre revalida.

**Ejemplo 1 — login:**
`app/(auth)/login/page.tsx` (3 líneas) → `LoginForm.tsx:20-47`: valida con `loginSchema` (`features/auth/schemas.ts:9-13`, `z.email()`), llama a `login()` (`features/auth/api.ts:12-21` → `POST /auth/login`), guarda `user` con `saveSessionUser` y navega a `/dashboard`. En backend: `auth.controller.ts:55-73` → `LoginUseCase` → cookies HttpOnly.

**Ejemplo 2 — "Publicar ahora":**
Botón en `apps/web/src/features/publications/components/PublicationDetail.tsx:218` → `publishNow(id)` en `features/publications/api.ts:196-199` (`POST /publications/:id/publish-now`) → `publications.controller.ts:215` → `publish-now.use-case.ts` → aprueba con `scheduledAt = now` y avisa al webhook de n8n → n8n hace el `claim` → publica y reporta.

**Ejemplo 3 — aprobar / rechazar / enviar / reintentar:**
- `submitPublication` → `features/publications/api.ts:182-184`; botón `PublicationDetail.tsx:205`.
- `approvePublication` → `features/publications/api.ts:186-194`; botón `PublicationDetail.tsx:374`.
- `rejectPublication` → `features/publications/api.ts:212-214`; botón `PublicationDetail.tsx:259`.
- `retryPublication` → `features/publications/api.ts:202-210`; botón `PublicationFailures.tsx:79`.

### 5.4 Estilos e identidad
`apps/web/src/app/globals.css` (Tailwind 4 y tema); logos en `apps/web/public/` (`alma-logo.svg`, etc.); componentes compartidos en `apps/web/src/shared/`. La UI alterna claro/oscuro por clases `dark:`.

---

## 6. Fragmentos clave (para leer en voz alta si lo piden)

### 6.1 Estados y transiciones — `apps/api/src/modules/publications/domain/publication.entity.ts#L51-L63`
```ts
const ALLOWED_TRANSITIONS: Readonly<Record<PublicationStatus, readonly PublicationStatus[]>> = {
  DRAFT: ['PENDING_APPROVAL'],
  PENDING_APPROVAL: ['SCHEDULED', 'DRAFT'],
  SCHEDULED: [],
  PROCESSING: [],
  PUBLISHED: [],
  PARTIAL: [],
  FAILED: [],
};

export function canTransition(from: PublicationStatus, to: PublicationStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}
```
**Qué decir:** "Estas son las transiciones que puede pedir el dashboard; las de despacho (PROCESSING, PUBLISHED, etc.) las ejecuta el flujo de n8n a través de dispatch."

### 6.2 Claim atómico y el bug — `apps/api/src/modules/dispatch/application/claim-dispatch.use-case.ts#L57-L90`
```ts
async execute(now: Date = new Date()): Promise<DispatchClaim | null> {
  await this.expireStale.execute(now);
  const due = await this.publications.findDueDispatch(CLAIM_BATCH_SIZE, now);
  for (const publication of due) {
    const all = await this.targets.findByPublication(publication.id);
    const pending = all.filter((target) => target.status === 'PENDING');
    if (pending.length === 0) { continue; }
    const credentials = await this.credentials.getForDispatch(
      publication.brandId,
      pending.map((target) => target.platform),
    );
    const attemptId = randomUUID();
    const claimed = await this.publications.markProcessing(publication.id, attemptId, now);
    if (!claimed) { continue; }
    ...
    return { publication: claimedPublication, targets: ... };
  }
  return null;
}
```
**Qué decir:** "El backend es la fuente de verdad: `claim` marca hasta 10 vencidas en orden y devuelve la primera que logra tomar. Aquí está el bug conocido: si `getForDispatch` no encuentra cuenta conectada para un destino, lanza error 400 y corta el lote; propongo aislar ese error por publicación."

### 6.3 Claim atómico en SQL — `apps/api/src/modules/publications/infrastructure/prisma-publications.repository.ts#L166-L191`
```ts
const claimed = await tx.publication.updateMany({
  where: { id, status: 'SCHEDULED' },
  data: { status: 'PROCESSING', dispatchedAt: now, dispatchAttemptId },
});
if (claimed.count === 0) { return false; }
```
**Qué decir:** "El `where` por estado es lo que hace el claim atómico: si dos workers reclaman a la vez, solo uno cambia la fila."

### 6.4 Autenticación n8n — `apps/api/src/modules/dispatch/infrastructure/n8n-api-key.guard.ts#L12-L34`
```ts
const key = configService.get<string>('N8N_API_KEY');
...
this.expectedHash = sha256(key);
...
const provided = request.headers['x-api-key'];
if (typeof provided !== 'string' || !timingSafeEqual(this.expectedHash, sha256(provided))) {
  throw new UnauthorizedException('Invalid n8n API key');
}
```
**Qué decir:** "Máquina a máquina con una API key, comparada en tiempo constante; n8n no usa JWT de usuario."

### 6.5 Cifrado de tokens — `apps/api/src/shared/encryption.ts#L1-L32`
```ts
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
...
return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
```
**Qué decir:** "Cada token se guarda como `iv:authTag:cifrado`; la clave de 32 bytes vive solo en el entorno del servidor."

### 6.6 Contraseñas — `apps/api/src/modules/auth/infrastructure/argon2-password-hasher.ts#L13-L17`
```ts
return argon2.hash(plainPassword, {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
});
```
**Qué decir:** "Argon2id con parámetros explícitos; no se guarda la contraseña, solo el hash."

### 6.7 Cookies — `apps/api/src/modules/auth/infrastructure/auth-cookies.ts#L38-L48`
```ts
export function authCookieOptions({ maxAgeMs }: CookieOptions = {}): AuthCookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env['NODE_ENV'] === 'production',
    path: '/',
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}
```
**Qué decir:** "HttpOnly para que el JS no lea los tokens; SameSite Lax; Secure en producción. Los tokens CSRF dedicados están pendientes y así está documentado en `docs/backend.md`."

### 6.8 Cliente HTTP y refresh — `apps/web/src/lib/api.ts#L41-L96` (extracto)
```ts
const client = axios.create({ baseURL: '/api', withCredentials: true, ... });
...
function refreshSession(): Promise<void> {
  if (refreshInFlight === null) {
    refreshInFlight = client.post('/auth/refresh').then(() => undefined).finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}
...
client.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!(error instanceof AxiosError) || error.response?.status !== 401) throw error;
    ...
    await refreshSession();            // single-flight
    return client.request({ ...original, _retried: true });
  },
);
```
**Qué decir:** "Si seis peticiones reciben 401 a la vez, todas esperan un solo `refresh`; luego se reintenta una vez. Si falla, se emite `postly:session-expired` y la app vuelve al login."

### 6.9 API del feature — `apps/web/src/features/publications/api.ts#L182-L199`
```ts
export async function submitPublication(id: string): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}/submit`, { method: "POST" });
}
export async function approvePublication(id: string, scheduledAt: string): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}/approve`, { method: "POST", data: { scheduledAt } });
}
export async function publishNow(id: string): Promise<Publication> {
  return apiJson<Publication>(`/publications/${id}/publish-now`, { method: "POST" });
}
```
**Qué decir:** "El componente no conoce URLs ni axios: llama a estas funciones tipadas del feature y estas pasan por el cliente con cookies."

### 6.10 Proxy same-origin — `apps/web/src/app/api/[...path]/route.ts#L56-L99` (idea)
Reenvía `method`, headers (quitando `host`, `connection`, `content-length`, `accept-encoding`…) y `body` a `${API_ORIGIN}${pathname}${search}`; copia `Set-Cookie` uno a uno. Si el API no responde → `502` con mensaje "No se pudo contactar al API…".
**Qué decir:** "El proxy mantiene las cookies en el dominio del Worker y evita CORS desde el navegador; si Render está despertando, este es el que devuelve 502 temporalmente."

---

## 7. Preguntas simples → dónde mirar en GitHub

| Si preguntan… | Abrir en GitHub | Qué señalar |
|---|---|---|
| ¿Dónde está la pantalla de login? | `apps/web/src/app/(auth)/login/page.tsx` y `apps/web/src/features/auth/components/LoginForm.tsx` | Página delgada que monta el formulario; el submit llama a `login()`. |
| ¿Dónde se valida el correo/formulario? | `apps/web/src/features/auth/schemas.ts#L9-L13` y `apps/api/src/modules/auth/presentation/schemas/login.schema.ts` | Zod en cliente y servidor; el backend siempre revalida. |
| ¿Dónde se guardan/validan las contraseñas? | `apps/api/src/modules/auth/infrastructure/argon2-password-hasher.ts` | `argon2id` (ver §6.6). La comparación es `argon2.verify`. |
| ¿Dónde está el rol de usuario? | `packages/database/prisma/schema.prisma` (enum `Role`: `ADMIN`, `MARKETING`) y `apps/api/src/shared/brand-access.ts` | Permisos por rol y por marca (`assertBrandAccess`). |
| ¿Dónde se impide que MARKETING vea otra marca? | `apps/api/src/shared/brand-access.ts`, `apps/api/src/modules/publications/infrastructure/publication-brand.guard.ts` | `user.brandId === null` (ADMIN global) o debe coincidir con la marca. |
| ¿Dónde está la bandeja de publicaciones? | `apps/web/src/app/dashboard/publications/page.tsx` → `features/publications/components/PublicationsLoader.tsx` / `PublicationsTray.tsx` | Listado con filtro de estado. |
| ¿Dónde está el botón de aprobar / publicar ahora / rechazar? | `apps/web/src/features/publications/components/PublicationDetail.tsx` (l. 374 / 218 / 259) | Cada botón llama a `approvePublication`, `publishNow` o `rejectPublication`. |
| ¿Dónde se crea un borrador con IA? | `apps/web/src/app/dashboard/publications/new/page.tsx`, `apps/web/src/features/ai/components/CopyGeneratorPanel.tsx` y `MediaGeneratorPanel.tsx` | Genera copy y media y guarda `DRAFT` con `POST /publications`. |
| ¿Dónde está la conexión con Facebook/Instagram? | `apps/api/src/modules/connected-accounts/presentation/meta-oauth.controller.ts` y `.../meta-oauth-callback.controller.ts` | OAuth start/callback; tokens cifrados. |
| ¿Dónde se publica realmente en la red? | `docs/n8n/post-content.workflow.json` y `docs/n8n.md` | n8n llama a Graph API; el backend solo expone `dispatch`. |
| ¿Dónde está la auditoría? | `apps/web/src/app/dashboard/audit/page.tsx`; `packages/database/prisma/schema.prisma` (`PublicationAuditEvent`); `publications.controller.ts:137-157` | Cada transición queda registrada. |
| ¿Dónde se ve Analytics? | `apps/web/src/app/dashboard/analytics/page.tsx`; `apps/api/src/modules/analytics/presentation/analytics.controller.ts` | `GET /analytics/summary`, `POST /analytics/insights`. |
| ¿Dónde están las variables de entorno? | `apps/api/.env.example`, `apps/web/.env.example`, `apps/web/.dev.vars.example`, `packages/database/.env.example` | Solo ejemplos; los valores reales no están en el repo. |
| ¿Dónde se cambia el logo/colores? | `apps/web/public/` (`alma-logo.svg`), `apps/web/src/app/globals.css`, `apps/web/src/shared/` | Assets y tema Tailwind. |
| ¿Dónde están las pruebas? | `apps/api/test/unit/` (86 archivos) y `apps/api/test/*.e2e-spec.ts` (17) | Vitest + Supertest. `apps/web` no tiene pruebas. |
| ¿Dónde están los diagramas? | `docs/uml/` (`README.md` explica cada uno) | `.puml` fuente + `.png/.svg`. |
| ¿Dónde está el despliegue explicado? | `docs/deployment.md`, `apps/web/wrangler.jsonc`, `compose.yaml` | Render, Cloudflare Workers, Supabase, R2, Oracle Cloud. |
| ¿Cómo se agrega un campo o módulo? | `packages/database/prisma/schema.prisma` → migración → `apps/api/src/modules/<x>/{domain,application,infrastructure,presentation}` → `apps/web/src/features/<x>/{schemas.ts,api.ts,components}` | Cambio de esquema + caso de uso + controlador + feature del front. |
| ¿Puedo ver el modelo de datos? | `packages/database/prisma/schema.prisma` y `docs/uml/03d_der_postgresql.puml` | 15 modelos, 12 enums. |
| ¿Esto corre local? | No en esta laptop; en `README.md` §6 están los comandos (`pnpm install`, `docker compose up -d`, `pnpm dev`) y aquí se muestra desplegado. | — |

---

## 8. Si piden "abre el repo": recorrido sugerido de 5 pestañas

1. **`README.md`** — resumen, stack, flujo y comandos.
2. **`apps/api/src/modules/publications/domain/publication.entity.ts#L51-L63`** — estados y reglas.
3. **`apps/api/src/modules/dispatch/application/claim-dispatch.use-case.ts#L57-L90`** — claim atómico (y el bug, si preguntan).
4. **`docs/n8n.md`** — qué hace n8n y qué no (n8n no decide qué publicar).
5. **`apps/web/src/features/publications/api.ts#L182-L199`** y **`PublicationDetail.tsx#L218`** — cómo el front dispara "publicar ahora".

**Mini-pitch del repo (30 s):**
"Es un monorepo con Turborepo y pnpm. `apps/api` es NestJS 12 con Clean Architecture en 10 módulos; `apps/web` es Next.js 16 que consume sus contratos a través de un proxy same-origin `/api`. La base es PostgreSQL con Prisma (`packages/database`). El flujo crítico es human-in-the-loop: borrador → aprobación del ADMIN → despacho por n8n con claim atómico y reporte idempotente. Los UML de `docs/uml` salen del código."

---

## 9. Qué NO afirmar (para no contradecirse con la tesis ni el código)

- **No** decir que esto es SaaS multiempresa: hoy es de una sola empresa (Alma Quinta); `Organization`/membresías es trabajo futuro.
- **No** decir que LinkedIn o TikTok publican automáticamente: hoy solo Facebook e Instagram; LinkedIn tiene OAuth de conexión.
- **No** decir que hay pruebas del frontend: `apps/web` no tiene tests; hay 86 unitarios + 17 e2e en `apps/api`.
- **No** dar un % de cobertura: no está medido.
- **No** decir que el bug del claim está resuelto: está identificado y con mitigación propuesta.
- **No** dar precios "reales" de producción ni costo por pieza: los S/ 300 de IA son referenciales; validar precios es recomendación de la tesis.
- **No** decir "VAN/TIR": la evaluación es B/C = 1,61 y recuperación ≈ mes 8.
- Las cifras de la tesis (77,1 %, 38→5 min, etc.) se citan como **Tesis, Cap. X §x**; no mezclarlas con estimaciones.
