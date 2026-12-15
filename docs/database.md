# Base de datos — `@postly/database`

> Dueño: `packages/database`. Fuente de verdad del esquema:
> `packages/database/prisma/schema.prisma` (PostgreSQL, IDs `cuid()`).

## 1. Propiedad y conexión

1. **Un solo dueño de `DATABASE_URL`: `packages/database/.env`.**
   No existe dependencia del api hacia esa variable: nada en `apps/api/src`
   la lee. `src/index.ts` carga el `.env` por **ruta absoluta derivada de su
   propia ubicación** (independiente del CWD). Variables reales de entorno
   siempre ganan (dotenv no sobrescribe) → producción/CI no cambia.
2. **El adapter vive aquí, no en el api.**
   `src/index.ts` construye `PrismaPg` + `PrismaClient` y exporta el singleton
   `prisma` (cacheado en `globalThis` contra hot-reload). El api **nunca**
   depende de `pg`/`@prisma/adapter-pg` directamente.
3. **`PrismaService` (api) solo gestiona ciclo de vida** (`$connect` /
   `$disconnect`). Los repositorios usan `this.prisma.client.<modelo>...`.
4. **Sin SQL escrito a mano en el paquete.** Los repositorios del api leen y
   escriben vía `this.prisma.client.<modelo>...` (con transacciones Prisma; el
   único SQL crudo del sistema es el `SELECT ... FOR UPDATE` del lock de
   despacho, que vive en el api, no aquí). El paquete re-exporta el cliente
   generado + tipos; su único código que habla con la BD además del cliente es
   el seed (`prisma/seed.ts`, también vía el cliente, sin SQL crudo). Los
   modelos aparecen solos tras definirlos en `schema.prisma` + `prisma generate`.
5. **Puerto local 5433, NO 5432** (5432 suele estar ocupado por otros proyectos).
   URL local: `postgresql://postly:postly@localhost:5433/postly`.

## 2. Diseño del esquema (definido y verificado)

```text
Brand 1 ──N Publication 1 ──N PublicationTarget 1 ──N TargetMetric
Brand 1 ──N ConnectedAccount
Brand 1 ──N MetaOAuthSession
Brand 1 ──N LinkedInOAuthSession
Brand 1 ──1 AnalyticsInsight
Brand 1 ──1 BrandAiSettings
Brand 1 ──N PromptTemplate
Brand 1 ──N User (null solo en ADMIN, siempre global)
PromptTemplate 1 ──N Publication (opcional, SET NULL)
User  1 ──N Publication (como creador)
User  1 ──N Publication (como aprobador)
User  1 ──N AuthSession 1 ──N RefreshToken
User  1 ──N UserAuditLog (como afectado RESTRICT y como actor SET NULL)
Publication 1 ──N PublicationAuditEvent
```

> Figura física: [`uml/03d_der_postgresql.puml`](uml/03d_der_postgresql.puml) (con `.svg`/`.png` renderizados) — 15 tablas y 12 enums generados desde este schema.

**Tablas.**

- `Brand` — **tabla nueva**: la empresa gestiona una o más marcas (ej. "Alma Quinta").
  Además de identidad (`name`, `logoUrl`, `websiteUrl`), guarda el **contexto para
  el motor de IA**: `aiTone`, `aiBrandVoice`, `aiTargetAudience` (alimentan el
  `systemPrompt` por marca/canal — responde al requisito de tono consistente),
  `defaultHashtags` (array nativo PG), `brandColors` (paleta hex opcional,
  máximo 12 en la validación Zod del api, no en el esquema) y `visualStyle`
  (estilo visual libre para imagen/video).
  `Publication` y `ConnectedAccount`
  cuelgan de la marca, no del usuario.
- `User` — personal de marketing. `email` único, `name`, `passwordHash`
  (**argon2id**, nunca texto plano — ver decisión en `docs/backend.md`),
  `role` (`ADMIN` | `MARKETING`, default `MARKETING`), `brandId` (FK a `Brand`,
  `SET NULL`; una marca por usuario MARKETING, y `null` solo para ADMIN, que
  siempre es global), `createdAt`/`updatedAt`.
  **Soft delete**: `isActive` (default `true`), `deactivatedAt` y
  `deactivatedById` (FK a otro `User`, `SET NULL`); las cuentas nunca se borran
  para conservar publicaciones, sesiones y auditoría. Relaciones renombradas:
  `createdPublications` (lo que redactó) y `approvedPublications` (lo que
  aprobó); las cuentas conectadas se movieron a `Brand`. Índices `[role]`,
  `[isActive]` y `[brandId]`.
- `UserAuditLog` — historial inmutable de cuentas: `targetUserId` (usuario
  afectado, FK `RESTRICT`), `actorUserId` (ADMIN que ejecutó, FK `SET NULL`),
  `action` (`CREATED` | `DEACTIVATED` | `REACTIVATED`), `reason` opcional,
  `metadata` JSONB y `createdAt`. Índices `[targetUserId, createdAt]` y
  `[actorUserId, createdAt]`.
- `PublicationAuditEvent` — bitácora inmutable de publicaciones:
  `publicationId` (FK `Cascade`), `actorUserId` (FK `SET NULL`; `null` =
  n8n/lease; el nombre se resuelve del usuario actual), `action` (`CREATED` | `SUBMITTED` | `APPROVED` | `REJECTED` |
  `RETRIED` | `DISPATCHED` | `REPORTED` | `EXPIRED`), `fromStatus`/`toStatus`
  opcionales, `reason` y `createdAt`. Sin `updatedAt`; la aplicación solo
  inserta y consulta. Índices `[publicationId, createdAt]` y
  `[actorUserId, createdAt]`.
- `AuthSession` — una fila por login/dispositivo (multisesión): `userId`,
  `persistent` (eligió “Mantener sesión activa”), `userAgent`/`ip` acotados,
  `expiresAt`, `lastUsedAt`, `revokedAt` (NULL = activa), `createdAt`/`updatedAt`.
  Índices `[userId, revokedAt]` (listar activas) y `[expiresAt]` (limpieza).
- `RefreshToken` — cadena de refresh de una sesión: `sessionId`, `tokenHash`
  **único** (SHA-256; el token en claro nunca se guarda), `expiresAt`,
  `usedAt` (rotación), `replacedByTokenId` (enlace al siguiente, único) y
  `createdAt`. Cada refresh consume el actual y crea el siguiente; reusar uno
  fuera de la ventana de gracia revoca la `AuthSession`. Índices
  `[sessionId]` y `[expiresAt]`.
- `Publication` — pieza de contenido **por marca** (`brandId` requerido) +
  trazabilidad de IA. Guarda `originalPrompt`
  (lo que escribió marketing), `systemPrompt` (plantilla de tono por canal,
  derivable de `Brand.aiTone`/`aiBrandVoice`),
  `modelText` (`"manual"` si no intervino IA; si no, el modelo real que devolvió
  Gemini, incluido el fallback) / `modelMedia`, `tokensUsed` (base del cálculo
  B/C), `promptTemplateId` opcional (FK a `PromptTemplate` con `SET NULL`, para
  auditar la plantilla usada), `title` (**opcional**, Text, máx. 200 en la validación Zod del api —el esquema es Text sin límite—: encabezado del borrador en el
  dashboard — la caption pública sigue siendo `copy`, así que n8n lo ignora),
  `copy` + `mediaUrl` (**obligatorios**: DRAFT = ya generado por IA y
  editable; en el dashboard `copy` se muestra como «Descripción»; el prompt
  pre-generación vive en el frontend, no en BD) + `mediaType` (`IMAGE` | `VIDEO`),
  estado (`DRAFT → PENDING_APPROVAL → SCHEDULED → PROCESSING → PUBLISHED`, con
  `PARTIAL`/`FAILED` para fallos por canal), `scheduledAt` (agenda) y
  `dispatchedAt` (cuándo se envió a n8n: distingue "agendado" de "despachado"),
  `dispatchAttemptId` (intento de despacho vigente: n8n lo recibe en el claim
  y lo devuelve en cada reporte; un reporte con otro intento es viejo → 409),
  `approvedById` / `approvedAt` (auditoría del human-in-the-loop, FK con
  `SET NULL`; marketing redacta → admin aprueba vía `PENDING_APPROVAL`),
  `createdAt`/`updatedAt`. Índices `[brandId, status]`, `[brandId, createdAt]`
  (biblioteca de medios), `[userId, status]`, `[promptTemplateId]` y
  `[scheduledAt]` (este último para el polling de n8n).
- `PromptTemplate` — plantillas de prompt **por marca**: `name`, `category`
  (texto libre), `description` opcional, `textPrompt`/`mediaPrompt` (Text;
  el ≤10 000 es validación Zod del api, no del esquema), defaults opcionales
  `defaultPlatform`/`defaultFormat`/
  `defaultMediaType`, `isActive` y `sortOrder`. Índice
  `[brandId, isActive, sortOrder]`; FK a `Brand` con `Cascade`.
- `ConnectedAccount` — credenciales OAuth **por marca** (ya no por usuario):
  `brandId` requerido, unicidad `[brandId, platform]`. Nuevo `status`
  (`CONNECTED` | `DISCONNECTED` | `EXPIRED`: ciclo de vida del token — `EXPIRED`
  indica re-autenticar antes de que n8n publique) y `accountName` visible
  (ej. "almaquintaoficial"). `externalAccountId` es el identificador externo
  visible (Page ID de Facebook, IG Business ID, URN de organización) y
  `metaPageId` la Page de la que depende la cuenta (en Instagram, la que le
  presta el token). Tokens (`accessToken`, `refreshToken`) ahora
  opcionales en `Text`: permiten vincular la cuenta antes de completar OAuth.
  `expiresAt` guarda el vencimiento del access token y `refreshTokenExpiresAt`
  el del refresh token (LinkedIn, si la app lo entrega), y `scope` los permisos
  concedidos si el proveedor los entrega. `authType` distingue
  `MANUAL`, `META_OAUTH` y `LINKEDIN_OAUTH`. Índice `[brandId, status]`.
- `MetaOAuthSession` — sesión efímera del OAuth de Meta: `brandId`/`userId`,
  `stateHash` único (solo SHA-256, nunca el state en claro), `status`
  (`PENDING` | `READY` | `FAILED` | `COMPLETED`), `encryptedPayload` (Pages con
  Page tokens, AES-256-GCM), `errorCode`/`errorMessage`, `stateConsumedAt`,
  `expiresAt` (10 min desde `start`) y `completedAt`. Índices `[brandId,
  userId]` y `[expiresAt]`; el payload se borra al completar o fallar. Ojo:
  `userId` es un `String` sin FK a `User` (solo `brandId` es relación); guarda
  al usuario que inició el flujo sin integridad referencial con la tabla.
- `LinkedInOAuthSession` — sesión temporal del OAuth de LinkedIn:
  `brandId`, `userId`, `stateHash` único (SHA-256), `status`
  (`PENDING` | `READY` | `FAILED` | `COMPLETED`), `encryptedPayload`
  (tokens + organizaciones cifrados con `ENCRYPTION_KEY`), `errorCode`,
  `errorMessage`, `stateConsumedAt`, `expiresAt` (10 minutos) y
  `completedAt`. Índices `[brandId, userId]` y `[expiresAt]`; se borra en
  cascada con la marca y el payload se limpia al completar o fallar. Igual
  que en Meta, su `userId` no tiene FK a `User`.
- `PublicationTarget` — publicación omnicanal: una fila por plataforma
  (`FACEBOOK` | `INSTAGRAM` | `LINKEDIN` | `TIKTOK`), con estado propio
  (`PENDING` | `SUCCESS` | `FAILED`), `format` (`PublicationFormat`: `FEED` |
  `REEL`, default `FEED`), `externalPostId`/`externalPostUrl` de la red, y
  `errorMessage` para reintentos. El formato vive en el target, no en la
  publicación: una misma pieza puede ser Facebook Feed + Instagram Reel.
  Unicidad `[publicationId, platform]`: una misma pieza no se publica dos veces
  en la misma red. Nuevo `publishedAt` (cuándo confirmó cada red),
  `failure` (JSON con la clasificación estructurada del fallo reportado por
  n8n: causa, etapa, si es seguro reintentar) y `retryCount` (reintentos
  manuales por destino; el reintento exige menos de 3), e índice
  `[platform, status]` (reintentos de n8n por plataforma). En el API/dominio el
  tipo se llama `TargetFormat`; el enum de Prisma es `PublicationFormat`.
  La BD usa `FEED` como default para el backfill; al adjuntar un target, el API
  aplica `REEL` para video de Facebook/Instagram y `FEED` para el resto.
  `REEL` exige `VIDEO` y solo es válido en Facebook/Instagram.
- `TargetMetric` — snapshots de métricas por target (`impressions`, `likes`,
  `comments`, `shares`, `clicks`, `capturedAt`). La tasa de engagement se
  **calcula** (`(likes+comments+shares)/impressions*100`), no se almacena. Alimenta la pestaña
  Analytics (ver `docs/frontend.md`).
- `AnalyticsInsight` — cache del análisis estratégico de Gemini, **uno por
  marca** (`brandId` único): `headline`, `summary` (Text), `recommendations`
  (array de exactamente 3), `dataHash` (SHA-256 del resumen + contexto de marca
  + versión del prompt), `model`, `tokensUsed` y `generatedAt`. Evita llamar a
  Gemini en cada visita; se regenera cuando cambia el hash y venció la ventana
  de 6 h, o cada 24 h. Cascada `Brand → AnalyticsInsight`.
- `BrandAiSettings` — configuración de proveedores de IA **por marca**
  (`brandId` único, cascada `Brand → BrandAiSettings`). Guarda los modelos y
  parámetros de Gemini (`geminiTextModel`, `geminiTextFallbackModel`), fal.ai
  (`falImageModel`, `falVideoModel`, `falPollIntervalMs`, `falTimeoutMs`) y R2
  (`r2AccountId`, `r2AccessKeyId`, `r2Bucket`, `r2PublicBaseUrl`,
  `r2Endpoint`, `r2MaxUploadBytes`). Los secretos (`geminiApiKey`, `falKey`,
  `r2SecretAccessKey`) se guardan **cifrados** con AES-256-GCM usando
  `ENCRYPTION_KEY` (mismo esquema que `ConnectedAccount`). Un campo `null`
  significa «usar la variable de entorno de respaldo»; los secretos nunca se
  devuelven por HTTP.

**Reglas de integridad:** cascadas `Brand → Publication → PublicationTarget →
TargetMetric` y `Publication → PublicationAuditEvent`, `Brand → ConnectedAccount`, `Brand → AnalyticsInsight`,
`Brand → BrandAiSettings`, `Brand → PromptTemplate`,
`Brand → MetaOAuthSession/LinkedInOAuthSession`,
`User → AuthSession → RefreshToken` y `User → Publication` (creador)
(`onDelete: Cascade`); aprobación con `SET NULL` (borrar un usuario no borra
lo que aprobó); `UserAuditLog.targetUser` usa `RESTRICT` para impedir borrar
cuentas con historial, y `actorUser` usa `SET NULL`; `User.deactivatedBy`
también usa `SET NULL` (borrar al admin que desactivó no borra la cuenta
desactivada); índices `[userId, status]`
(bandeja por estado),
`[brandId, createdAt]` (biblioteca de medios, más recientes primero) e índice
`[publicationTargetId, capturedAt]` (series temporales).

**Cobertura de requisitos:** roles + credenciales para auth ✓, multisesión con
refresh rotatorio y revocación ✓, multi-marca con
contexto IA por marca ✓, trazabilidad de
prompts/modelos/tokens ✓, plantillas de prompt reutilizables por marca ✓, flujo de estados para n8n (con aprobación
`PENDING_APPROVAL` y `dispatchedAt`) ✓, configuración de IA por marca
(`BrandAiSettings`, secretos cifrados) ✓, identidad visual por marca
(`brandColors`/`visualStyle`) ✓, tokens OAuth por marca y plataforma
con ciclo de vida ✓ (Meta y LinkedIn; LinkedIn además con refresh token y
sesión temporal de organización),
publicación por canal con reintentos (`status` + `errorMessage` + `failure`/`retryCount`) ✓, formato
Feed/Reel por destino ✓, auditoría de aprobación ✓, métricas para Analytics ✓,
Insights IA cacheados por marca (`AnalyticsInsight`) ✓.

**Decisión (resuelta):** `copy`/`mediaUrl` son **obligatorios** — el enum lo
confirma: DRAFT = "creado o generado por IA, editable", es decir, la fila solo
existe *después* de generar. Nada existe en BD antes de la generación.
`title` nace **opcional**: es encabezado del dashboard (las redes destino no
tienen campo de título propio), así que no bloquea el flujo.

**Historial:** `prisma/migrations/20260921171619_init/` (esquema base de 4
tablas) + `prisma/migrations/20260922012202_init/` (5 correcciones de diseño)
+ `prisma/migrations/20260927165028_brand_support/` (Brand + campos nuevos,
generada por `migrate diff` + `migrate deploy`: `migrate dev` no corre sin TTY
en este entorno). Requirió reset en dev (filas seed vs. `brandId` requerido).
+ `prisma/migrations/20260927170741_draft_content_required/` (`copy`/`mediaUrl`
a NOT NULL, SQL manual de 2 líneas; requirió backfill de la fila DRAFT seed y
`migrate resolve --rolled-back` tras el primer intento fallido).
+ `prisma/migrations/20261020144054_add_publication_format_to_targets/`
  (`PublicationFormat` + `PublicationTarget.format` NOT NULL default `FEED`;
  los targets existentes quedan `FEED` por el default).
+ `prisma/migrations/20261020215050_publication_model_text_manual/`
  (`Publication.modelText` con default `'manual'`; backfill de los borradores
  manuales previos, que traían el default del modelo de Gemini).
+ `prisma/migrations/20261020233000_publication_dispatch_retry/`
  (`Publication.dispatchAttemptId` para validar reportes de n8n del intento
  vigente, `PublicationTarget.failure` JSONB y `retryCount` con default 0).
+ `prisma/migrations/20261021112955_add_publication_title/` (`Publication.title`
  opcional, SQL manual de 1 línea; las filas existentes quedan en NULL).
+ `prisma/migrations/20261021223548_meta_oauth_accounts/`
  (enum `AccountAuthType` con `META_OAUTH`, `ConnectedAccount.authType`/
  `metaPageId`, tabla `MetaOAuthSession` con FK a `Brand` en cascada).
+ `prisma/migrations/20261023120000_auth_sessions/` (`AuthSession` +
  `RefreshToken`: multisesión, refresh opaco hasheado y rotación; aplicada con
  `migrate deploy`).
+ `prisma/migrations/20261024150836_publication_gallery_index/` (índice
  `[brandId, createdAt]` para la biblioteca de medios; SQL manual de 1 línea).
+ `prisma/migrations/20261025020528_linkedin_oauth_accounts/`
  (`AccountAuthType.LINKEDIN_OAUTH`, `ConnectedAccount.refreshTokenExpiresAt`
  y la tabla `LinkedInOAuthSession` con su enum de estado; generada con
  `migrate dev`).
+ `prisma/migrations/20261025180000_analytics_insight/` (`AnalyticsInsight`:
  cache por marca con `brandId` único, FK cascade, `recommendations TEXT[]` y
  `dataHash`; aplicada con `migrate deploy`).
+ `prisma/migrations/20261102130000_user_soft_delete_audit/`
  (`User.isActive`/`deactivatedAt`/`deactivatedById` con FK `SET NULL` y tabla
  `UserAuditLog`: `targetUser` `RESTRICT`, `actorUser` `SET NULL`, enum
  `UserAuditAction`).
+ `prisma/migrations/20261102160000_user_brand_membership/`
  (`User.brandId` nullable con FK a `Brand` y `ON DELETE SET NULL`; índice
  `[brandId]`). Backfill `20261102160500_backfill_marketing_brand`: si la
  instalación tiene una sola marca, asigna a ella los `MARKETING` existentes.
  `20261102161000_clear_admin_brand` limpia la marca de todos los ADMIN:
  ADMIN global, MARKETING con una marca.
+ `prisma/migrations/20261109130000_prompt_templates/`
  (tabla `PromptTemplate` con FK a `Brand` en cascada, defaults de
  plataforma/formato/media e índices; `Publication.promptTemplateId` con FK
  `SET NULL`).
+ `prisma/migrations/20261109141625_brand_ai_settings/` (`BrandAiSettings`:
  configuración de IA por marca, secretos cifrados y `brandId` único con FK
  cascade; generada con `migrate dev`).
+ `prisma/migrations/20261117120000_brand_visual_identity/` (`Brand.brandColors`
  como `TEXT[]` y `Brand.visualStyle` como `TEXT`; SQL manual para mantener el
  default de array vacío).
+ `prisma/migrations/20261123162038_publication_audit_events/`
  (`PublicationAuditEvent` + enum de acciones, FKs `Publication CASCADE` y
  `User SET NULL`, índices por publicación/actor; generada con `migrate dev`).
El seed deja 1 admin (hash argon2id real desde `SEED_ADMIN_*`: bootstrap
inicial; después un ADMIN crea más cuentas con `POST /api/users`) + 1 marca + 1 usuario
marketing asignado a la marca demo (hash real desde
`SEED_MARKETING_PASSWORD`) + 1 publicación PUBLISHED
aprobada con 2 targets y métricas + 1 DRAFT con contenido editable
(`prisma db seed`, re-ejecutable pero **destructivo**: primero borra
cuentas, marcas, publicaciones, cuentas conectadas y métricas existentes, y
después repuebla; falla rápido sin las env o con valores de ejemplo de
`SEED_*`).

Notas de mantenimiento: el generator es `prisma-client`. Genera tipos `.ts`
junto a las entradas runtime que el paquete importa
(`./generated/prisma/client.js` en `src/index.ts` y en `seed.ts`): **no
borres los `.js`/`.d.ts` de `src/generated/`**, son parte de la salida. Si
quedan desactualizados, regenera con `pnpm --filter database run build` en
vez de borrarlos a mano.

## 3. Comandos

```bash
pnpm --filter database exec prisma migrate dev --name <cambio>  # nueva migración
pnpm --filter database run build      # = prisma generate + tsc
pnpm --filter database run generate   # regenerar cliente tras editar schema
pnpm --filter database run studio     # inspector visual
pnpm --filter database exec prisma db seed  # admin + marca + usuarios + pubs + métricas (DESTRUCTIVO: limpia y repuebla; exige SEED_* reales en .env)
pnpm --filter database run push       # prototipado sin migración (no usar para tesis)
pnpm --filter database run reset      # ⚠️ borra datos locales
```
