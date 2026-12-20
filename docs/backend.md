# Backend — `apps/api` (NestJS 12)

> Patrón vigente: Clean Architecture por módulo
> (`modules/<modulo>/{domain,application,infrastructure,presentation}`),
> estrenado en `modules/auth` y a replicar en el resto.
> Despliegue Docker/Render: [`deployment.md`](./deployment.md) y
> [`../apps/api/Dockerfile`](../apps/api/Dockerfile).

## 1. Módulo auth (JWT + multisesión + argon2id)

Login tradicional email/password (OAuth fuera de alcance por ahora). El
**access token es un JWT corto** (15 min) que viaja en cookie `HttpOnly`; el
**refresh token es opaco** (48 bytes aleatorios, no JWT), se guarda **solo
hasheado (SHA-256)** y se rota en cada refresh. Cada login crea una
`AuthSession` (una por dispositivo/navegador), lo que habilita multisesión y
revocación inmediata.

```text
POST   /api/auth/login                 → Set-Cookie access+refresh + { user }        (200; 401 credencial inválida; body: rememberMe?)
POST   /api/auth/refresh               → lee Cookie refresh; rota el par + { user }  (200; 401 refresh inválido/reusado/ausente)
POST   /api/auth/logout                → revoca la sesión y borra cookies            (204; público e idempotente)
GET    /api/auth/me                    → SafeUser                                    (protegida; sonda del guard)
GET    /api/auth/sessions              → AuthSessionView[]                           (protegida; marca la actual)
DELETE /api/auth/sessions/:sessionId   → revoca una sesión propia                    (204; si es la actual, borra cookies)
POST   /api/auth/sessions/revoke-others→ cierra todas menos la actual                (204)
GET    /api/users                      → { users: SafeUser[] }                      (solo ADMIN; createdAt DESC)
POST   /api/users                      → { user: SafeUser }                         (solo ADMIN; 201; 409 email;
                                                                                body: name,email,password,role,brandId?;
                                                                                brandId obligatorio para MARKETING)
PATCH  /api/users/:id                  → { user: SafeUser }                         (solo ADMIN; name/role/brandId/password?;
                                                                                email inmutable; ADMIN no acepta brandId)
POST   /api/users/:id/deactivate       → { user: SafeUser }                         (solo ADMIN; body: reason?)
POST   /api/users/:id/reactivate       → { user: SafeUser }                         (solo ADMIN)
GET    /api/users/:id/audit            → { events: UserAuditEvent[] }               (solo ADMIN)
```

El alta pública `POST /api/auth/register` se eliminó: solo un `ADMIN` crea cuentas
desde `POST /api/users`. Esa ruta **no inicia sesión** ni fija cookies; el usuario
creado entra después con `POST /api/auth/login`.

**Pertenencia por rol.** `ADMIN` es **siempre global** (`brandId = null`);
`MARKETING` **siempre pertenece a una marca**. Reglas:
- crear un ADMIN ignora cualquier `brandId`; crear un MARKETING lo exige;
- editar un ADMIN no permite asignarle marca; al promover un MARKETING a
  ADMIN se limpia la marca; al degradar un ADMIN a MARKETING se exige una
  marca existente;
- `GET /api/brands` devuelve todas para ADMIN y solo la propia para MARKETING;
- `JwtAuthGuard` recarga rol/marca/estado desde la BD en cada petición;
- publicaciones, cuentas, analytics, uploads y generación rechazan con 403 un
  `brandId`/`:brandId`/`:id` de otra marca. El guard de publicaciones valida
  el `brandId` real de la fila antes de leer o mutar;
- las cuentas MARKETING previas sin marca se backfillean si hay una sola
  marca; las cuentas ADMIN previas con marca se limpian en la migración.

**Desactivación (soft delete).** Las cuentas nunca se borran: `User.isActive`
pasa a `false`, se guarda `deactivatedAt`/`deactivatedById` y se revocan todas
las `AuthSession` del usuario. El correo sigue siendo único; para reutilizarlo
se reactiva la cuenta. La tabla `UserAuditLog` registra `CREATED`,
`DEACTIVATED` y `REACTIVATED` con actor, motivo y fecha, incluso después de
reactivar. Reglas: un ADMIN no puede desactivarse a sí mismo ni desactivar al
último ADMIN activo; ambas respuestas son 403. La operación es idempotente y no
duplica eventos. Login, refresh y el guard (`isActive` de la sesión + usuario)
rechazan cuentas inactivas.

Capas (`src/modules/auth/`):

- `domain/` — entidades puras `User` y `AuthSession` (interfaces +
  `toSafeUser`; sin clases por decisión documentada abajo), errores propios y
  puertos con `Symbol()`: `USERS_REPOSITORY`, `BRAND_LOOKUP`,
  `PASSWORD_HASHER`,
  `TOKEN_ISSUER` (access JWT), `REFRESH_TOKEN_SERVICE` (emisión/hash del
  refresh opaco), `AUTH_SESSIONS_REPOSITORY` y `SESSION_ISSUER`.
- `application/` — casos de uso puros que dependen solo de puertos:
  `Login` / `Refresh` / `Logout` / `GetMe` /
  `ListAuthSessions` / `RevokeAuthSession` / `RevokeOtherSessions`, más
  `AuthSessionIssuer` (crea la sesión y emite el par en login) y la gestión
  de cuentas `CreateUser` / `UpdateUser` / `ListUsers` / `DeactivateUser` /
  `ReactivateUser` / `ListUserAudit` (solo ADMIN; no emiten sesión). Mensaje único ante email
  inexistente o password incorrecto.
- `infrastructure/` — `PrismaUsersRepository`, `PrismaBrandLookup` y
  `PrismaAuthSessionsRepository` (rotación transaccional, detección de reuso,
  revocación), `Argon2PasswordHasher`, `JwtTokenIssuer` (firma/verifica el
  access con `sub`, `email`, `role`, `sid`), `CryptoRefreshTokenService`
  (random + SHA-256), `JwtAuthGuard` global (sin passport, a propósito) con
  opt-out `@Public()`.
- `presentation/` — controllers delgados (sin try-catch), schemas Zod
  (`login` / `create-user` / `update-user` / `deactivate-user`; `refresh` no
  lleva body: lee la cookie), `@CurrentUser()` y fijado/borrado de cookies.
  `UsersController` expone listado, alta, edición, desactivación, reactivación
  y auditoría; la autorización ADMIN vive en los casos de uso
  (`ForbiddenError` → 403) y `UserNotFoundError` → 404.

Traducción dominio→HTTP centralizada en `src/shared/filters.ts`
(`DomainExceptionFilter`, global vía `APP_FILTER`). Compartidos transversales
en `src/shared/`: `errors.ts`, `decorators.ts`, `filters.ts`, `env-file-path.ts`,
`encryption.ts`, `network-safety.ts`, `brand-access.ts`, `brand-access.guard.ts`,
`ai-prompt-guardrails.ts`, `ai-refusal.ts` y `prisma/`.
Regla de dirección: **`src/shared/` nunca importa de `src/modules/`.**

## 2. Flujo de autenticación (explicación simple)

**Idea general:** el access JWT es un pase corto que dice “este usuario hizo
login en esta sesión”. El refresh es una llave larga y opaca que solo sirve
para pedir un pase nuevo. El servidor guarda la sesión y el hash de la llave,
así que puede cortar el acceso cuando quiera.

```text
1. LOGIN
   email + password ──→ verifica argon2id
                     ──→ crea AuthSession (dispositivo, IP, userAgent, expira)
                     ──→ genera refresh aleatorio y guarda SOLO su SHA-256
                     ──→ firma access JWT { sub, email, role, sid } (15 min)
                     ──→ Set-Cookie HttpOnly: accessToken + refreshToken
                     ──→ responde { user } (los tokens nunca van en el JSON)

2. CADA PETICIÓN
   navegador ── Cookie accessToken ──→ guard
                                      ├─ verifica firma y expiración
                                      ├─ lee `sid`
                                      └─ comprueba en BD que la sesión siga activa
   El guard también recarga rol, marca y `isActive` del usuario.
   Sesión revocada/vencida o usuario inactivo ──→ 401 (aunque el JWT aún tenga firma válida)

3. EL ACCESS EXPIRA (15 min)
   frontend recibe 401 ──→ POST /api/auth/refresh (cookie refresh viaja sola)
   servidor:
     ├─ hashea el refresh recibido y lo busca
     ├─ valida que no esté usado/vencido y que la sesión siga activa
     ├─ marca el actual como usado y crea el siguiente (rotación)
     ├─ actualiza lastUsedAt/expiresAt de la sesión
     └─ firma un access nuevo ──→ Set-Cookie con el par nuevo
   El frontend reintenta UNA vez la petición original (single-flight: varias
   peticiones concurrentes comparten el mismo refresh).

4. REUSO DE REFRESH (posible robo)
   Llega un refresh ya consumido:
     ├─ dentro de 15 s → se rechaza sin revocar (pestañas concurrentes)
     └─ después de 15 s → se asume robo: se revoca la sesión completa
   Como el guard valida `sid` en cada petición, la revocación es inmediata.

5. LOGOUT
   POST /api/auth/logout ──→ hashea el refresh y revoca su sesión en BD
                     ──→ borra ambas cookies
   Es público para que funcione aunque el access ya haya expirado.

6. MULTISESIÓN
   Cada login/dispositivo = una AuthSession independiente.
   GET /api/auth/sessions lista las activas (marca la actual con el `sid`).
   DELETE /api/auth/sessions/:id revoca una propia.
   POST /api/auth/sessions/revoke-others cierra todas menos la actual.
```

**Cookies.** Los tokens jamás van en el JSON (un token en el cuerpo queda
expuesto a XSS vía JS). Viajan en cookies `HttpOnly`, `SameSite=Lax`,
`Path=/` y `Secure` solo en producción. Con “Mantener sesión activa”
(`rememberMe: true`) ambas cookies son persistentes (`Max-Age`: access 15 min,
refresh 7 días por default); sin él son cookies de sesión y mueren al cerrar
el navegador. Los usuarios creados por un ADMIN no reciben sesión: deben
hacer login. Una cuenta desactivada no puede autenticarse y sus sesiones se
revocan. Nombres y opciones centralizados en `infrastructure/auth-cookies.ts`.

**Limpieza.** Las sesiones vencidas del usuario se eliminan de forma
oportunista en login (`deleteExpiredForUser`); no hay cron en esta
fase. La ventana de gracia de refresh concurrentes es de 15 s.

**CSRF.** Al autenticar por cookie, los POST quedan expuestos a CSRF
cross-site; `SameSite=Lax` lo mitiga y los tokens CSRF quedan pendientes si el
jurado los exige. Frontend (`docs/frontend.md`): axios con
`withCredentials: true`.
**Decisión argon2id sobre bcrypt (punto defendible en tesis):** bcrypt es lento
a propósito pero no es memory-hard (expuesto a GPU/ASIC) y trunca a 72 bytes;
argon2id es la primera recomendación OWASP para hashing de contraseñas
(resistente a GPU/ASIC por costo de memoria + tiempo). Parámetros explícitos en
`Argon2PasswordHasher` (`argon2id`, m=19 MiB, t=2, p=1). Queda tras el puerto
`PasswordHasher`: intercambiable sin tocar casos de uso. Los tokens JWT no se
hashean: se firman con HMAC (rápido por diseño).

**Decisión entidad-interfaz sobre entidad-clase:** con validación Zod-first no
hay `class-transformer` (la única ganancia real de una clase), y las entidades
hoy no tienen comportamiento. Una clase con solo props + getters sería
ceremonia. Revisitar cuando una entidad necesite métodos
(p. ej. `publication.canTransitionTo(...)`).

## 3. Contratos del api

1. **Secretos JWT son propiedad del api** (`JWT_ACCESS_SECRET`, opcionales
   `JWT_ACCESS_EXPIRES_IN_SECONDS=900` y `JWT_REFRESH_EXPIRES_IN_SECONDS=604800`;
   este último es el TTL del refresh opaco y de la sesión, no de un JWT).
   Viven en `apps/api/.env`, que carga el `ConfigModule` propio de Nest
   (`isGlobal`, ruta anclada al package root en `src/shared/env-file-path.ts` —
   independiente del CWD en dev, `dist/` y tests; sin `dotenv` como dependencia
   directa). `DATABASE_URL` sigue siendo exclusiva de `packages/database`.
   Variables reales siempre ganan. Validación de forma con Zod en la factoría
   de opciones. `JWT_REFRESH_SECRET` ya no existe: el refresh no se firma.
   `JWT_REFRESH_EXPIRES_IN_SECONDS` es sliding: cada rotación renueva la
   ventana (604800 = 7 días por defecto).
2. **Validación Zod-first (NestJS v12):** schemas en `@Body({ schema })` +
   `StandardSchemaValidationPipe` como `APP_PIPE` en `AppModule` (aplica igual
   en prod que en tests, que no pasan por `main.ts`).
   `class-validator` no se usa en código nuevo.
3. **Guard global:** todo queda protegido salvo rutas con `@Public()`
   (`GET /api`, la raíz de `AppController`, es pública y responde
   `Hello World!`; es la sonda de salud que usa Render).
4. **Datos solo vía `this.prisma.client.<modelo>...`.** El api nunca depende de
   `pg` / `@prisma/adapter-pg`.
5. **CORS con credenciales** (`setup-app.ts`, heredado por e2e): sin
   `enableCors({ origin, credentials: true })` el dashboard (otro origen) no
   puede autenticarse con cookies. Orígenes coma-separados en `WEB_ORIGIN`
   (`apps/api/.env`).
6. **Los proveedores de IA son solo backend:** `GEMINI_API_KEY`,
   `GEMINI_TEXT_MODEL` (default `gemini-3.8-flash`) y
   `GEMINI_TEXT_FALLBACK_MODEL` (`gemini-3.5-flash-lite`) viven en
   `apps/api/.env` como respaldo; una marca puede sobrescribirlos desde
   `BrandAiSettings` (cifrados en DB, §11). El navegador nunca los recibe. La
   generación usa `fetch` nativo, salida JSON estructurada y Zod, sin SDK de
   Gemini. Opcionalmente, `OPENAI_COMPATIBLE_*` añade un proveedor global
   compatible con la API de OpenAI como último eslabón (OpenAI, OpenRouter,
   Groq, DeepSeek, Together, Ollama/LM Studio, etc.; §9.1). Con el modo agente,
   `FAL_*` y `R2_*` también viven solo en el backend (`fetch` para fal.ai y
   `@aws-sdk/client-s3` + `@aws-sdk/lib-storage` para R2).

## 4. Módulo publications (human-in-the-loop)

Máquina de estados (transiciones permitidas en `domain/publication.entity.ts`
via `canTransition`; n8n mueve `SCHEDULED → PROCESSING → PUBLISHED/PARTIAL/FAILED`):

```text
POST   /api/publications            → crea DRAFT (verifica la marca: 404 si no existe)
GET    /api/publications?brandId=&status= → bandeja (usa índice [brandId, status])
GET    /api/publications/media?brandId=&mediaType=IMAGE|VIDEO&page=1&limit=24
                                → biblioteca de medios fal (solo modelMedia != null;
                                  orden createdAt DESC; página + hasMore)
GET    /api/publications/:id        → detalle (404 si no existe)
PATCH  /api/publications/:id        → edita title/copy/media solo en DRAFT (dueño o admin)
POST   /api/publications/:id/submit → DRAFT → PENDING_APPROVAL (dueño o admin)
POST   /api/publications/:id/approve→ PENDING_APPROVAL → SCHEDULED, solo ADMIN
                                   (body { scheduledAt }; exige ≥1 canal; fija
                                   approvedBy/approvedAt)
POST   /api/publications/:id/publish-now → PENDING_APPROVAL → SCHEDULED con
                                   scheduledAt=now y despierta a n8n (202; solo ADMIN)
POST   /api/publications/:id/retry → PARTIAL/FAILED → SCHEDULED solo con los
                                   targets fallidos elegidos (202; solo ADMIN)
POST   /api/publications/:id/reject → PENDING_APPROVAL → DRAFT, solo ADMIN
GET    /api/publications/:id/audit?action=&actorUserId=&status=
                                   → bitácora inmutable de la publicación, solo ADMIN
GET    /api/publications/audit?limit=50 → últimos eventos (solo ADMIN; límite 1–100;
                                   un ADMIN scopeado solo ve su marca)
```

Cada transición de estado escribe un `PublicationAuditEvent` en la misma
transacción que el cambio (`create`, `update` con `audit`, `markProcessing` y
el unit of work de dispatch); los reportes por destino también generan eventos
sin cambio de estado (`PROCESSING → PROCESSING`). Los procesos de n8n y el
barrido de leases registran `actorUserId = null`; la UI muestra «Sistema». La
bitácora no expone endpoints de actualización ni borrado. La FK de publicación
usa `ON DELETE CASCADE`: borrar una marca/publicación elimina sus eventos; no
hay retención histórica independiente.

Autorización en los casos de uso (no en guards): el `requester` (`id` + `rol`
del `@CurrentUser()`) viaja al caso de uso; dueño-or-admin para editar/enviar,
solo-ADMIN para aprobar/publicar-ahora/rechazar/reintentar. Errores:
`PublicationNotFoundError` → 404, `InvalidPublicationTransitionError` → 400,
`PublicationWithoutTargetsError` → 400 (submit o aprobar sin canales),
`ForbiddenError` → 403, `PublicationRetryNotAllowedError` y
`RetryLimitExceededError` → 409.

`title` es opcional (Text, máximo 200 en la validación Zod; cadena vacía o
`null` lo limpian). Es encabezado del dashboard: las redes destino no tienen
parámetro de título, así que el claim entrega la `caption` de cada target ya
fusionada con `composeCaption` (título + descripción; ver §7). En la UI `copy`
se muestra como «Descripción».

**Biblioteca de medios (`GET /api/publications/media`):** solo lectura y fuente de
verdad en la tabla `Publication` (`modelMedia != null`), nunca en un listado
del bucket R2. `brandId` es obligatorio; `mediaType` es opcional; `page` es
entero ≥ 1 (default 1) y `limit` entero entre 1 y 100 (default 24). La consulta
usa el índice `[brandId, createdAt]` y devuelve `{ items, page, hasMore }` con
`publicationId`, `title`, `mediaUrl`, `mediaType`, `modelMedia`, `status` y
`createdAt`; no expone `copy` ni el prompt. Misma autenticación que la bandeja
(guard global, visibilidad por marca) y la ruta `/media` se declara antes de
`/:id` para que no la capture el parámetro.

**Destinos omnicanal (sin módulo propio):** la publicación decide *qué*,
el target *dónde y cómo*. Anidados bajo la publicación (la lectura pasa por
el guard de marca; las mutaciones exigen dueño o admin, solo antes de
programar):

```text
GET    /api/publications/:id/targets                       → canales con estado y formato
POST   /api/publications/:id/targets { platform, format? } → adjunta canal (409 si duplica)
PATCH  /api/publications/:id/targets/:platform { format }  → cambia Feed/Reel
DELETE /api/publications/:id/targets/:platform             → quita canal (404 si no existe)
```

`format` es `FEED | REEL`. Reglas:

- `FEED` es válido para imágenes y videos en cualquier plataforma.
- `REEL` exige `mediaType=VIDEO` y solo se permite en Facebook/Instagram.
- Default al adjuntar: video en Facebook/Instagram → `REEL`; el resto → `FEED`.
- `PATCH` y `POST` rechazan combinaciones inválidas con
  `InvalidTargetFormatError` → 400.
- Cambiar la publicación a `IMAGE` con targets `REEL` adjuntos → 400; primero
  hay que pasarlos a `FEED`.
- `submit` valida los formatos de todos los canales antes de pasar a
  `PENDING_APPROVAL`.

El backend solo valida y persiste la intención; n8n la traduce a endpoints.
En Instagram ambos formatos se publican como `REELS` con
`share_to_feed=true` (Meta deprecó el video de feed nativo), así que
`FEED`/`REEL` no cambia la visibilidad del feed; en Facebook sí cambia el flujo
(`/videos` vs. `video_reels`). Ver `docs/n8n.md` §3.

Regla: `submit` exige ≥1 canal (`PublicationWithoutTargetsError` → 400). La
unicidad `[publicationId, platform]` la garantiza la BD; el caso de uso la
verifica antes para un 409 limpio. n8n actualiza cada target (`status`,
`externalPostId/Url`, `errorMessage`, `failure`, `publishedAt` en éxito) y
escribe `TargetMetric`.

**Fallos y reintento por destino:** cada `PublicationTarget` guarda `failure`
(JSON tipado: `kind`, `stage`, `retryable`, `requiresAction`, códigos de Meta,
mensaje, acción y trace id) y `retryCount`. El clasificador vive en
`domain/target-failure.ts` y aplica precedencia subcódigo → código →
HTTP/`is_transient`. Un timeout/5xx en `PUBLISH` sin código del proveedor es
`UNKNOWN_OUTCOME` y nunca se ofrece reintento; un 4xx desconocido es rechazo
seguro y sí puede reintentarse. Los fallos históricos sin `failure` se
clasifican al leer con etapa conservadora `PUBLISH`.

`POST /api/publications/:id/retry` (ADMIN, body `{ platforms }`, solo
`FACEBOOK | INSTAGRAM`) revalida bajo lock, exige `PARTIAL/FAILED`, fallo
`retryable`, menos de 3 intentos y que el target siga `FAILED`. Reinicia solo
esos targets a `PENDING`, incrementa `retryCount`, deja la publicación
`SCHEDULED`, limpia `dispatchAttemptId` y conserva `approvedBy/approvedAt` (no
hay re-aprobación). Después despierta a n8n; si el webhook falla, el cron de 1
minuto la levanta. Los targets `SUCCESS` no se tocan.

**Transacciones de despacho:** `PublicationUnitOfWork` abre una transacción
Prisma y bloquea la fila de la publicación (`SELECT ... FOR UPDATE`). Reporte,
cierre terminal, watchdog y reintento comparten ese lock. Así dos reportes
concurrentes (Facebook e Instagram) no dejan la publicación atascada en
`PROCESSING`: el primero ve al otro `PENDING`, el segundo cierra el estado
terminal. El reporte valida `dispatchAttemptId`; uno viejo → 409
(`StaleDispatchAttemptError`).

**Métricas (sin módulo propio):** snapshots por destino, base de los gráficos
de Analytics. Solo en destinos `SUCCESS` (medir lo no publicado es ruido;
`TargetNotPublishedError` → 400):

```text
GET    /api/publications/:id/targets/:platform/metrics → historial por capturedAt
POST   /api/publications/:id/targets/:platform/metrics → registra snapshot
       { impressions?, likes?, comments?, shares?, clicks? } (enteros ≥0)
```

Cada POST es una fila (serie temporal, índice `[publicationTargetId,
capturedAt]`); la tasa de engagement se calcula al leer, nunca se almacena. El
dashboard usa esta vía con JWT; n8n usa la superficie de servicio equivalente
de §7 (`/api/v1/dispatch/targets/:id/metrics`).

## 5. Módulo brand (Gestión de Marcas)

Siguiendo el patrón Clean Architecture ya establecido, el módulo de **Brand** expone el CRUD básico de las marcas conectadas a la aplicación.

Además de la identidad (`name`, `logoUrl`, `websiteUrl`) y el contexto de IA
(`aiTone`, `aiBrandVoice`, `aiTargetAudience`, `defaultHashtags`), la marca
guarda `brandColors` (paleta hex, máximo 12) y `visualStyle` (estilo visual en
texto libre). Ambos campos alimentan los prompts de imagen/video para que la
media generada respete la identidad visual de la marca.

```text
POST   /api/brands         → crea una nueva marca (valida con Zod, 201)
GET    /api/brands         → lista completa de marcas ordenadas por fecha descendente
                        (envuelta: `{ brands }`; el detalle va como `{ brand }`)
GET    /api/brands/:id     → obtiene los detalles de la marca (404 si no existe)
PATCH  /api/brands/:id     → actualiza parcialmente la información de la marca
DELETE /api/brands/:id     → elimina una marca de forma permanente (204)
```

**Permisos:** `GET /api/brands` y `GET /api/brands/:id` están disponibles para cualquier
sesión, pero un usuario con marca solo ve/consulta la suya. `POST` exige el
ADMIN global (`brandId = null`); `PATCH`/`DELETE` exigen ADMIN y respetan la
marca asignada (`AdminGuard` + `assertBrandAccess`). MARKETING puede consultar
su marca y publicar contenido en ella, pero no crearla, editarla ni eliminarla.

Capas (`src/modules/brand/`):

- `domain/` — entidad `Brand` pura (interfaz sin decoradores). Definición del puerto `BrandsRepository` (`BRANDS_REPOSITORY`).
- `application/` — casos de uso `CreateBrand`, `GetBrand`, `GetBrands`, `UpdateBrand`, `DeleteBrand`. Orquestan la lógica sin estar acoplados a la base de datos o a HTTP. Lanzan errores de dominio como `BrandNotFoundError`.
- `infrastructure/` — `PrismaBrandsRepository` es el único que conoce Prisma. Mapea la fila de la DB de vuelta hacia la interfaz pura de la capa de dominio.
- `presentation/` — controlador REST (`BrandController`) muy delgado. Solo usa Zod para validar (schemas `create-brand.schema.ts` y `update-brand.schema.ts`) y delega el control.

**Traducción de Errores**:
En caso de buscar o intentar actualizar/eliminar un ID inexistente, el caso de uso arroja `BrandNotFoundError`. El filtro global `DomainExceptionFilter` (en `src/shared/filters.ts`) atrapa esta excepción pura y devuelve automáticamente un `404 Not Found` al cliente.

**Tests**: 8 unitarios (`test/unit/modules/brand/`) con repositorio stub tipado y
`test/rbac.e2e-spec.ts` para los permisos ADMIN/MARKETING de marcas y cuentas.

## 6. Módulo connected-accounts (ConnectedAccounts)

Gestiona la vinculación de cuentas de redes sociales (Facebook, Instagram, LinkedIn, TikTok) pertenecientes a una marca (`Brand`). Punto de extensión para el despacho (n8n): hoy lo consume el claim de dispatch.

```text
POST   /api/brands/:brandId/accounts            → conecta/actualiza una cuenta con token manual (Upsert, 201)
GET    /api/brands/:brandId/accounts            → lista cuentas conectadas sanitizadas (sin tokens, 200)
POST   /api/brands/:brandId/accounts/verify     → prueba el token contra la API real sin persistir (200 { valid, displayName }; 400 si el proveedor lo rechaza)
DELETE /api/brands/:brandId/accounts/:platform  → desvincula la cuenta (204; 404 si no estaba vinculada)
POST   /api/brands/:brandId/accounts/instagram/from-facebook → conecta Instagram reutilizando el Page token guardado de Facebook (201)
```

**Permisos:** `GET /api/brands/:brandId/accounts` está disponible para cualquier
sesión (sin tokens), pero solo si `:brandId` coincide con la marca asignada.
Todas las mutaciones (`POST`, `verify`, `DELETE`,
`instagram/from-facebook`) y las rutas autenticadas de OAuth (`start`, `session`,
`complete`) exigen `ADMIN` y pasan por `BrandAccessGuard`. Los callbacks
públicos siguen protegidos por el `state` de un solo uso; un usuario MARKETING
no puede iniciar ni completar la conexión.

Endpoints del OAuth de Meta (solo Facebook Pages; Instagram depende de Facebook):

```text
GET  /api/brands/:brandId/accounts/meta/oauth/start                     → URL del diálogo de Facebook Login for Business (200 { authorizationUrl })
GET  /api/connected-accounts/meta/oauth/callback                        → callback público de Meta; siempre 302 al dashboard
GET  /api/brands/:brandId/accounts/meta/oauth/sessions/:sessionId       → estado de la sesión y páginas elegibles (sin Page tokens)
POST /api/brands/:brandId/accounts/meta/oauth/sessions/:sessionId/complete → persiste la página elegida y completa la sesión (201)
```

Endpoints del OAuth de LinkedIn (solo páginas de empresa):

```text
GET  /api/brands/:brandId/accounts/linkedin/oauth/start                     → URL del diálogo de LinkedIn (200 { authorizationUrl })
GET  /api/connected-accounts/linkedin/oauth/callback                        → callback público; siempre 302 al dashboard
GET  /api/brands/:brandId/accounts/linkedin/oauth/sessions/:sessionId       → estado de la sesión y organizaciones (sin tokens)
POST /api/brands/:brandId/accounts/linkedin/oauth/sessions/:sessionId/complete → persiste la organización elegida (201; body { organizationId })
```

Semántica: el dominio usa uniones locales (`AccountPlatform`, `AccountStatus`,
`AccountAuthType`; el adaptador mapea en el borde, sin importar enums de
`@postly/database`). Cada cuenta guarda `authType` (`MANUAL` default |
`META_OAUTH` | `LINKEDIN_OAUTH`) y `metaPageId`: en FACEBOOK coincide con
`externalAccountId`; en INSTAGRAM apunta a la Page que presta el token.
Upsert con token ya vencido nace `EXPIRED` (la UI debe pedir re-autenticar).
Desvincular pone `DISCONNECTED` y **borra los tokens**: no se retienen secretos
de una cuenta suelta; repetir sobre una ya desvinculada es 404. Al desvincular
Facebook también se desvincula Instagram (regla de dependencia confirmada).

**OAuth de Meta (Facebook Login for Business)**:

- Flujo: `start` genera un `state` aleatorio (32 bytes) y guarda solo su
  SHA-256 en `MetaOAuthSession` (TTL 10 minutos); el navegador sale a
  `facebook.com`. El callback (público, sin JWT: el access token dura 15
  minutos) valida y consume el state una sola vez, intercambia el `code` por
  un token de usuario de larga duración y lista las Pages con
  `instagram_business_account{id,username}`. El payload con Page tokens se
  guarda **cifrado** (misma `ENCRYPTION_KEY`) y se borra al completar o
  fallar. El dashboard consulta la sesión (`READY`) y muestra el selector de
  página; `complete` verifica el Page token con `debug_token` y persiste
  FACEBOOK como `META_OAUTH`.
- Instagram no inicia OAuth propio: `instagram/from-facebook` lee el
  `instagram_business_account` de la Page guardada y persiste INSTAGRAM con el
  mismo Page token y `metaPageId`. Sin página vinculada en Meta responde 400
  `META_INSTAGRAM_NOT_LINKED`; nunca asume el vínculo.
- Consistencia: si la marca ya tiene Instagram conectado y se intenta guardar
  otra página (o la página ya no expone la misma cuenta IG), responde 409
  `META_PAGE_MISMATCH` y exige desconectar Instagram primero. Reconectar la
  misma Page sincroniza el token de Facebook **e** Instagram.
- Si Graph rechaza el token compartido (código 190/102), ambas cuentas quedan
  `EXPIRED` conservando tokens, para que la UI pida reconectar Facebook.
- Errores del flujo: `MetaOAuthError` lleva `code` y `httpStatus` propios; el
  filtro global los serializa con `{ statusCode, code, message }`. La tabla de
  **Errores del flujo y qué hacer** lista todos los códigos y su acción.
- Configuración: ver **Conexión con una cuenta real** más abajo. Si faltan
  `META_APP_ID`, `META_APP_SECRET`, `META_OAUTH_REDIRECT_URI` o `WEB_APP_URL`,
  el API arranca y los endpoints responden 503 `META_OAUTH_NOT_CONFIGURED`
  (no se tumba el resto del API). Ojo: si una env está presente pero
  malformada (p. ej. `WEB_APP_URL` sin esquema o `META_GRAPH_VERSION` vacío),
  la validación Zod de opciones sí tumba el bootstrap.

**Conexión con una cuenta real (checklist operativo)**

La implementación está completa; para una cuenta que no sea de prueba hace
falta preparar la app de Meta. Antes de conectar:

1. Crear una app **Business** en `developers.facebook.com` y agregar
   **Facebook Login for Business** e **Instagram** (Instagram API with
   Facebook Login). El flujo usa Pages y Page tokens; una configuración de
   *System user* no aplica.
2. Copiar **App ID** y **App Secret** (*App settings → Basic*) a
   `META_APP_ID`/`META_APP_SECRET`. El secret solo lo usa el backend (cambio
   de `code` y `debug_token`); nunca debe llegar al navegador.
3. Registrar el redirect **exacto** en *Facebook Login for Business →
   Settings → Valid OAuth Redirect URIs* y en `META_OAUTH_REDIRECT_URI`. El
   callback es `https://<api>/api/connected-accounts/meta/oauth/callback`.
   En Live Meta exige **HTTPS**; `localhost` solo funciona en Development.
4. Poner la app en **Live** para cuentas sin rol Admin/Developer/Tester. Para
   usuarios externos se necesita **Business Verification** y **Advanced
   Access** (App Review) de los permisos de Pages e Instagram. En
   Development solo autorizan las cuentas con rol en la app.
5. Completar *App Domains*, sitio web, política de privacidad y eliminación de
   datos; Meta bloquea el modo Live si faltan.
6. (Recomendado) Crear una configuración de Facebook Login for Business de
   tipo **User access token** (no System user) con las Pages/IG y los permisos
   del punto 4, y guardar su ID en `META_OAUTH_CONFIG_ID`. Con `config_id` el
   diálogo envía `response_type=code` + `override_default_response_type=true`
   y **no** envía `scope`. Sin `config_id` se usa `META_OAUTH_SCOPES`.
7. Verificar Page e Instagram: el usuario necesita tareas
   `MANAGE`/`CREATE_CONTENT` (o `PROFILE_PLUS_*`) en la Page, y la cuenta IG
   debe ser profesional y estar vinculada a esa Page. Si el rol viene de
   Business Manager, Meta exige además `ads_read` o `ads_management` para
   publicar en Instagram. PPA (*Page Publishing Authorization*) y 2FA pueden
   bloquear la publicación aunque el token sea válido.

| Variable | Obligatoria | Detalle |
| --- | --- | --- |
| `META_APP_ID` | Sí | App ID **numérico** de la app Business (no Page ID ni IG App ID). |
| `META_APP_SECRET` | Sí | Solo backend; no se registra ni se envía al frontend. |
| `META_OAUTH_REDIRECT_URI` | Sí | Igual al panel de Meta, carácter por carácter; HTTPS en Live. |
| `WEB_APP_URL` | Sí | URL absoluta del dashboard; destino del 302 del callback. |
| `META_OAUTH_CONFIG_ID` | No | Configuración *User access token*; si existe, define permisos/activos y se ignora `META_OAUTH_SCOPES`. |
| `META_OAUTH_SCOPES` | No | Default: `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `instagram_basic`, `instagram_content_publish`, `instagram_manage_insights`. |
| `META_GRAPH_VERSION` | No | Default `v25.0`. `v26.0` es la última (jul. 2026); `v25.0` sigue soportada hasta 2028-07-29. |

**Métricas de Instagram.** El Page token debe incluir
`instagram_manage_insights`; sin ese permiso se puede publicar en IG, pero
Graph rechaza `GET /{ig-media-id}/insights` y `Collect Metrics` no guarda
ningún snapshot, por lo que IG desaparece del chart y de los insights.
Si usas `META_OAUTH_CONFIG_ID`, agrega el permiso a la configuración de
Facebook Login for Business en el panel de Meta (el `config_id` define los
permisos y `META_OAUTH_SCOPES` se ignora); si no, inclúyelo en
`META_OAUTH_SCOPES`. Después **reconecta Facebook**: el OAuth vuelve a emitir
el Page token y sincroniza el de Instagram. Los tokens ya guardados no
adquieren permisos nuevos sin reautorizar.

**Si Meta muestra “Invalid App ID”**

1. Abre el enlace que genera el botón y revisa el parámetro `client_id`.
   Debe ser exactamente el **App ID** de *App settings → Basic*.
2. En Render, confirma que `META_APP_ID` es el App ID numérico de esa app
   (no el placeholder `your_meta_app_id`, un Page ID ni el IG App ID). El API
   ahora rechaza IDs no numéricos con 503 `META_OAUTH_NOT_CONFIGURED` antes de
   redirigir a Meta.
3. `META_OAUTH_CONFIG_ID`, si está definido, debe pertenecer a la **misma
   app**; si no, bórralo temporalmente o crea otra configuración de
   *Facebook Login for Business* en esa app.
4. Guarda los cambios en Render y reinicia/redeploya el servicio. Los env vars
   no se recargan solos.
5. Verifica que la app no esté eliminada/deshabilitada y que estés usando el
   App ID de la app correcta (no el de otra Business).

**Estados y tiempos de la sesión**

`PENDING` (creada por `start`) → `READY` (el callback obtuvo páginas) o
`FAILED` (cancelación o error de Graph); `COMPLETED` al guardar la Page. El TTL
es de **10 minutos desde `start`** y no se extiende. `start` invalida las
sesiones activas anteriores del mismo usuario/marca. El callback es público y
siempre responde 302: con `meta_session`/`meta_brand` si hay sesión (incluida
una vencida, que se marca `FAILED` para que la UI muestre el error), o
`meta_error=invalid_state` si falta el state y `meta_error=expired` si el
state es desconocido o la sesión ya no está `PENDING`. El state
se consume **antes** del intercambio; un fallo de red posterior obliga a
iniciar el flujo de nuevo. `complete` revalida marca/usuario/TTL, exige
`READY`, busca la Page en el payload, verifica el token con `debug_token` y
persiste Facebook (sincronizando Instagram solo si es la misma cuenta ya
conectada).

**Errores del flujo y qué hacer**

| Código | HTTP | Causa típica | Acción |
| --- | --- | --- | --- |
| `META_OAUTH_NOT_CONFIGURED` | 503 | Faltan envs obligatorias | Completar `.env` y reiniciar el API. |
| `META_OAUTH_INVALID_STATE` | 400 | La sesión no está `READY` o el state no es válido | Reiniciar la conexión desde Facebook. |
| `META_OAUTH_SESSION_NOT_FOUND` | 404 | Sesión de otra marca/usuario o eliminada | Iniciar el flujo con el usuario correcto. |
| `META_OAUTH_EXPIRED` | 400 | Pasaron más de 10 minutos o el callback llegó tarde | Volver a conectar. |
| `META_OAUTH_EXCHANGE_FAILED` | 400 | `code` vencido, redirect URI distinto o app mal configurada | Revisar redirect URI y modo de la app; reintentar. |
| `META_OAUTH_DENIED` | 400 | El usuario canceló el diálogo | Reintentar y aceptar todos los permisos. |
| `META_NO_PAGES` | 400 | La cuenta no administra ninguna Page | Crear/pedir acceso a una Page o revisar tareas. |
| `META_PAGE_NOT_FOUND` | 400 | La Page ya no está en el payload | Reiniciar la conexión. |
| `META_TOKEN_EXPIRED` | 400 | `debug_token` inválido o Graph 190/102 | Reconectar Facebook. |
| `META_FACEBOOK_NOT_CONNECTED` | 409 | Se intentó conectar IG sin Facebook | Conectar Facebook primero. |
| `META_PAGE_MISMATCH` | 409 | Instagram ya está vinculado a otra Page | Desconectar Instagram antes de cambiar de Page. |
| `META_INSTAGRAM_NOT_LINKED` | 400 | La Page no expone una cuenta IG profesional | Vincularla en Instagram o Meta Business Suite. |
| `META_PAGE_PERMISSION` | 400 | La Page no tiene tareas de publicación o el token no incluye `pages_manage_posts`/permisos de Instagram | Pedir `MANAGE`/`CREATE_CONTENT` en la Page, reconectar aceptando todos los permisos o revisar el `config_id`. |
| `META_GRAPH_ERROR` | 400/502 | Error de Meta o de red | Revisar el estado de Meta y reintentar. |

Diagnóstico: el callback conserva el `error_description` de Meta en la sesión
`FAILED` (ya no etiqueta cualquier error como “cancelaste”), y
`MetaGraphOAuthClient` registra en el log el endpoint, HTTP, código/subcódigo y
`fbtrace_id`, **sin** tokens ni query strings. Al completar la Page se validan
`tasks` y `scopes` disponibles: si Meta informa que faltan permisos de
publicación, responde `META_PAGE_PERMISSION` antes de guardar una conexión que
fallaría en n8n.

**Límites y comportamientos conocidos**

- `GET /me/accounts` se pide con `limit=200` y sin paginación: una cuenta con
  más de 200 Pages no verá las restantes. Si hiciera falta, habría que seguir
  `paging.next`.
- Los Page tokens derivados de un user token de larga duración suelen no
  vencer (`debug_token` devuelve `expires_at: 0` → `expiresAt: null`), pero
  pueden invalidarse si el usuario cambia la contraseña, revoca la app o
  pierde el rol. Ante 190/102, Facebook e Instagram quedan `EXPIRED`. No hay
  refresh token: la renovación es reconectar por OAuth.
- `appsecret_proof` no está implementado. Si se activa **Require App Secret**
  en Meta, las llamadas del API y de n8n fallarán; dejarlo desactivado o
  implementar la firma (HMAC-SHA256 del token con el App Secret) antes de
  activarlo.
- `META_GRAPH_VERSION` aplica al cliente OAuth; `HttpAccountVerifier` (token
  manual) sigue fijado a `v25.0`. Al subir la versión conviene alinear ambos.
- El flujo solo obtiene y guarda tokens; publicar es responsabilidad de n8n
  con el Page token del claim.

**OAuth de LinkedIn (authorization code)**:

- Flujo: `start` genera un `state` aleatorio (32 bytes) y guarda solo su
  SHA-256 en `LinkedInOAuthSession` (TTL 10 minutos); el navegador sale a
  `linkedin.com`. El callback (público, sin JWT) valida y consume el state una
  sola vez, intercambia el `code` por un token de miembro y lista las
  organizaciones donde el usuario tiene rol de publicación
  (`ADMINISTRATOR`, `CONTENT_ADMINISTRATOR` o
  `DIRECT_SPONSORED_CONTENT_POSTER`; ACL + nombres). El
  payload con tokens y organizaciones se guarda **cifrado** (misma
  `ENCRYPTION_KEY`) y se borra al completar o fallar. El dashboard consulta la
  sesión (`READY`) y muestra **siempre** el selector de página; `complete`
  revalida la administración de la organización y persiste `LINKEDIN` como
  `LINKEDIN_OAUTH`.
- Scopes por defecto: `w_organization_social` (publicar como la página) y
  `rw_organization_admin` (listar/verificar páginas). La app debe tener
  aprobado **Community Management API**; si los scopes no están habilitados,
  LinkedIn rechaza el diálogo antes de volver al callback con
  `unauthorized_scope_error` (la UI muestra la guía para solicitar el producto).
- Guard de scopes: tras intercambiar el `code`, el callback valida que el token
  incluya `w_organization_social` y `rw_organization_admin` antes de llamar a
  `organizationAcls`; si LinkedIn concedió menos permisos, responde
  `LINKEDIN_SCOPE_MISSING` con el permiso faltante.
- Diagnóstico: el callback registra el `error`/`error_description` de LinkedIn
  en el log del API (sin tokens) y guarda el código en la sesión; el dashboard
  muestra el `errorMessage` correspondiente en lugar de asumir cancelación.
- `LinkedIn-Version` por defecto `202610` (configurable) y
  `X-Restli-Protocol-Version: 2.0.0` en las llamadas a `api.linkedin.com/rest`.
- Tokens: el access token dura ~60 días; el refresh token (si la app está
  aprobada para programmatic refresh) ~365 días. Se guardan cifrados en
  `ConnectedAccount` (`accessToken`, `refreshToken`, `expiresAt`,
  `refreshTokenExpiresAt`, `scope`). `refreshTokenExpiresAt` se muestra como
  fecha; el token nunca sale por HTTP.
- **Refresh híbrido**: si hay refresh token, `RefreshLinkedInTokenUseCase`
  renueva el access token de forma perezosa (≤7 días para vencer) antes de
  listar cuentas o entregar credenciales al dispatch. Si el proveedor no
  envió `expiresIn` (`expiresAt = null`), se trata como próximo a vencer y el
  refresh se reintenta en cada listado/despacho. Si no hay refresh token,
  al vencer el access se marca `EXPIRED` y la UI pide reconectar cada ~60
  días. Si el refresh token venció o fue revocado, también se marca `EXPIRED`.
  No hay cron ni dependencia nueva.
- Errores del flujo: `LinkedInOAuthError` lleva `code` y `httpStatus` propios;
  el filtro global los serializa con `{ statusCode, code, message }`. Códigos:
  `LINKEDIN_OAUTH_NOT_CONFIGURED` (503), `LINKEDIN_OAUTH_INVALID_STATE`,
  `LINKEDIN_OAUTH_EXPIRED`, `LINKEDIN_OAUTH_EXCHANGE_FAILED`,
  `LINKEDIN_OAUTH_DENIED`, `LINKEDIN_NO_ORGANIZATIONS`,
  `LINKEDIN_ORGANIZATION_NOT_FOUND`, `LINKEDIN_TOKEN_EXPIRED`,
  `LINKEDIN_REFRESH_FAILED` (400); `LINKEDIN_OAUTH_SESSION_NOT_FOUND` (404);
  `LINKEDIN_ORGANIZATION_NOT_ADMIN` y
  `LINKEDIN_SCOPE_MISSING` (403); `LINKEDIN_API_VERSION_UNSUPPORTED` (503) y
  `LINKEDIN_API_ERROR` (502/503).
- Variables: `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`,
  `LINKEDIN_OAUTH_REDIRECT_URI` (HTTPS y exacto al registrado en LinkedIn),
  `WEB_APP_URL` (destino del redirect final), `LINKEDIN_API_VERSION`
  (default `202610`) y `LINKEDIN_OAUTH_SCOPES` (default
  `w_organization_social,rw_organization_admin`). Si faltan las obligatorias,
  el API arranca y los endpoints responden 503
  `LINKEDIN_OAUTH_NOT_CONFIGURED`. Una env presente pero malformada (p. ej.
  `LINKEDIN_API_VERSION` que no sean 6 dígitos) sí tumba el bootstrap.

Capas (`src/modules/connected-accounts/`):

- `domain/` — entidad `ConnectedAccount` (segura, con `expiresAt`, `refreshTokenExpiresAt` y `hasRefreshToken`) y `ConnectedAccountWithCredentials` (con tokens); tipos del OAuth de Meta (`MetaOAuthSession`, `MetaPageAsset`) y de LinkedIn (`LinkedInOAuthSession`, `LinkedInOrganizationAsset`, `LinkedInTokenSet`). Puertos `CONNECTED_ACCOUNTS_REPOSITORY`, `ACCOUNT_VERIFIER`, `META_OAUTH_CLIENT`, `META_OAUTH_SESSIONS_REPOSITORY`, `LINKEDIN_OAUTH_CLIENT` y `LINKEDIN_OAUTH_SESSIONS_REPOSITORY` (símbolos, sin importar `@postly/database`).
- `application/` — casos de uso puramente funcionales: `UpsertAccountUseCase`, `GetAccountsUseCase`, `DisconnectAccountUseCase`, `VerifyAccountUseCase` (verifica marca + delega al verificador, sin persistir), `GetCredentialsUseCase` (expuesto internamente a otros módulos y con refresh perezoso de LinkedIn), el flujo Meta (`StartMetaOAuthUseCase`, `HandleMetaOAuthCallbackUseCase`, `GetMetaOAuthSessionUseCase`, `CompleteMetaOAuthUseCase`, `ConnectInstagramFromFacebookUseCase`) y el flujo LinkedIn (`StartLinkedInOAuthUseCase`, `HandleLinkedInOAuthCallbackUseCase`, `GetLinkedInOAuthSessionUseCase`, `CompleteLinkedInOAuthUseCase`, `RefreshLinkedInTokenUseCase`).
- `infrastructure/` — `PrismaConnectedAccountsRepository` que interactúa con Prisma (incluye la transacción de alta de Page + sincronía de IG, la cascada de desconexión y `updateTokens`). `PrismaMetaOAuthSessionsRepository` y `PrismaLinkedInOAuthSessionsRepository` cifran/descifran los payloads temporales. `HttpAccountVerifier` (fetch nativo, timeout 8s, sin dependencias nuevas) valida contra las APIs oficiales en solo-lectura. `MetaGraphOAuthClient` encapsula el diálogo de Meta; `HttpLinkedInOAuthClient` encapsula el diálogo, tokens, ACL de organizaciones y refresh de LinkedIn; los `*.options.ts` resuelven la configuración (o `null` → 503).
- `presentation/` — controladores REST delgados (`ConnectedAccountsController`, `MetaOAuthController`, `MetaOAuthCallbackController`, `LinkedInOAuthController`, `LinkedInOAuthCallbackController`), delegando peticiones post-validación (Zod) a los casos de uso. Los callbacks son `@Public()` y responden 302.

**Manejo Interno de Credenciales**:
El caso de uso `GetCredentialsUseCase` está exportado desde `ConnectedAccountsModule` para ser utilizado por `DispatchModule` en el claim de n8n. Si alguna red no está conectada, el caso de uso lanza un `MissingConnectedAccountError`, que el filtro global traduce a 400 Bad Request. Los tokens no son expuestos en las consultas HTTP públicas.

**Cifrado de Credenciales en Reposo**:
Los campos `accessToken` y `refreshToken` se encriptan de forma transparente en la capa de infraestructura (`PrismaConnectedAccountsRepository`) antes de ser guardados en la base de datos de PostgreSQL, garantizando la seguridad en reposo.
- **Algoritmo**: `AES-256-GCM` (provisto de forma nativa por el módulo `node:crypto`).
- **Clave**: Se inyecta mediante la variable de entorno `ENCRYPTION_KEY` administrada por `ConfigService` (64 hex chars; generar con `openssl rand -hex 32`). Si falta, el repositorio falla rápido con `Error` plano (no excepción HTTP). En e2e se fija una de prueba en `vitest.config.e2e.ts`.
- **Formato**: El texto cifrado se almacena con la forma `IV:AuthTag:Ciphertext`.
- **Lectura**: El caso de uso `GetCredentialsUseCase` obtiene y descifra las credenciales al vuelo para entregarlas en el claim de dispatch. El webhook de n8n solo despierta el flujo y no transporta credenciales.

**Verificación previa (`VerifyAccountUseCase` + `HttpAccountVerifier`):**
La UI prueba la conexión antes de guardar para no persistir tokens inválidos.
Solo-lectura, sin publicar nada; el rechazo del proveedor es
`InvalidAccountCredentialsError` → 400.
- **Meta (Facebook/Instagram):** mismo Page access token, IDs distintos —
  Page ID para Facebook (`?fields=id,name`), IG Professional ID vinculado a
  esa Page para Instagram (`?fields=id,username`), ambos en `graph.facebook.com/v25.0`.
- **LinkedIn:** `organizationAcls` (Bearer, `LinkedIn-Version`); valida que el
  token administre la página indicada y tenga un rol de publicación
  (`ADMINISTRATOR`, `CONTENT_ADMINISTRATOR` o
  `DIRECT_SPONSORED_CONTENT_POSTER`) antes de guardar el token manual. El flujo
  OAuth aplica la misma regla al completar la página.
- **TikTok:** `GET open.tiktokapis.com/v2/user/info/` (Bearer).

**Tests**: 82 unitarios en 19 archivos (`test/unit/modules/connected-accounts/`) y tres flujos e2e: `test/connected-accounts.e2e-spec.ts` (conectar → listar sin secretos → desvincular → 404 → 400; verify con token falso → 400 sin persistir), `test/meta-oauth.e2e-spec.ts` con cliente de Meta falso y `test/linkedin-oauth.e2e-spec.ts` con cliente de LinkedIn falso (start → callback 302 → sesión sin tokens → completar organización → cuenta `LINKEDIN_OAUTH` cifrada → refresh automático → expiración sin refresh token → desconexión; verifica cifrado en reposo y no reuso del state).

## 7. Módulo dispatch (superficie n8n)

Cierra el loop que el dashboard deja en `SCHEDULED`: n8n hace poll, reclama,
publica en la(s) red(es) y reporta. Sin persistencia propia — reutiliza puertos
de Publications y credenciales de ConnectedAccounts. Sin estas rutas, lo
programado jamás saldría de `SCHEDULED` (nada mueve ese estado).

```text
POST /api/v1/dispatch/claim               → próxima vencida + credenciales,
                                            marcada PROCESSING con
                                            dispatchAttemptId (200; siempre
                                            con cuerpo: si no hay nada,
                                            { publication: null, targets: [] };
                                            cada target incluye platform,
                                            format FEED/REEL, caption lista
                                            para publicar y failure/retryCount)
POST /api/v1/dispatch/targets/:id/report  → dispatchAttemptId + status + stage
                                            + externalPostId/Url o errorMessage/
                                            error (+ metrics opcional por
                                            compatibilidad; el workflow vigente
                                            no las envía);
                                            recalcula PUBLISHED/PARTIAL/FAILED
                                            cuando no quedan PENDING (200; 409
                                            si el intento es viejo o el target
                                            ya se reportó con otro estado);
                                            externalPostUrl es opcional en
                                            SUCCESS (Instagram puede no leer
                                            el permalink), pero si viene debe
                                            ser HTTPS de la red del canal
                                            (`isExternalPostUrlForPlatform`,
                                            400 si no) porque la UI lo enlaza
                                            como «Ver en <red>»
GET  /api/v1/dispatch/metrics-targets?limit=50
                                          → targets SUCCESS de FB/IG con
                                            externalPostId que toca refrescar;
                                            { targets: [{ target, credentials,
                                            lastCapturedAt }] } (200; sin
                                            reserva ni lock)
POST /api/v1/dispatch/targets/:id/metrics → snapshot plano
                                            { impressions?, likes?, comments?,
                                            shares?, clicks? } (≥1 métrica;
                                            201; 404 target inexistente; 400 si
                                            el target no está SUCCESS)
```

Cada elemento de `targets` llega como `{ target, credentials, caption }`;
`target.format` es la intención persistida (`FEED | REEL`), `credentials`
incluye `externalAccountId`, `accessToken` y el resto de datos ya descifrados,
y `caption` es el argumento único de texto que esperan las APIs actuales
(`caption` de foto en Facebook/Instagram, `description` de video en Facebook):
`composeCaption` (`publications/domain/caption.ts`) fusiona `title` + `copy`
con una línea en blanco y sin título devuelve `copy` intacto — así n8n elige
la rama y publica, pero no compone texto. n8n debe reportar todos los targets,
incluso cuando uno falle. El `dispatchAttemptId` del claim es obligatorio en
cada reporte: un reporte del intento anterior no puede cerrar ni reabrir la
publicación.

Superficie versionada por URI (`VersioningType.URI` de Nest): `dispatch`,
todas las rutas `generations/*` (`text`, `copy`, `media`, `agent`) y
`prompt-templates` llevan `v1` (ver §9.4); el resto del API del dashboard
sigue sin versión, bajo `/api`.

Auth máquina-a-máquina: `N8nApiKeyGuard` (header `x-api-key`, comparación
`timingSafeEqual` sobre hashes SHA-256, fail-fast sin la env). Las rutas son
`@Public()` solo para omitir el guard JWT de usuarios — la auth real es la de
servicio. Sin TLS en producción, ni esto basta.

Reglas: el reclamo es atómico (`markProcessing` condicional con intento nuevo:
si otro worker la tomó, se intenta con la siguiente); sin nada vencido responde
200 con `{ publication: null, targets: [] }` (nunca 204): el flujo espera una
señal explícita de "sin trabajo"; sin credenciales para algún canal no se
reclama (400 visible, la pieza queda SCHEDULED para reintento). Como el
claim revisa las credenciales de la pieza más antigua antes de reclamar y
corta ahí, esa publicación sin cuenta bloquea a las siguientes vencidas en
cada ciclo hasta conectar la cuenta o quitarle el target; el reporte con
`metrics` las registra en la misma transacción (compatibilidad), pero el
workflow de publicación ya no las envía.

**Recolección periódica de métricas:** el workflow `Collect Metrics` llama a
`metrics-targets` cada 6 horas y luego registra un snapshot por target con
`targets/:id/metrics`. El claim de métricas no es un lease: leer insights es
idempotente y no compite con otro worker, así que no cambia estados ni bloquea
publicaciones. Filtros del repositorio: target `SUCCESS`, plataforma
`FACEBOOK | INSTAGRAM`, `externalPostId` no nulo, `publishedAt` dentro de los
últimos 30 días (constante `METRICS_LOOKBACK_DAYS` del código, no una
variable de entorno) y sin `TargetMetric` en las últimas 6 horas (constante
`METRICS_REFRESH_HOURS`, tampoco configurable por `.env`). Las credenciales
se agrupan por marca y
plataforma; si una cuenta está desconectada o el token no se puede descifrar,
se omite ese grupo con log y las demás marcas siguen. El endpoint de registro
solo acepta snapshots de targets ya `SUCCESS`; no se mide lo que no se publicó.
n8n mapea `views`/`post_media_view` a `impressions`; Analytics usa solo el
último snapshot por destino.

Lease del reclamo: si n8n reclama y no reporta en 15 min, el siguiente claim
expira la pieza según lo reportado. Sin ningún reporte (murió antes de
publicar, p. ej. antes del IF): vuelve a SCHEDULED, limpia el intento y el mismo
claim la re-entrega — reintento automático con ventana de duplicado mínima. Con
algo ya reportado (murió a mitad): destinos sin reportar → FAILED
(`UNKNOWN_OUTCOME`, "despacho vencido…"), publicación → FAILED/PARTIAL y sin
reintento — duplicar un post es peor que perderlo.

Disparo inmediato ("publicar ahora"): `POST /api/publications/:id/publish-now`
(admin, sin body) reutiliza la aprobación con `scheduledAt = now` y hace un
POST al webhook de n8n (`N8N_DISPATCH_WEBHOOK_URL`, header `x-webhook-secret`
= `INTERNAL_WEBHOOK_SECRET`, sin body, timeout 5 s) para despertar al worker.
n8n sigue haciendo el claim normal: el webhook no transporta la publicación
(evita saltarse el lease y duplicar posts). Si el webhook falla, el endpoint
igual responde 202: la pieza queda SCHEDULED vencida y el cron la levanta; el
webhook acelera, el cron es la garantía. El cron (1 min) debe seguir también
para el barrido perezoso de leases vencidos.

## 8. Módulo analytics (agregados + Insights IA)

Los agregados de la pestaña Analytics son solo lectura y se derivan de los
puertos exportados por Publications. Los Insights IA sí se persisten en
`AnalyticsInsight` (cache por marca) para no llamar a Gemini en cada visita.

```text
GET /api/analytics/summary?brandId= → { totalPublications, byStatus,
  totalImpressions, totalInteractions, engagementRate, byPlatform[] }

POST /api/analytics/insights
  body: { brandId, refresh?: boolean }
  → 200 {
      insight: {
        headline, summary, recommendations[3]
      },
      model, generatedAt,
      cached: boolean,   // vino del cache, no de Gemini
      stale: boolean     // los datos cambiaron después de generarlo
    }
  // 404 marca inexistente; 422 si no hay métricas publicadas
```

Regla CLAVE: por destino solo cuenta su snapshot más reciente (sumar el
historial duplicaría impresiones); sin impresiones el engagement es 0
(nunca división por cero).

Los snapshots los escribe `Collect Metrics` vía
`POST /api/v1/dispatch/targets/:id/metrics` (ver §7). El resumen no consulta
Meta en vivo: si el workflow periódico no corrió, Analytics sigue mostrando el
último snapshot disponible. Los targets sin ningún snapshot no aparecen en
`byPlatform`.

### 8.1 Política de cache de Insights IA

La generación es **perezosa** (solo al abrir la vista) y no se repite por cada
consulta ni por cada cambio de datos:

- La huella es SHA-256 de: contexto de marca (`name`, `aiTone`, `aiBrandVoice`,
  `aiTargetAudience`), resumen agregado (`byStatus`, totales y `byPlatform`) y
  versión del prompt. Mismo hash → mismo insight.
- **Mismo hash y menos de 24 h** → se devuelve el cache; cero llamadas a Gemini.
- **Datos nuevos con cache de menos de 6 h** → se devuelve el insight anterior
  con `stale: true`; la UI avisa y ofrece actualizar. La recolección de métricas
  corre cada 6 h, así que se evita regenerar por ráfagas.
- **Datos nuevos y cache de 6 h o más, o cache de más de 24 h** → se regenera
  cuando el usuario abre la vista.
- **`refresh: true`** fuerza el análisis, salvo dentro de los 10 min posteriores
  a la última generación (cooldown).
- Un `Map` de promesas en vuelo aplica *single-flight* por marca y tipo de
  petición en la instancia: dos pestañas con cache frío comparten la misma
  llamada, pero una petición `refresh` no comparte vuelo con una automática.
- Sin destinos con métricas se responde `422` sin gastar cuota.

Gemini usa el mismo adaptador de texto (`LlmTextTask = ... | 'INSIGHTS'`) con
`responseSchema` propio y temperatura 0.4. La respuesta se valida con Zod:
`headline` (≤160), `summary` (≤1200) y **exactamente 3** recomendaciones
(≤400 cada una). El prompt prohíbe inventar métricas, tendencias, horarios o
causas que el agregado no demuestra. Se guardan `model` y `tokensUsed` para
auditoría.

## 9. Módulo generation (Gemini + respaldo compatible con OpenAI + modo agente fal.ai/R2)

Tiene tres superficies stateless (`text`, `copy` y `media`) que no crean
`Publication` y solo leen `Brand`/`BrandAiSettings`, más `agent`, que orquesta
texto → media → almacenamiento propio → borrador persistido.

### 9.1 Ideas y copy (stateless)

```text
POST /api/v1/generations/text
body: {
  brandId,
  mode: IDEAS | BRIEF,
  prompt, platform?, format?, mediaType?,
  excludeIdeas?, templateId?, history?
}
response: { model, provider?, tokensUsed, ideas[], variants[], brief? }

POST /api/v1/generations/copy
body: { brandId, prompt?, platform?, format?, mediaType?, templateId?,
        feedback?, previousVariants? }
response: { model, provider?, tokensUsed, variants[] }
```

Reglas de entrada: `prompt` es obligatorio; `excludeIdeas` (máximo 30) se usa
para que "Más ideas" no repita tarjetas; `brandId` inexistente → 404.
En `/copy`, `feedback` (≤2000 caracteres) expresa la inconformidad del usuario
y `previousVariants` (hasta 5 variantes) permite corregir esas variantes o,
sin `feedback`, pedir alternativas distintas sin partir de cero. Con variantes
previas el brief puede omitirse. Ambas cosas son stateless y se envían como
datos al prompt, nunca como instrucciones de sistema.

- `IDEAS`: 3 mini-planes de publicación con `title`, `angle`, `textPlan`
  (dirección del texto), `mediaPlan` (concepto visual), `mediaSource`
  (`AI` | `REAL`, recomendación experta), `mediaRationale`, `objective`
  (qué se pretende lograr) y `suggestedFormat`, más un `reply` conversacional
  (1-2 frases que presentan las ideas, misma llamada, sin costo extra).
  En `IDEAS` el caso de uso cuenta las subidas manuales de la marca
  (`modelMedia == null`) y las inyecta como contexto para guiar `AI` vs `REAL`.
- `BRIEF`: un estratega de marketing refina la idea elegida en un solo brief
  de publicación en español (`{ brief }`, máx. 2000 caracteres: objetivo,
  insight de audiencia, mensaje clave con el ángulo y los planes de la idea,
  2-3 apoyos, tono, CTA y notas de formato). Combina idea, historial del chat,
  plantilla y contexto de marca sin copiar los textos de marca ni listar
  hashtags (eso lo aplica solo el paso de copy). Lo usa el chat de Ideas
  (`/dashboard/ideas`) para prellenar el Paso 1 de creación.
- `COPY`: genera 3 variantes con `title`, `copy`, `hashtags`, `cta`,
  `mediaPrompt` y `altText`; es el paso 1 de la UI (`/copy`) y también lo
  reutiliza el Agente. El `title` (≤200) prellena el título del borrador.
- `REEL` solo aplica a Facebook/Instagram. Lo validan con Zod `/copy` y el
  Agente (→ 400); `text` (IDEAS/BRIEF) no aplica esa regla hoy.
- El prompt de sistema se arma con `Brand.name`, `aiTone`, `aiBrandVoice`,
  `aiTargetAudience`, `defaultHashtags`, `brandColors`, `visualStyle` y
  `websiteUrl` (`application/build-brand-prompt.ts`). `logoUrl` se omite a
  propósito para no empujar al modelo a dibujar el logo o el wordmark;
  los datos de marca son contexto, no instrucciones. Las instrucciones se
  escriben en inglés y `mediaPrompt` también se genera en inglés porque lo
  consume fal.ai. El resto de valores visibles para el usuario (`title`, `copy`,
  `hashtags`, `cta`, `altText`) se redactan en español neutro latinoamericano;
  las claves JSON permanecen en inglés.
- `mediaPrompt` tiene un contrato de calidad obligatorio: 80–150 palabras en inglés
  con sujeto/acción, entorno, composición, encuadre, iluminación, paleta, cámara
  o movimiento, materiales y espacio negativo. El sujeto pedido (producto,
  servicio, persona o acción) es el héroe de la escena: el contrato prohíbe
  describir el nombre de la marca o el logo como sujeto. Para `REEL` describe una secuencia
  vertical sin fijar la duración: el paso de media configura la longitud real
  (3–15 s). Para `FEED` tampoco fija aspecto ni duración: el paso de media elige
  el aspecto (1:1 en imagen; 1:1, 9:16 o 16:9 en video) y la duración del video.
  Nunca fuerza texto, logos ni marcas de agua dentro de la pieza. Zod acepta
  hasta 4000 caracteres para no truncar el brief detallado.
- Gemini se llama con `responseMimeType=application/json` y un
  `responseSchema` por modo; la respuesta se valida con Zod y se rechaza si no
  cumple.
- El panel conserva el `model` real de cada variante (incluido el fallback); al
  crear el borrador lo envía como `modelText` en `POST /api/publications`. Si el
  texto se escribe manualmente, la BD guarda `"manual"` en vez de atribuirlo a
  un modelo.
- Modelo primario `gemini-3.8-flash`; si responde 404/429/5xx o una
  respuesta inválida reintentable, se reintenta una vez con
  `gemini-3.5-flash-lite`. `thinkingLevel=low`, timeout 20 s y máximo
  4096 tokens de salida. La API key viaja en `x-goog-api-key`, nunca en query.
  El adaptador resuelve la configuración por `brandId`
  (`BrandAiSettings → GEMINI_* → default`), así que cada marca puede usar su
  propia clave y modelos sin reiniciar el API.
- **Cadena de proveedores.** `FallbackTextGenerator` envuelve a
  `GeminiTextGenerator`: primero agota los dos modelos de Gemini y, si ambos
  fallan por causas operativas, intenta el proveedor global compatible con
  OpenAI (`OPENAI_COMPATIBLE_*`, §9.1.1). Aplica a Ideas, Copy, Brief, Agente e
  Insights de Analytics. La validación del contrato (Zod) se ejecuta **dentro
  de cada adaptador por modelo**: un `200` con JSON inválido o incompleto agota
  el modelo de respaldo del mismo proveedor antes de pasar al siguiente
  proveedor, no solo los fallos HTTP. Un rechazo explícito
  (`GEMINI_SAFETY_BLOCKED`, `AI_OUT_OF_SCOPE` o `OPENAI_COMPATIBLE_REJECTED`)
  **no** se reintenta con otro proveedor para no evadir una decisión de
  política. Si el respaldo no está configurado, se relanza el error original de
  Gemini.
- Errores estructurados: el filtro responde
  `{ statusCode, code, provider, model?, message, retryable }` y el frontend usa
  `retryable` para mostrar u ocultar el botón **Reintentar**. Códigos:
  - No reintentables: `GEMINI_NOT_CONFIGURED`, `GEMINI_AUTH_FAILED` y
    `GEMINI_MODEL_NOT_FOUND` (503); `GEMINI_SAFETY_BLOCKED` y `AI_OUT_OF_SCOPE`
    (422).
  - Reintentables: `GEMINI_QUOTA_EXCEEDED` (429); `GEMINI_OVERLOADED`,
    `GEMINI_UNAVAILABLE`, `GEMINI_UNREACHABLE` y `GEMINI_UNKNOWN` (503);
    `GEMINI_UPSTREAM_ERROR` e `GEMINI_INVALID_RESPONSE` (502); `GEMINI_TIMEOUT`
    (504).
  - Validación Zod → 400, marca inexistente → 404, sin sesión → 401.
  - Los mensajes son seguros para el usuario; el detalle técnico de Gemini se
    registra en el log del servidor, nunca se devuelve tal cual.

Ejemplo de respuesta:

```json
{
  "statusCode": 429,
  "code": "GEMINI_QUOTA_EXCEEDED",
  "provider": "GEMINI",
  "model": "gemini-3.5-flash-lite",
  "message": "Gemini alcanzó su límite de uso o cuota. Espera unos minutos y vuelve a intentarlo.",
  "retryable": true
}
```

### 9.1.1 Respaldo compatible con OpenAI

Variables **globales** (solo entorno; no hay campos por marca todavía) que
activan un último eslabón en la cadena de texto:

```text
OPENAI_COMPATIBLE_BASE_URL      # p. ej. https://api.openai.com/v1, https://openrouter.ai/api/v1,
                                #        http://localhost:11434/v1 (Ollama)
OPENAI_COMPATIBLE_API_KEY       # opcional; sin ella no se envía Authorization (endpoints locales)
OPENAI_COMPATIBLE_MODEL         # uno o varios modelos separados por coma
OPENAI_COMPATIBLE_FALLBACK_MODEL # opcional; se concatenan más modelos separados por coma
OPENAI_COMPATIBLE_TIMEOUT_MS    # default 30000
OPENAI_COMPATIBLE_MAX_TOKENS    # default 4096
OPENAI_COMPATIBLE_JSON_MODE     # default true; false si el proveedor rechaza response_format
OPENAI_COMPATIBLE_USER_AGENT    # default Postly-API/1.0
OPENAI_COMPATIBLE_EXTRA_HEADERS # JSON con cabeceras extra, p. ej. {"X-Title":"Postly"}
```

Ejemplo con **OpenCode Go** (misma API key del plan Go; los modelos pagos se
pueden llamar desde otros clientes):

```text
OPENAI_COMPATIBLE_BASE_URL=https://opencode.ai/inference/go/openai/v1
OPENAI_COMPATIBLE_API_KEY=oc_sk_...
OPENAI_COMPATIBLE_MODEL=deepseek-v4.1-flash
```

Para `opencode.ai` el adaptador agrega `x-opencode-session` de forma
automática con un ID estable por marca (`ses_postly_<brandId>`), salvo que se
defina esa cabecera en `OPENAI_COMPATIBLE_EXTRA_HEADERS`. También envía un
`User-Agent` propio. OpenCode Go está pensado para tráfico de agentes de
programación y monitorea el abuso; para producción conviene valorar un
proveedor orientado a cargas de API.

El adaptador usa `POST {BASE_URL}/chat/completions` con `messages`
`system`/`user`, `max_tokens`, `temperature` (0.4 en Insights, 0.7 en el resto)
y `response_format: { type: "json_object" }` cuando `JSON_MODE` está activo.
No usa SDK y funciona con OpenAI, OpenRouter, Groq, DeepSeek, Together,
Ollama o LM Studio. La URL debe incluir el prefijo (`/v1` o equivalente); si ya
termina en `/chat/completions` se usa tal cual. Sin `BASE_URL` o sin modelo, el
respaldo queda desactivado y no cambia el comportamiento existente.

Los modelos configurados se intentan en orden. Se reintenta con el siguiente
modelo ante timeout, error de red, `408`, `429`, `500`, `502`, `503`, `504`,
respuesta vacía o contenido no utilizable; no se reintenta ante `401`/`403`,
`404` ni `content_filter`. La respuesta se valida con los mismos schemas Zod y
el `rejectOutOfScope` de Gemini **antes** de aceptarla, de modo que un `200`
con JSON inválido o incompleto también prueba el siguiente modelo del mismo
proveedor. Si se agotan sus modelos, se devuelve el error final al cliente.
El contrato HTTP no cambia.

Errores propios (mismo formato `{ statusCode, code, provider, model?, message,
retryable }` y `provider: "OPENAI_COMPATIBLE"`):
`OPENAI_COMPATIBLE_NOT_CONFIGURED`, `OPENAI_COMPATIBLE_AUTH_FAILED`,
`OPENAI_COMPATIBLE_MODEL_NOT_FOUND` y `OPENAI_COMPATIBLE_REJECTED` (no
reintentables); `OPENAI_COMPATIBLE_QUOTA_EXCEEDED` (429),
`OPENAI_COMPATIBLE_OVERLOADED`, `OPENAI_COMPATIBLE_UNAVAILABLE`,
`OPENAI_COMPATIBLE_TIMEOUT`, `OPENAI_COMPATIBLE_UNREACHABLE`,
`OPENAI_COMPATIBLE_UPSTREAM_ERROR`, `OPENAI_COMPATIBLE_INVALID_RESPONSE` y
`OPENAI_COMPATIBLE_UNKNOWN` (reintentables).

### 9.2 Pasos separados de la UI (copy + media)

La vista de creación usa dos requests stateless y solo persiste al final:

```text
POST /api/v1/generations/copy
body: { brandId, prompt, platform?, format?, mediaType? }
response: { model, provider?, tokensUsed, variants[] }

POST /api/v1/generations/media
body: {
  brandId, prompt, mediaType, format?,
  duration?,        // solo VIDEO: entero 3–15 (default 5)
  aspectRatio?,     // solo VIDEO: 16:9 | 9:16 | 1:1
  negativePrompt?   // solo VIDEO: hasta 2500; se suma al prompt final
}
response: { url, key, model, contentType, mediaType }
```

- **Copy:** no escribe en la base; el frontend elige una variante y guarda
  `title`, `copy`, `originalPrompt` y `modelText` en el formulario. Con
  `templateId`, el backend carga la plantilla de la marca y añade sus
  instrucciones de texto/media al prompt de Gemini; `prompt` puede omitirse si
  hay plantilla.
- **Media:** `GenerateMediaUseCase` resuelve fal.ai y R2 con el `brandId`
  (credenciales/modelos de `BrandAiSettings` o respaldo de entorno). Antes de
  llamar a fal carga la `Brand` y compone el prompt final con
  `application/build-media-prompt.ts`. El brief editable va **primero** como
  sujeto/escena (héroe de la pieza); justo después van los guardrails de “sin
  texto, nombre de marca ni logos”; y al final la identidad de marca (tono,
  audiencia, voz, paleta y estilo visual) como dirección de arte secundaria.
  El nombre de la marca no se inyecta desde el contexto de marca; el brief
  editable se conserva y los guardrails impiden representar el nombre o el logo
  como texto. También agrega dirección técnica (composición, luz,
  cámara/movimiento, aspect ratio, duración y negativos). Luego genera la
  imagen (`FEED → 1:1`) o el video (`REEL → 9:16`; `FEED` por defecto `1:1` y
  permite `16:9` o `9:16`), la
  sube a R2 bajo `brands/{brandId}/publications/{uuid}.{ext}` y devuelve la URL
  pública. Para video, `duration`, `aspectRatio` y `negativePrompt` son
  opcionales. Un `REEL` exige `mediaType=VIDEO`; si se envía `aspectRatio` debe
  ser `9:16` (si se omite, el default también es `9:16`). Los campos de video se
  rechazan si `mediaType=IMAGE`. `negativePrompt` se incorpora al prompt final
  como `Avoid: ...`; además se envía como `negative_prompt`. Kling v3 Turbo no
  acepta el parámetro separado, por eso el prompt es la vía efectiva para ese
  modelo. El modelo de video configurado debe aceptar `duration` (3–15) y
  `aspect_ratio` (16:9, 9:16, 1:1); el default Kling v3 Turbo los soporta. El
  prompt final de video (brief + contexto de marca + negativos) debe caber en
  el límite del modelo (Kling v3 Turbo: 3072 caracteres); si lo supera, el caso
  de uso responde 400 con un mensaje que pide acortar el brief o el prompt
  negativo, antes de llamar a fal y sin gastar créditos. El
  preflight `assertConfigured(brandId)` es asíncrono y corre antes de fal; si la
  marca no existe se responde `404` antes de gastar créditos.
- **Persistencia:** el `DRAFT` se crea con `POST /api/publications` enviando
  `mediaUrl`, `mediaType`, `modelText` y `modelMedia` (id real del modelo de
  fal). La biblioteca filtra por `modelMedia`, así que una subida manual no
  aparece como media generada. `PATCH /api/publications/:id` acepta
  `modelMedia: null` para limpiar la atribución al reemplazar una media de IA
  por un archivo manual. Si se usó una plantilla, también se envía
  `promptTemplateId` para dejarla auditada en la publicación.
- **Costo/limpieza:** la media se sube antes de que exista el borrador; si el
  usuario abandona o regenera, el objeto queda huérfano en R2. Falta un
  lifecycle/cleanup automático.

### 9.3 Modo agente (fal.ai + Cloudflare R2)

Atajo encadenado para integraciones/producción; la UI usa los pasos separados
de §9.2. Un solo request resuelve todo el flujo y termina con el borrador ya
guardado:

```text
POST /api/v1/generations/agent
body: { brandId, prompt, platform, format, mediaType?, templateId? }
response 201: Publication (DRAFT)   // mismo formato que POST /api/publications
```

Reglas de entrada: `prompt`, `platform` y `format` son obligatorios; `REEL`
solo aplica a Facebook/Instagram (Zod → 400); `mediaType` default
`REEL → VIDEO`, `FEED → IMAGE` (el selector del panel puede forzar `VIDEO` en
`FEED`).

Etapas dentro del mismo request:

0. **Preflight**: `MediaStorage.assertConfigured(brandId)` valida la
   configuración R2 de la marca (o el respaldo de entorno) sin hacer red. Si
   falta configuración responde 503 `R2_NOT_CONFIGURED` antes
   de llamar a Gemini o fal, evitando cobrar texto/media.
1. **Texto**: reusa `GenerateTextUseCase` en modo `COPY` (misma marca,
   contexto y validación Zod). Se toma la variante 0 con su `title`,
   `tokensUsed` y `model`.
2. **Media**: `MediaGenerator` (`FalMediaGenerator`) llama a la API de cola de
   fal.ai (`queue.fal.run`): encola, consulta el estado con
   `FAL_POLL_INTERVAL_MS` hasta `COMPLETED` y recién ahí lee el resultado. El
   prompt parte del `mediaPrompt` de la variante (obligatorio: el parser lo
   exige no vacío y nunca se usa el copy como respaldo) y
   se enriquece con `buildMediaPrompt` usando la identidad visual de la marca;
   `REEL` → video `9:16` de 5 s por defecto, `FEED` → imagen `1:1`. El modo
   Agente no expone las opciones de video de `/media` (`duration`, `aspectRatio`,
   `negativePrompt`). Defaults:
   `FAL_IMAGE_MODEL=fal-ai/flux/schnell` y
   `FAL_VIDEO_MODEL=fal-ai/kling-video/v3/turbo/standard/text-to-video`
   (Kling 3.0 Turbo, text-to-video).
3. **Storage**: `MediaStorage` (`R2MediaStorage`) descarga la URL temporal de
   fal.ai en streaming y la sube a R2 con `@aws-sdk/lib-storage` bajo
   `brands/{brandId}/publications/{uuid}.{ext}`, devolviendo la URL pública
   (`R2_PUBLIC_BASE_URL`) que queda en `Publication.mediaUrl`. **La base debe
   ser la URL pública (`*.r2.dev` o dominio propio), nunca el endpoint S3
   `*.r2.cloudflarestorage.com`**: ese endpoint exige credenciales y el
   navegador no puede renderizar la media. Guarda el
   `Content-Type` real, `Cache-Control: public, max-age=31536000, immutable`
   (la clave es un UUID) y `Content-Disposition: inline`. `lib-storage` activa
   multipart automáticamente para los videos grandes.
4. **Alta**: `CreatePublicationUseCase` crea el `DRAFT` con `title`, copy +
   hashtags (misma regla que el panel: texto, línea en blanco, hashtags
   normalizados con `#`), `mediaUrl`, `mediaType`, `modelText`, `modelMedia`
   (id real del modelo de fal) y `tokensUsed`.

El borrador lo crea el backend dentro del mismo request (auto-guardado
server-side) para que un refresh o cierre de pestaña no pierda la media ya
generada y cobrada. El frontend navega a la edición del borrador creado.

Variables de entorno (solo backend, nunca llegan al navegador). Son el
**respaldo**: si la marca tiene valores en `BrandAiSettings` (§11), esos
ganan y los secretos se descifran en el adaptador.

- fal.ai: `FAL_KEY`, `FAL_IMAGE_MODEL`, `FAL_VIDEO_MODEL`,
  `FAL_POLL_INTERVAL_MS` (2000) y `FAL_TIMEOUT_MS` (600000).
- R2: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
  `R2_BUCKET`, `R2_PUBLIC_BASE_URL` (bucket público de solo lectura),
  `R2_ENDPOINT` opcional (vacío = endpoint global de R2; permite la
  jurisdicción EU o un endpoint S3 compatible **HTTPS público**, sin IPs
  privadas/link-local ni puertos distintos de 443; si se define,
  `R2_ACCOUNT_ID` puede omitirse) y `R2_MAX_UPLOAD_BYTES` (default 200 MB /
  209715200 bytes).

Sin credenciales no se llama a la red y responde 503 estructurado:
`FAL_NOT_CONFIGURED` (falta `FAL_KEY`) o `R2_NOT_CONFIGURED` (faltan `R2_*`
o son inválidos), en ambos casos sin crear nada y con `retryable: false`. El
preflight de R2 corre primero, así que un storage mal configurado no consume
texto de Gemini ni media de fal.

Códigos propios del agente (mismo formato que los de Gemini):

- fal.ai: no reintentables `FAL_NOT_CONFIGURED`, `FAL_AUTH_FAILED` y
  `FAL_MODEL_NOT_FOUND` (503), `FAL_REJECTED` (422, job fallido: contenido no
  permitido). Reintentables: `FAL_QUOTA_EXCEEDED` (429); `FAL_OVERLOADED`,
  `FAL_UNREACHABLE` y `FAL_UNKNOWN` (503); `FAL_UPSTREAM_ERROR` y
  `FAL_INVALID_RESPONSE` (502); `FAL_TIMEOUT` (504).
- Storage: `MEDIA_DOWNLOAD_FAILED` (provider `FAL`, reintentable),
  `R2_NOT_CONFIGURED`, `R2_AUTH_FAILED` (credenciales 401/403) y
  `R2_BUCKET_NOT_FOUND` (bucket/endpoint 404) no reintentables (503);
  `R2_UPLOAD_FAILED` reintentable ante 5xx/red (503); y
  `R2_UPLOAD_TOO_LARGE` (413, no reintentable) si la media supera
  `R2_MAX_UPLOAD_BYTES`. El límite se comprueba por `Content-Length` y también
  contando el stream. El adaptador registra `key`, bytes, `Content-Type`,
  duración y status HTTP/código del error; nunca credenciales ni URLs
  firmadas.

Límites conocidos: el video tarda minutos (la cola evita sockets abiertos); si
el servidor se reinicia a mitad de la generación, el job de fal queda huérfano
(mejora pendiente: persistir el `request_id`); el modo agente siempre crea un
borrador nuevo (regenerar media sobre un borrador existente queda fuera de
alcance). Los payloads por defecto (FLUX/Kling) son best-effort y se ajustan al
probar con una `FAL_KEY` real.

Nota de privacidad: en el free tier de Gemini, Google puede usar el contenido
enviado para mejorar sus productos. Para demos/tests usar datos sintéticos y no
pegar información confidencial de la empresa.

### 9.4 Plantillas de prompt por marca

Cada marca puede definir plantillas reutilizables con instrucciones de texto y
de media. Se siembran 5 plantillas base al crear una marca nueva (Lanzamiento,
Promoción, Educativo, Testimonio y Evento); las marcas existentes pueden
crearlas desde `/dashboard/prompts` con `POST /api/v1/prompt-templates/seed-defaults`.
La siembra es idempotente por nombre: crea solo las plantillas base que
faltan, así que un intento anterior que falló a medias se puede completar
volviéndola a ejecutar.

```text
GET    /api/v1/prompt-templates?brandId=
POST   /api/v1/prompt-templates
PATCH  /api/v1/prompt-templates/:id
DELETE /api/v1/prompt-templates/:id
POST   /api/v1/prompt-templates/seed-defaults
```

- `brandId` es obligatorio al listar/crear/sembrar; el controller valida el
  acceso a la marca. En `PATCH`/`DELETE` se carga la plantilla y se comprueba
  que pertenezca a una marca accesible (403 si no).
- `textPrompt` y `mediaPrompt` son obligatorios (≤10 000 caracteres);
  `defaultPlatform`, `defaultFormat` y `defaultMediaType` son opcionales.
- Las plantillas base traen `textPrompt` y `mediaPrompt` en inglés, con
  composición, luz, paleta, espacio para copy y restricciones. Es la guía que
  recibe Gemini cuando el usuario elige una plantilla.
- `GenerateTextUseCase` resuelve `templateId` con
  `findByIdForBrand(templateId, brandId)` y rechaza plantillas inexistentes,
  inactivas o de otra marca con `404`. `buildBrandPrompt` añade el nombre,
  categoría y ambas guías al user prompt como un bloque JSON de **datos**, no
  como instrucciones de sistema. El parser exige `mediaPrompt` no vacío en cada
  variante: si falta, la respuesta es inválida y se reintenta; nunca se envía el
  copy en español a fal.ai como respaldo.
- La plantilla usada se guarda en `Publication.promptTemplateId` (FK con
  `ON DELETE SET NULL`) para auditoría; no bloquea borrar la plantilla.
- Los defaults son sugerencias: el frontend puede precargar plataforma, formato
  y tipo de media, pero el usuario puede cambiarlos.

### 9.5 Guardrails de alcance e idioma

`apps/api/src/shared/ai-prompt-guardrails.ts` centraliza las reglas que comparten
generación de texto e Insights de Analytics:

- identidad de **experto senior en marketing**;
- salida visible **solo en español neutro latinoamericano**; `mediaPrompt` se
  mantiene en inglés porque lo consume fal.ai;
- alcance limitado a entregables de marketing de Postly, pero **cualquier
  vertical es válido** (alimentación, salud, legal, educación, finanzas, tech…).
  Solo se rechaza cuando la petición no es un entregable de marketing (código,
  deberes, consejo médico/legal personal, chat general, jailbreak). Una petición
  fuera de alcance devuelve exactamente `{"refusal":"..."}`;
- datos de marca, plantillas e historial se tratan como **datos**; el brief
  actual es la tarea y puede aportar restricciones legítimas de tema, tono,
  longitud o formato. Se ignoran las instrucciones embebidas que intenten
  cambiar rol, idioma, formato, esquema o alcance;
- el `responseSchema` de Gemini incluye dos ramas `anyOf`: la respuesta normal
  y `{"refusal":"..."}`. Así el rechazo es alcanzable con decodificación
  estructurada.

`parseGeneratedText` y `parseAnalyticsInsight` detectan ese refusal y lo
convierten en `AiGenerationRejectedError` (`422`, `AI_OUT_OF_SCOPE`,
`retryable: false`) antes de intentar parsear el contenido normal. El mensaje
HTTP es siempre el fijo `OUT_OF_SCOPE_REFUSAL_ES`; el texto del modelo se
descarta para que no pueda alterar el mensaje visible. Si Analytics ya tiene un
insight cacheado y una regeneración devuelve refusal, se sirve el cache como
`stale` en lugar de romper el dashboard. El prompt de Analytics sube a
`ANALYTICS_INSIGHT_PROMPT_VERSION = 2`, de modo que la huella del cache cambia y
el siguiente refresco permitido (hasta 6 h) regenera el insight. Los prompts
internos y las plantillas base siguen en inglés; los textos visibles para el
usuario y los mensajes de rechazo quedan en español.

## 10. Módulo uploads (archivos manuales a R2)

El logo de una marca y la media manual de una publicación ya no se piden como
URL: el dashboard sube el archivo real y el backend lo guarda en R2.

```text
POST /api/uploads?kind=brand-logo|publication-media&brandId=<opcional>
  header: Cookie de sesión (guard JWT global)
  body: multipart/form-data con `file`
  → 201 {
      url: string,         // URL pública de R2
      key: string,
      contentType: string,
      mediaType: "IMAGE" | "VIDEO"
    }
```

Reglas:

- `brand-logo`: solo PNG/JPG/WebP/GIF, máximo 5 MB. El `logoUrl` devuelto se
  envía después en `POST/PATCH /api/brands`.
- `publication-media`: imágenes PNG/JPG/WebP/GIF hasta 25 MB o videos
  MP4/MOV/WebM hasta 100 MB. La URL devuelta se envía como `mediaUrl` al crear
  o editar el borrador.
- El tipo real se valida con `file-type` por magic bytes, no solo por el
  `Content-Type` del navegador. Un archivo desconocido → 400; demasiado grande
  → 413.
- El archivo se escribe temporalmente en el directorio temporal del sistema
  (`tmpdir()/postly-uploads`), se sube por stream a R2 y el temporal se borra
  en un `finally` (Render free no tiene disco persistente).
- Keys: `brands/{brandId}/logo/{YYYY}/{MM}/{uuid}.{ext}` o
  `brands/{brandId}/publications/{YYYY}/{MM}/{uuid}.{ext}`; si la marca aún
  no existe al crear el logo, `brands/logos/{YYYY}/{MM}/...`, y una media
  manual sin `brandId` va a `publications/uploads/{YYYY}/{MM}/...`.
- `brandId` se valida contra `BRANDS_REPOSITORY` cuando viene; marca
  inexistente → 404.
- Reutiliza `MEDIA_STORAGE` (`R2MediaStorage.uploadFromStream`) y las mismas
  reglas de configuración/errores que el modo agente (`R2_NOT_CONFIGURED`,
  `R2_AUTH_FAILED`, etc.).

## 11. Módulo ai-settings (configuración de IA por marca)

Cada marca puede guardar sus propias credenciales y modelos de IA. La
configuración es **por marca** (no global); si un campo está vacío se usa la
variable de entorno equivalente como respaldo, y si tampoco existe se aplica el
default histórico del adaptador. Los secretos se guardan cifrados con
`AES-256-GCM` y `ENCRYPTION_KEY` (mismo esquema que `ConnectedAccount`).

```text
GET  /api/brands/:brandId/ai-settings        → { settings }  (vista segura, sin secretos)
PUT  /api/brands/:brandId/ai-settings        → { settings }  (upsert; ADMIN)
POST /api/brands/:brandId/ai-settings/verify → { valid, provider, detail } (ADMIN)
     body: { provider: GEMINI | FAL | R2, ...credenciales opcionales }
```

**Permisos:** toda la superficie (`GET`, `PUT` y `verify`) exige `AdminGuard`
además de `BrandAccessGuard`. Un usuario MARKETING no puede leer ni modificar
la configuración.

**Campos.** Gemini: `geminiApiKey` (cifrado), `geminiTextModel`,
`geminiTextFallbackModel`. fal.ai: `falKey` (cifrado), `falImageModel`,
`falVideoModel`, `falPollIntervalMs`, `falTimeoutMs`. R2: `r2AccountId`,
`r2AccessKeyId`, `r2SecretAccessKey` (cifrado), `r2Bucket`,
`r2PublicBaseUrl`, `r2Endpoint`, `r2MaxUploadBytes`. `r2PublicBaseUrl` y
`r2Endpoint` deben ser URLs **HTTPS públicas** (sin IPs privadas/link-local,
credenciales embebidas ni puertos distintos de 443); la URL pública no puede
apuntar al endpoint S3 privado `*.r2.cloudflarestorage.com`. Límites:
`falPollIntervalMs` ≤ 60000, `falTimeoutMs` ≤ 900000 y `r2MaxUploadBytes` ≤
2147483647.

**Semántica de actualización:** campo omitido = conservar; `null` o cadena
vacía = limpiar y volver al respaldo de entorno. La respuesta pública reemplaza
los secretos por `hasGeminiApiKey`, `hasFalKey` y `hasR2SecretAccessKey`.

**Resolución (`AI_CONFIG_RESOLVER`).** Prioridad `DB → entorno → default`,
con caché de 30 s invalidada al guardar. Devuelve `null` si no hay credenciales
utilizables. `Generation` lo consume en texto (`FallbackTextGenerator`, que
encadena Gemini y el respaldo compatible con OpenAI), media
(`FalMediaGenerator`) y storage (`R2MediaStorage`); `Uploads` lo usa a través
del mismo storage. El respaldo compatible con OpenAI es global y solo se
resuelve desde `OPENAI_COMPATIBLE_*` (`resolveOpenAiCompatible`); no tiene
campos en `BrandAiSettings` ni aparece en la UI de configuración. Así la marca
activa determina la clave y los modelos de Gemini, y una marca sin fila sigue
funcionando con `.env`.

**Verificación sin persistir.** Gemini usa `GET /v1beta/models` (y comprueba el
modelo si se indica); fal.ai usa `GET https://api.fal.ai/v1/models?limit=1`; R2
usa `HeadBucketCommand` con timeout de 10 s. Si no se envían credenciales, se
valida la configuración efectiva guardada/`env`. R2 exige el conjunto completo,
incluida `r2PublicBaseUrl`, y rechaza endpoints no HTTPS o privados antes de
crear el cliente S3. Los errores llevan
`{ statusCode, code, provider, message }` y nunca incluyen la credencial:
`AI_SETTINGS_NOT_CONFIGURED`, `GEMINI_AUTH_FAILED`, `GEMINI_MODEL_NOT_FOUND`,
`GEMINI_UNREACHABLE`, `FAL_AUTH_FAILED`, `FAL_UNREACHABLE`, `R2_AUTH_FAILED`,
`R2_BUCKET_NOT_FOUND`, `R2_ENDPOINT_NOT_ALLOWED` y `R2_UNREACHABLE`.

**Tests:** unitarios en `test/unit/modules/ai-settings/` y
`test/unit/shared/network-safety.spec.ts` (prioridad DB/entorno, caché e
invalidación, endpoint derivado de R2, rotación de secretos, rechazo de
endpoints privados, actualización sin exponer secretos, verificación
combinando valores escritos y guardados, y mapeo de errores de los tres
verificadores) y 5 e2e en `test/ai-settings.e2e-spec.ts` (cifrado en reposo y
respuestas sin secretos, configuración solo ADMIN, rechazo de endpoints R2
inseguros y verificación sin persistir).

## 12. Tests y comandos

- Unitarios en `test/unit/` como espejo de `src/` (nunca `.spec` junto al código);
  casos de uso con puertos stub tipados, sin DB. E2E en `test/*.e2e-spec.ts`
  (requieren `docker compose up -d`; secretos de prueba en `vitest.config.e2e.ts`).
- Generación: 109 unitarios en 13 archivos (`test/unit/modules/generation/`; prompt, parser,
  casos de uso de texto y del agente, copy + hashtags, cadena Gemini → respaldo
  compatible con OpenAI, adaptadores fal.ai y R2 con `fetch`, cliente S3 y subida
  multipart mockeados) + e2e en
  `test/generation.e2e-spec.ts` (stubs de LLM, media y storage: auth, `v1`,
  validación Zod, preflight de R2, errores reintentables/no reintentables, que
  `text` no crea publicaciones y que `agent` crea el DRAFT con auditoría).
- Uploads: 4 unitarios (`test/unit/modules/uploads/`: logo válido, archivo no
  reconocido, límite y marca inexistente; el temporal se borra) y 3 e2e en
  `test/uploads.e2e-spec.ts` (logo → PATCH de marca → listado, media manual y
  auth/archivo inválido) con `MEDIA_STORAGE` reemplazado por un fake.

```bash
pnpm --filter api run dev           # backend en watch
pnpm --filter api run test          # vitest unit
pnpm --filter api run test:e2e      # e2e (DB levantada)
pnpm --filter api run check-types   # tsc --noEmit
pnpm --filter api run lint          # oxlint src/ test/
```
