# Frontend — `apps/web` (Next.js 16.3.5, React 19, Tailwind 4)

> Estado: Autenticación tradicional completada (login, multisesión y logout con revocación); el alta de cuentas es exclusiva de ADMIN desde `/dashboard/users`. Dashboard Shell y Profile implementados con soporte responsive y temas claro/oscuro.
> Integración con backend NestJS activa mediante cookies HttpOnly, sesión sincronizada cliente y proxy `/api`.
> Generación de texto (Gemini) y media (fal.ai/R2) en pasos separados, plantillas de prompt por marca y modo Agente como atajo API-only.
> Biblioteca de medios (`/dashboard/library`) completada sobre R2/fal.ai (solo lectura).

## 1. Arquitectura Híbrida: App Router + Feature-Driven

Para mantener el frontend escalable y alineado con los principios de **Clean Architecture** del backend (ver `docs/backend.md`), se implementó un patrón arquitectónico híbrido. Es una combinación de las convenciones de enrutamiento impuestas por el framework y un encapsulamiento modular por dominio de negocio (inspirado en _Feature-Sliced Design_):

### A. Capa de Enrutamiento e Infraestructura (`src/app/`)

Esta capa pertenece exclusivamente al **Next.js App Router** y sus rutas se nombran estrictamente en inglés:

- **Responsabilidad:** Gestionar las URLs, protección de rutas y layouts (SSR/RSC).
- **Regla estricta:** Se mantiene "delgada". Los archivos `page.tsx` no contienen lógica de negocio compleja ni formularios pesados; solo actúan como orquestadores que importan componentes desde la capa de negocio.
- **Route Groups:** Se usan agrupaciones como `(auth)` para aislar layouts (p. ej., el contenedor centrado del Login) sin ensuciar la URL (se mantiene `/login`, no `/auth/login`).
- **Dashboard Shell:** `src/app/dashboard/layout.tsx` orquesta el cascarón (`DashboardShell`), mientras que `src/app/dashboard/page.tsx` y `src/app/dashboard/profile/page.tsx` delegan en componentes de negocio correspondientes.

### B. Capa de Negocio / Módulos (`src/features/`)

Esta es la capa donde reside el verdadero valor de la aplicación. En lugar de organizar el código por tipo técnico (todos los componentes mezclados en `src/components`), se agrupa por **Dominio de Negocio** (`auth`, `users`, `dashboard`, `brands`,
`publications`, `library`, `analytics`, `ai`, `ideas`, `prompts`, `uploads`,
`ai-settings`, `connected-accounts`):

- **`src/features/auth`:**
  - Componentes de UI: `LoginForm.tsx` (incluye “Mantener sesión activa”; sin recuperación de contraseña, aún no implementada), `ProfileCard.tsx` y `SessionsCard.tsx` (perfil y sesiones activas en `/dashboard/profile`). El alta pública no existe.
  - Servicios API: `api.ts` (expone `login`, `getMe`, `logout`, `listAuthSessions`, `revokeAuthSession` y `revokeOtherAuthSessions`), `schemas.ts` (esquemas Zod).
  - Estado de sesión cliente: `session.ts` (captura `{ user }` tras auth, se auto-sincroniza con `GET /api/auth/me` y reacciona al evento `postly:session-expired` limpiando el usuario local), `role-label.ts` (etiquetas en español para roles).
- **`src/features/users`:**
  - `api.ts`: contrato tipado de `GET /api/users`, `POST /api/users`, desactivación, reactivación y auditoría, con caché invalidable.
  - `components/UserForm.tsx` y `UsersManager.tsx`: alta y **edición** de cuentas. El selector de **marca** solo aparece para MARKETING (ADMIN es global); el listado incluye filtros por marca (con conteos por marca), rol y estado sincronizados en la URL (`?brandId=&role=&status=`), búsqueda por nombre/correo sin acentos, resumen de activos/inactivos de la marca elegida, estado vacío con CTA cuando la marca no tiene usuarios (crea el usuario ya con esa marca preseleccionada) y menú de acciones de tres puntos (Editar, Historial, Desactivar/Reactivar), desactivación con motivo, reactivación e historial (`GET /api/users/:id/audit`). La vista se oculta y se bloquea para cualquier rol distinto de `ADMIN`; no existe acción de borrado.
- **`src/features/dashboard`:**
  - `DashboardShell.tsx`: Cascarón orquestador responsive (soporte para colapso y menú móvil).
  - `DashboardSidebar.tsx`: Barra lateral flotante con bordes redondeados (`rounded-[28px]`), estado expandido y colapsado, logo de la marca activa (con inicial como fallback), visualización de avatar, nombre y rol del usuario, cierre de sesión y alternancia de tema. Los items “Configuración IA”, “Usuarios” y
  “Auditoría” solo aparecen con rol `ADMIN`.
  - `DashboardNavbar.tsx`: Barra superior flotante con pestañas que navegan (`Analítica` → `/dashboard`, `Planificación` → `/dashboard/publications`) y selector de marcas con datos reales (`BrandSwitcher`, `GET /api/brands`). El backend filtra la lista: un usuario con marca solo ve la suya y el switcher la selecciona automáticamente.
  - `DashboardHome.tsx`: Vista principal con resumen de KPIs omnicanal e Insights con IA.
- **`src/features/publications`:**
  - `api.ts`: contrato de publicaciones, targets, métricas y bitácora (`GET /api/publications/:id/audit` y `GET /api/publications/audit`), con caché invalidable.
  - `components/AuditLogView.tsx`, `PublicationAuditSection.tsx` y `PublicationAuditTimeline.tsx`: vista ADMIN global, historial embebido en el detalle y línea de tiempo reutilizable; acciones, actor, estado origen/destino y motivo.
- **`src/features/ai`:**
  - `api.ts`: contrato tipado de `POST /api/v1/generations/text` (solo `IDEAS`), `/copy` (variantes de texto), `/media` (imagen/video fal + R2) y `/agent` (atajo encadenado API-only).
  - `components/CopyGeneratorPanel.tsx`: paso 1 de creación; genera variantes y prellena el formulario sin persistir.
  - `components/DraftCopyRefiner.tsx`: regeneración enfocada del borrador; solo pide cambios/alternativas sobre el copy actual y lo aplica al formulario.
  - `components/MediaGeneratorPanel.tsx`: paso 2; genera imagen/video, lo sube a R2 y actualiza la media del formulario.
  - `components/AiAssistantPanel.tsx`: panel de ideas para el editor; las ideas son acumulativas con "Más ideas". La pestaña Agente solo queda como compatibilidad API, no se usa en la UI nueva.
- **`src/features/prompts`:**
  - `api.ts`: contrato tipado de `GET/POST/PATCH/DELETE /api/v1/prompt-templates` y `POST .../seed-defaults`, con caché invalidable por marca.
  - `components/PromptsManager.tsx` y `PromptForm.tsx`: CRUD de plantillas por marca, activación/desactivación, carga de las 5 plantillas sugeridas y defaults de plataforma/formato/media.
- **`src/features/library`:**
  - `api.ts`: contrato tipado de `GET /api/publications/media` (solo publicaciones con media fal, paginadas de 24 en 24).
  - `components/MediaLibrary.tsx`: grid responsive con filtros por tipo, previews, paginación y modal de detalle; solo lectura y copia de URL.
- **`src/features/uploads`:**
  - `api.ts`: `POST /uploads` multipart para logos de marca y media manual; devuelve la URL pública de R2, el `key` y el `mediaType` detectado.
- **`src/features/ai-settings`:**
  - `api.ts` y `schemas.ts`: contrato tipado de `GET/PUT /api/brands/:id/ai-settings` y `POST .../verify`, con la semántica `undefined` = conservar y `null` = limpiar.
  - `components/AiSettingsManager.tsx` y `AiSettingsForm.tsx`: configuración por marca de Gemini, fal.ai y R2, con secretos enmascarados, prueba de conexión por proveedor y guardado único.
- **Beneficio (Tesis):** Este enfoque refleja exactamente cómo NestJS divide sus responsabilidades en `apps/api/src/modules/`, permitiendo que frontend y backend evolucionen con el mismo lenguaje de dominio, previniendo el "código espagueti".

### C. Capa Compartida (`src/shared/`)

Aquí viven los componentes UI agnósticos, tokens y utilidades puras usadas transversalmente:

- **Componentes y Marca:** `AlmaLogo.tsx` (isotipo y tipografía vectorial oficial de Alma Quinta reactivo a temas mediante `currentColor`).
- **Iconografía Vectorial:** `src/shared/components/icons/DashboardIcons.tsx` (redes sociales: Facebook, Instagram, LinkedIn, TikTok; utilitarios: web, analítica, planificación, biblioteca/galería, reportes, sol/luna, chevrons).
- **Theming Global:** `src/shared/context/ThemeContext.tsx` (proveedor global de modo claro y oscuro, sincronizado con `localStorage` y `.dark` de Tailwind v4).

## 2. Flujo de Autenticación e Integración con NestJS

El frontend delega por completo la seguridad y emisión de JWT al backend (tal como se define en `docs/backend.md`), mediante los siguientes mecanismos:

1. **Proxy a la API:** `src/app/api/[...path]/route.ts` reenvía `/api/*` al backend (`API_ORIGIN`; en local `http://localhost:3001`) manteniendo el mismo origen. Reenvía cookies, body y `Set-Cookie` (access y refresh) para que la sesión funcione en Cloudflare Workers; no se usa un rewrite a otro dominio.
2. **Peticiones Axios:** Los componentes usan el cliente central (`src/lib/api.ts`, axios con `withCredentials`) con interceptor de refresh-on-401. Ante un 401 intenta `POST /api/auth/refresh` una sola vez y reintenta la petición original. El refresh es **single-flight**: si varias peticiones fallan a la vez, todas comparten la misma promesa y solo se rota el refresh una vez. La respuesta de éxito de NestJS inyecta los tokens como cookies `HttpOnly` (`accessToken` y `refreshToken`) directamente en el navegador.
3. **Middleware de Protección (`src/proxy.ts`):** Adaptado al estándar de Next.js 16.3.5 (que depreca `middleware.ts` en favor de `proxy.ts`). Intercepta cada solicitud y verifica la existencia de las cookies reales de NestJS. Redirige a `/login` si no hay sesión, y a `/dashboard` si el usuario intenta acceder al login estando logueado. La raíz `/` redirige al dashboard o al login según la cookie, y los Server Actions (`POST` con `next-action`) no se redirigen: cada acción valida la sesión en el servidor.
4. **Cierre de Sesión real:** `logout()` llama a `POST /api/auth/logout` (público, revoca la sesión y borra las cookies en el backend), limpia el usuario local y navega a `/login`. Un server action mínimo (`clearAuthCookiesAction`) borra las cookies `HttpOnly` como respaldo si la llamada al backend falla por red, de modo que el proxy no deje al usuario atrapado en el dashboard.
5. **Sesión Cliente y Sonda `/auth/me`:** Al autenticarse, el backend entrega `{ user: { id, email, name, role, brandId } }`. Si se accede directamente o se recarga la página, `useSessionUser()` en `src/features/auth/session.ts` consulta la sonda protegida `GET /api/auth/me` cuando no hay usuario cacheado y la revalida periódicamente (single-flight, throttle de 60 s) aun con usuario cacheado, para mantener nombre, rol y marca visibles y frescos en la barra lateral y en la vista de perfil. Si el refresh falla (sesión revocada desde otro dispositivo o refresh vencido), el cliente emite `postly:session-expired`; `session.ts` limpia el usuario local y redirige al login si estaba en el dashboard.
6. **Multisesión en `/dashboard/profile`:** `SessionsCard` lista las sesiones activas (`GET /api/auth/sessions`), marca la actual y permite cerrar una (`DELETE /api/auth/sessions/:id`) o todas las demás (`POST /api/auth/sessions/revoke-others`). Si se cierra la sesión actual, el backend borra las cookies y el frontend limpia su estado y vuelve a `/login`. La revocación es inmediata porque el guard valida el `sid` contra la BD en cada petición.

## 3. Convenciones frontend (alineadas al backend)

- **Rutas estrictamente en inglés**: `/login`, `/dashboard`, `/dashboard/profile`, `/dashboard/brands`, etc.
- **Lectura vs. mutación**: MARKETING puede consultar marcas y cuentas conectadas, pero la UI oculta crear/editar/eliminar marcas y conectar/renovar/desvincular cuentas; la API responde 403 si se intenta por fuera del dashboard.
- **Sin `fetch`/axios crudo en componentes**: cada feature expone `api.ts` (llamadas tipadas sobre el cliente central) + `schemas.ts` (Zod cliente espejando límites del backend con `z.email()`/`z.url()` top-level, nunca los métodos deprecados de `z.string()`; el backend siempre revalida).
- **Eventos de form**: `React.SubmitEvent` (`FormEvent` está deprecado en `@types/react`).
- **`src/lib/api.ts`**: cliente axios (`withCredentials` + baseURL `/api`) con interceptor refresh-on-401 single-flight (un reintento) y `apiJson<T>` (errores → `ApiError` con mensaje, `code`, `model` y `retryable` en español; los componentes llaman vía la capa `api.ts` de cada feature). Si el refresh falla emite `postly:session-expired`. Verificado en vivo: login → cookies → refresh → `/me` 200/401 y multisesión (listar/revocar).
- **Sin `any` en `catch`**: `unknown` + narrowing (`err instanceof Error`).
- **Rol y marca solo en la vista ADMIN**: el alta pública no existe; solo `/dashboard/users` (`GET/POST /api/users`) permite elegir `ADMIN` o `MARKETING`. El backend exige marca para MARKETING, mantiene a ADMIN global y limpia la marca al promover un usuario a ADMIN.
- **Estilos de tema**: Paleta institucional en modo claro (fondo `#e9edf2`, texto `#083A3D`) y modo oscuro (fondo `#151922`, tarjetas `#232a3e`, texto blanco).

## 4. Mapa de vistas

| Vista                              | Ruta                            | Estado        | Consume (backend)                                                                                  |
| ---------------------------------- | ------------------------------- | ------------- | -------------------------------------------------------------------------------------------------- |
| Login institucional                | `/login`                        | Completado    | `POST /api/auth/login` — Set-Cookie + `{ user }`; `rememberMe` define cookie persistente vs de sesión |
| Dashboard home (Shell + Resumen)   | `/dashboard`                    | Completado    | `GET /api/analytics/summary` — KPIs y canales reales; `not-found.tsx` global para rutas sin vista |
| Perfil de usuario                  | `/dashboard/profile`            | Completado    | `GET /api/auth/me` (nombre y rol) + `GET /api/auth/sessions`, `DELETE /api/auth/sessions/:id` y `POST /api/auth/sessions/revoke-others` |
| Usuarios (solo ADMIN)              | `/dashboard/users`              | Completado    | `GET /api/users` + `POST /api/users` (alta con `name`, `email`, `password`, `role`; `brandId` solo para MARKETING) + `PATCH /api/users/:id` (edición de nombre/rol/marca/contraseña) + `POST /api/users/:id/deactivate` (motivo opcional) + `POST /api/users/:id/reactivate` + `GET /api/users/:id/audit`; filtros por marca (con conteos)/rol/estado en la URL, búsqueda por nombre/correo, menú de acciones y cuentas que se desactivan, nunca se borran |
| Marcas                             | `/dashboard/brands`             | Completado    | `GET /api/brands` para ambos roles; crear/editar/eliminar, logo (`POST /api/uploads?kind=brand-logo` + `PATCH /api/brands/:id`), paleta de colores y estilo visual solo ADMIN; enlace «Ver usuarios» (solo ADMIN) a `/dashboard/users?brandId=:id`. MARKETING ve las tarjetas en modo lectura + contexto global (`BrandProvider`) que consume el switcher |
| Publicaciones (bandeja por estado) | `/dashboard/publications?status=` | Completado | `GET /api/publications?brandId=&status=` + chips `?status=` sincronizados con la URL                                   |
| Biblioteca de medios               | `/dashboard/library?type=`      | Completado    | `GET /api/publications/media?brandId=&mediaType=&page=&limit=24` — solo `modelMedia` fal, filtros `?type=IMAGE/VIDEO` y "Cargar más" |
| Crear publicación                  | `/dashboard/publications/new`   | Completado    | Flujo en 3 pasos: `/api/v1/generations/copy` (texto stateless) → `/api/v1/generations/media` (imagen/video fal + R2) → `POST /api/publications` (DRAFT de la marca activa con `modelText`/`modelMedia`). La media manual sigue usando `POST /api/uploads?kind=publication-media`; el Agente (`/api/v1/generations/agent`) queda como atajo API-only. Acepta handoff de un solo uso desde Ideas (`?idea=1` + `sessionStorage postly:idea-handoff`, leído en efecto tras hidratar): prellena brief/plantilla/plataforma/formato/media para que el usuario revise y pulse “Generar texto” |
| Ideas (chat)                       | `/dashboard/ideas`              | Completado    | Chat de ideación con `POST /api/v1/generations/text` (`IDEAS`: plan de texto + plan de media + fuente `AI`/`REAL` según assets reales de la marca + objetivo + `reply` conversacional; `history` de sesión, `excludeIdeas` para “Más ideas”, chips de refinamiento deterministas (`Más cortas`, `Más cercanas`, `Con material real disponible`, `Enfocadas en comunidad`, sin arrastre de plataforma ni invención de precios) y “Variar” por tarjeta); “Usar esta idea” genera el brief con `mode: BRIEF` y pide confirmación antes de redirigir a `/dashboard/publications/new?idea=1` con handoff en `sessionStorage` (sin cortar-pegar, sin persistir nada). El historial incluye las tarjetas de ideas (título, ángulo, plan de texto, media y objetivo) para que una corrección ajuste lo mostrado; `excludeIdeas` solo se envía en “Más ideas” y “Variar”, no al pedir cambios. Métricas de tiempos (`ideas_generated → brief_generated → handoff_accepted → draft_created`) en `localStorage postly:idea-metrics` para la medición de tesis. Los rechazos fuera de alcance (`422` `AI_OUT_OF_SCOPE`) se muestran en una alerta ámbar “Fuera del alcance del asistente”, sin botón de reintento. |
| Editar borrador                    | `/dashboard/publications/:id/edit` | Completado | `GET /api/publications/:id` + `PATCH /api/publications/:id` (dueño/ADMIN en `DRAFT`) — misma vista que crear; el panel IA oculta Agente y suma `DraftCopyRefiner` (solo pedir cambios/regenerar el texto del borrador) |
| Detalle + flujo                    | `/dashboard/publications/:id`   | Completado    | `PATCH` (dueño/ADMIN en DRAFT desde el editor unificado), `submit` (dueño/ADMIN, exige targets), `approve` (ADMIN + agenda) / `publish-now` (ADMIN, inmediato) / `reject` (ADMIN), targets add/remove y selector Feed/Reel para video en Facebook/Instagram, historial de métricas (+ snapshot manual dueño/ADMIN en canal publicado) |
| Auditoría (solo ADMIN)             | `/dashboard/audit`              | Completado    | `GET /api/publications/audit?limit=100` (ADMIN es global: ve todas las marcas) + `GET /api/publications/:id/audit` (filtros `action`, `actorUserId` y `status` disponibles en la API); timeline inmutable de eventos y acceso desde el detalle |
| Cuentas conectadas                 | `/dashboard/accounts`           | Completado    | `GET /api/brands/:id/accounts` para ambos roles; conectar/renovar/desvincular (OAuth de Meta y LinkedIn, CRUD anidado, `POST /verify` manual) solo ADMIN. MARKETING ve el estado y los badges `EXPIRED` en modo lectura |
| Plantillas IA                     | `/dashboard/prompts`            | Completado    | `GET /api/v1/prompt-templates?brandId=` + `POST`/`PATCH`/`DELETE` de plantillas por marca + `POST /api/v1/prompt-templates/seed-defaults`; defaults opcionales de plataforma/formato/media |
| Configuración de IA (solo ADMIN)   | `/dashboard/ai-settings`        | Completado    | `GET /api/brands/:id/ai-settings` + `PUT` (claves/modelos de Gemini, fal.ai y R2 por marca) + `POST .../verify` por proveedor. Secretos cifrados y nunca devueltos; MARKETING no ve la vista |
| Analytics                          | `/dashboard/analytics`          | Completado    | `GET /api/analytics/summary` (brandId del switcher) — KPIs, pipeline por estado y barras por canal con Shadcn cards + Recharts; Insights Estratégicos con `POST /api/analytics/insights` (Gemini cacheado por hash); la tarjeta respeta `retryable` y oculta “Reintentar” en rechazos no reintentables |

Sin vista: `/dispatch` (superficie máquina de n8n, sin UI).

**Branding dinámico:** el logo de la cabecera del sidebar y el de cada tarjeta
en `/dashboard/brands` salen de `Brand.logoUrl` (`BrandLogo`); si no hay logo o
falla la imagen, se muestra la inicial de la marca. No hay logo de empresa
hardcodeado en esas vistas. `BrandProvider` envuelve todo el shell (sidebar +
contenido) para que el logo reaccione al switcher y a las ediciones.

### 4.1 Formatos por destino (Feed/Reel)

- El backend expone `PublicationTarget.format` (`FEED | REEL`). El frontend lo
  tipa en `schemas.ts` (`publicationFormatSchema`) y lo muestra en
  `PublicationDetail` junto al estado del canal.
- `addTarget(id, platform)` no envía `format`: el backend aplica el default
  (video de Facebook/Instagram → `REEL`; resto → `FEED`).
  `updateTargetFormat(id, platform, format)` hace
  `PATCH /api/publications/:id/targets/:platform` y solo se ofrece en
  `DRAFT`/`PENDING_APPROVAL` (antes de programar).
- El selector solo aparece para `VIDEO` en Facebook/Instagram; las imágenes y
  las demás plataformas muestran el badge de formato sin edición.
- En Instagram ambos formatos se comparten al feed (`share_to_feed=true`). La
  distinción `FEED`/`REEL` se conserva para trazabilidad y para elegir el flujo
  de Facebook; ver `docs/n8n.md` §3.

### 4.2 Generación de texto y media (Gemini + fal.ai/R2)

La creación (`/dashboard/publications/new`) usa tres pasos en la misma vista:

- **Paso 1 — `CopyGeneratorPanel`:** brief, plantilla opcional, plataforma,
  formato y tipo de media. Llama a `POST /api/v1/generations/copy` (stateless)
  y muestra 3 variantes con título, copy, hashtags y `mediaPrompt`. Al elegir
  una plantilla se precargan sus defaults y sus guías de texto/media; al elegir
  una variante se prellena `title`, `copy`, `originalPrompt`, `modelText` y
  `promptTemplateId` del formulario sin crear nada. Sobre las variantes
  mostradas hay un campo **“¿Qué quieres cambiar?”** con **Pedir cambios**
  (envía `feedback` + `previousVariants` para corregir el texto) y
  **Regenerar otras** (envía `previousVariants` sin feedback para obtener
  alternativas distintas). Los errores reintentables muestran **Reintentar**
  con la misma petición; la generación sigue siendo stateless.
- **Paso 2 — `MediaGeneratorPanel`:** recibe el `mediaPrompt` sugerido
  (editable y en inglés, porque lo consume fal.ai), llama a
  `POST /api/v1/generations/media`, sube la imagen/video a
  R2 y actualiza la media del formulario con
  `PublicationFormHandle.setMedia` sin remontarlo. Cuando la media es video
  muestra **Ajustes de video**: duración de 3–15 s, relación de aspecto
  (9:16, 1:1 o 16:9) y prompt negativo opcional. `REEL` fuerza video y 9:16;
  Feed video usa 1:1 por defecto y permite 16:9 o 9:16; Feed imagen usa 1:1.
  El backend enriquece ese prompt con el tono, la audiencia, la paleta
  (`brandColors`), el estilo visual (`visualStyle`) y la duración/aspecto
  elegidos, así que el resultado no depende de una frase corta. El prompt
  negativo se suma a la dirección de arte del prompt final y también se envía
  como `negative_prompt`; los modelos que no lo soportan usan la indicación del
  prompt.
- **Paso 3 — `PublicationForm`:** revisar/editar y `POST /api/publications` con
  `modelText` y `modelMedia`. La biblioteca lista solo publicaciones con
  `modelMedia`, es decir, media generada por IA.

En el editor (`/dashboard/publications/:id/edit`) se mantiene
`AiAssistantPanel` en modo Ideas (sin Agente) y se agrega
`DraftCopyRefiner`, un panel enfocado que solo muestra el campo de cambios y
los botones **Pedir cambios** / **Regenerar** sobre el copy actual del borrador
(sin brief, plantilla, plataforma, formato ni tipo de media). Al elegir una
variante se actualizan título y descripción del formulario sin remontarlo.
También se mantiene `MediaGeneratorPanel` para regenerar la media del
borrador; guardar hace `PATCH /api/publications/:id`.

- **Copy y media son stateless:** no crean publicaciones ni escriben en la base
  de datos. El `DRAFT` se crea recién en el paso 3. El modo Agente
  (`POST /api/v1/generations/agent`) sigue disponible como atajo API-only que
  encadena texto + media + DRAFT, pero la UI ya no lo usa.
- El Agente conserva el botón **Reintentar** cuando el API marca
  `retryable`; los paneles de copy/media muestran el mensaje de error en
  español y permiten volver a ejecutar la generación.
- Las instrucciones del modelo se escriben en inglés, pero todo el contenido
  generado se devuelve en español neutro latinoamericano; la interfaz y los
  mensajes de error permanecen en español.
- El formulario de marca (`BrandForm`) expone **Paleta de marca** (hasta 12
  colores hex con selector visual) y **Estilo visual** (contexto libre para
  fotografía, iluminación, texturas y qué evitar). Ambos se guardan en `Brand` y
  los consume la generación de texto y media.
- El formulario manual (`PublicationForm`) expone **Título (opcional)**,
  **Descripción** (el campo `copy`, que es la caption pública), **media como
  archivo local** (imagen hasta 25 MB o video hasta 100 MB) y tipo. Al guardar,
  el frontend sube el archivo a `POST /api/uploads?kind=publication-media` y usa la
  URL pública de R2 como `mediaUrl`; ya no se pide una URL manual. El logo de
  la marca se sube igual con `POST /api/uploads?kind=brand-logo` (PNG/JPG/WebP/GIF
  hasta 5 MB) y se guarda en `Brand.logoUrl`.

### 4.3 Editor unificado (crear/editar)

- Crear (`/dashboard/publications/new`) y editar
  (`/dashboard/publications/:id/edit`) comparten el mismo grid y
  `PublicationForm`; el modal "Editar borrador" del detalle se eliminó.
- `PublicationEditor` carga el borrador con `getPublicationCached`, usa el
  `brandId` del propio borrador, oculta la pestaña Agente (queda solo Ideas),
  agrega `MediaGeneratorPanel` para regenerar la media, suma
  `DraftCopyRefiner` para pedir cambios o regenerar el texto usando el copy
  actual como variante previa (al elegir una variante actualiza el formulario vía
  `PublicationFormHandle.setText`) y precarga todos los campos (incluido el
  título). Solo se edita `DRAFT`: si el estado avanzó, muestra un aviso con
  enlace al detalle.
- Guardar hace `PATCH /api/publications/:id` con `updateDraftFormSchema`, invalida
  el caché de publicaciones y vuelve al detalle. El botón "Editar borrador" del
  detalle es ahora un `Link` a esta vista (visible para dueño/ADMIN en `DRAFT`).

### 4.4 Conexión de Meta y LinkedIn por OAuth

- Botones separados por plataforma (estilo Metricool). **Facebook** lanza
  `GET /api/brands/:id/accounts/meta/oauth/start` y navega con
  `window.location.assign` al diálogo de Meta. **Instagram** no inicia OAuth:
  queda deshabilitado hasta que haya Facebook conectado y usa
  `POST /api/brands/:id/accounts/instagram/from-facebook` con el Page token ya
  guardado.
- **LinkedIn** lanza `GET /api/brands/:id/accounts/linkedin/oauth/start`, navega a
  `linkedin.com` y vuelve a `/dashboard/accounts` con
  `linkedin_session`/`linkedin_brand` (o `linkedin_error`). El manager consulta
  la sesión (sin tokens) y abre **siempre** `LinkedInOrgPicker` para confirmar
  la página; al guardar hace `complete` con `organizationId`. El token manual
  sigue disponible como respaldo. La tarjeta indica que se requiere Community
  Management API y un rol de publicación (`ADMINISTRATOR`,
  `CONTENT_ADMINISTRATOR` o `DIRECT_SPONSORED_CONTENT_POSTER`).
- El callback de Meta vuelve con `meta_session`/`meta_brand` (o `meta_error`).
  El manager prioriza esa marca, consulta la sesión (sin Page tokens), limpia
  la query con `router.replace` y abre `MetaPagePicker` cuando la sesión está
  `READY`; al guardar hace `complete` y refresca el caché. Los errores del
  flujo se muestran con el `message` del backend (`META_PAGE_MISMATCH`
  recuerda desconectar Instagram antes de cambiar de página).
- La tarjeta de LinkedIn muestra si la cuenta tiene **renovación automática**
  (`hasRefreshToken`) y hasta cuándo, o la fecha en que vence el acceso para
  reconectar (~60 días). `refreshTokenExpiresAt`/`expiresAt` son fechas; los
  tokens nunca llegan al navegador.
- **Token manual** sigue disponible como respaldo en cada tarjeta
  (`ConnectAccountForm` + `POST /verify`) para casos avanzados, para TikTok y
  como alternativa de LinkedIn cuando no se use OAuth.
- Los tokens de Meta y LinkedIn nunca llegan al navegador; `authType`/
  `metaPageId`/fechas sí permiten mostrar si la cuenta se vinculó con OAuth y
  cuándo hay que renovarla.
- **Requisitos para una cuenta real:** la app de Meta debe estar en Live, con
  Business Verification y Advanced Access para Pages/Instagram; el usuario
  debe administrar la Page (tareas `MANAGE`/`CREATE_CONTENT`) y la cuenta de
  Instagram debe ser profesional y estar vinculada. En Development solo
  funcionan las cuentas con rol en la app. El checklist completo está en
  `docs/backend.md` §6.
- **Selector de página:** `MetaPagePicker` muestra nombre, ID y, si existe,
  `Instagram: @usuario` (o "Sin Instagram vinculado"); preselecciona la
  primera Page. "Guardar conexión" llama a `complete`; si Instagram ya está
  vinculado a otra Page, el backend responde 409 y el mensaje indica
  desconectarlo primero. Cancelar cierra el modal: para retomarlo hay que
  volver a iniciar el OAuth (la sesión no se reabre desde la UI).
- **Después de guardar:** Facebook queda `CONNECTED` y marcado "Vinculada con
  OAuth de Meta"; el botón de Instagram se habilita. "Conectar Instagram"
  detecta la cuenta profesional de la Page y reutiliza el token; si no hay
  vínculo responde `META_INSTAGRAM_NOT_LINKED`. "Reconectar" en Facebook
  renueva el token de Facebook y, si es la misma Page, el de Instagram.
- **Errores y diagnóstico:** el mensaje del backend se muestra arriba de la
  grilla. Un retorno con `meta_error` se traduce a "La conexión con Meta no es
  válida o ya se usó" / "La conexión con Meta expiró"; una sesión `FAILED`
  muestra su `errorMessage`. Causas frecuentes:
  - *URL Blocked / redirect_uri*: el URI no coincide exacto o la app está en
    Live con un redirect HTTP.
  - *App not active*: la app no está en Live o el usuario no tiene rol.
  - *No pages / permisos*: el usuario no administra la Page o la configuración
    de Meta no incluye Pages/Instagram (`config_id` incompleto o Advanced
    Access pendiente).
  - *Permisos de publicación*: `META_PAGE_PERMISSION` indica que la Page no
    tiene `MANAGE`/`CREATE_CONTENT` o que el token no incluye
    `pages_manage_posts`/`instagram_content_publish`; reconectar aceptando todos
    los permisos o pedir el rol adecuado en la Page.
  - *Instagram no vinculado*: la cuenta no es profesional o no está asociada a
    la Page; también puede faltar el permiso en App Review.
  - *Require App Secret*: ver la nota de `appsecret_proof` en
    `docs/backend.md` §6.

### 4.5 Fallos y reintento por target

- `PublicationFailures` aparece en el detalle cuando al menos un
  `PublicationTarget` quedó `FAILED`. No muestra canales exitosos.
- Cada tarjeta fallida indica plataforma/formato, tipo de fallo, mensaje,
  acción sugerida y reintentos usados (`n` de 3). "Detalle técnico" pliega
  código, subcódigo, HTTP, etapa (`MEDIA_PREPARATION`/`PUBLISH`), mensaje del
  proveedor y `fbtrace_id`.
- El botón de reintento solo se habilita si: la publicación está `PARTIAL` o
  `FAILED`; el target está `FAILED`; es Facebook o Instagram;
  `failure.retryable === true`; quedan menos de 3 reintentos; y el usuario es
  ADMIN. Con varios canales elegibles aparece "Reintentar canales de Meta";
  con uno, "Reintentar <red>".
- Al confirmar, el modal aclara que solo se reenviarán los canales
  seleccionados y que se reutiliza la aprobación original (sin nueva
  aprobación). La publicación vuelve a `SCHEDULED` y el detalle se refresca.
- Mientras la publicación siga `PROCESSING`, el panel avisa que espera el
  reporte de los canales restantes y no ofrece reintento. Un fallo no seguro
  (`retryable: false`, p. ej. `UNKNOWN_OUTCOME`) muestra "Sin reintento"; los
  no ADMIN ven que solo un administrador puede reintentar. LinkedIn/TikTok no
  tienen reintento en esta fase.
- El backend es la autoridad: aunque la UI oculte el botón, el endpoint
  `POST /api/publications/:id/retry` valida estado, plataforma, fallo seguro y
  límite de intentos (ver `docs/backend.md` §7).

### 4.6 Biblioteca de medios (`/dashboard/library`)

- Vista **solo lectura** de la media generada por fal.ai. Consume
  `GET /api/publications/media?brandId=&mediaType=&page=&limit=24` con la marca
  activa del `BrandSwitcher`; el backend solo devuelve publicaciones con
  `modelMedia != null`, de la más reciente a la más antigua.
- Chips **Todos / Imágenes / Videos** sincronizados con
  `?type=IMAGE|VIDEO`. Sin `type` se listan ambos tipos. El feature fija
  `limit=24` y **Cargar más** solicita la página siguiente, anexa los
  resultados y usa `hasMore` para ocultar el botón al final.
- Las tarjetas usan `next/image` con `unoptimized` para imágenes y
  `<video preload="metadata">` sin autoplay para videos. El modal muestra la
  media completa, título, tipo, fecha de creación, **Copiar URL** (Clipboard
  API, con la URL visible como respaldo) y **Ver publicación**.
- No hay acciones de subida, borrado ni reutilización. Las URLs agregadas
  manualmente no aparecen porque la fuente de verdad es `modelMedia`, la media
  generada en el paso 2 de creación o en el editor. El estado vacío lo explica
  y enlaza a `/dashboard/publications/new`.

### 4.7 Configuración de IA por marca (`/dashboard/ai-settings`)

- Vista exclusiva de **ADMIN** (el ítem del sidebar se oculta para MARKETING;
  la API también responde 403 a mutaciones de otras cuentas). Usa la marca
  activa del `BrandSwitcher`.
- Tres tarjetas: **Gemini** (API key, modelo principal y respaldo), **fal.ai**
  (API key, modelos de imagen/video, intervalo de polling y timeout) y
  **Cloudflare R2** (account ID, access key, secret, bucket, URL pública,
  endpoint y límite de subida).
- Los secretos se muestran como `•••••••• (guardada)`: dejar el campo vacío
  conserva el valor cifrado; **Limpiar** lo borra para volver a la variable de
  entorno. Nunca se recibe un secreto desde el backend.
- **Probar conexión** por tarjeta envía los valores escritos (sin guardar) y
  valida Gemini, fal.ai o R2. El mensaje del backend se muestra en la tarjeta.
- **Guardar configuración** hace `PUT` y refresca flags, fechas y valores no
  secretos. La prioridad efectiva es `DB → .env → default` (ver
  `docs/backend.md` §11).

### 4.8 Plantillas IA (`/dashboard/prompts`)

- Vista por marca para crear, editar, activar/desactivar y eliminar plantillas
  de prompt. Cada plantilla define `textPrompt`, `mediaPrompt` y defaults
  opcionales (`defaultPlatform`, `defaultFormat`, `defaultMediaType`).
- Si la marca no tiene plantillas, la vista ofrece **Cargar plantillas
  sugeridas** (`POST /api/v1/prompt-templates/seed-defaults`). Las marcas nuevas
  reciben 5 plantillas base al crearse.
- En la creación de publicaciones, el selector de plantilla del paso 1 envía
  `templateId` a `/generations/copy` y usa el `mediaPrompt` de la plantilla como
  respaldo del paso 2. Las plantillas base traen un brief visual detallado
  (composición, luz, paleta y espacio para copy). El `promptTemplateId` se guarda
  en el DRAFT para auditoría.
- Los cambios invalidan la caché de plantillas de la marca, así que el selector
  de creación ve la lista actualizada sin recargar la página.

### 4.9 Auditoría de publicaciones (`/dashboard/audit`)

- Vista exclusiva de **ADMIN**. El ADMIN es siempre global (`brandId = null`):
  ve eventos de todas las marcas (no existen ADMIN con marca asignada). El
  backend vuelve a validar el rol en cada consulta.
- `PublicationAuditTimeline` muestra acción (`CREATED`, `SUBMITTED`, `APPROVED`,
  `REJECTED`, `RETRIED`, `DISPATCHED`, `REPORTED`, `EXPIRED`), fecha, actor
  humano o «Sistema» para procesos de n8n/lease, transición de estado y motivo.
- El detalle de una publicación incluye `PublicationAuditSection` con su
  historial cronológico; la vista global usa `GET /api/publications/audit`.
- La bitácora es inmutable desde la aplicación: no hay endpoints de edición ni
  borrado; se escribe en la misma transacción que cada transición.

### 4.10 Enlaces a las publicaciones en redes (detalle)

- El detalle (`PublicationDetail`) muestra, bajo «Canales destino», la lista
  **«Publicaciones en redes»** cuando al menos un canal está `SUCCESS`: cada
  fila enlaza con **«Ver en Facebook/Instagram»** al permalink real en una
  pestaña nueva (`target="_blank" rel="noopener noreferrer"`), botón de copiar
  URL y fecha de publicación del canal. Es la verificación humana de que el
  post existe más allá del estado interno `PUBLISHED`.
- La URL sale de `resolveExternalPostUrl`
  (`src/features/publications/external-post-url.ts`): usa el
  `externalPostUrl` reportado por n8n solo si es HTTPS del dominio de la red
  del canal; si falta, deriva el permalink de Facebook desde el
  `externalPostId` (`<page>_<post>` → `/posts/<post>`, Reel → `/reel/<id>`).
  Instagram sin `permalink` muestra «Publicado · sin enlace disponible» sin
  inventar URL. Canales `PENDING`/`FAILED` no enlazan nunca.
- Mientras la publicación está `SCHEDULED`/`PROCESSING`, el detalle hace
  polling ligero (15 s / 5 s) de publicación y canales sin remontar la vista,
  así los enlaces aparecen solos cuando n8n reporta cada canal. La bandeja
  (`/dashboard/publications`) no muestra enlaces: su listado no incluye
  targets (quedan en el detalle).

## 5. Analytics e Insights por IA (requisito de tesis)

Pestaña **Analytics** con dos capas:

**a) Muestra de datos.** La vista renderiza, desde `GET /api/analytics/summary`:

- KPIs del periodo/marca: publicaciones totales, impresiones, interacciones y tasa de engagement (último snapshot por destino → modelo `TargetMetric`, ver `docs/database.md`);
- pipeline por estado de publicación;
- barras de impresiones/interacciones por canal (Recharts).

No existen hoy gráficos de series temporales por destino ni métricas
operativas (posts generados vs. aprobados, tiempo promedio de generación):
el backend no publica esos agregados y la vista no los muestra.

**b) Interpretación de datos (el componente estrella de IA).** El backend envía el
resumen agregado de Analytics (KPI, pipeline y rendimiento por canal) a Gemini,
p. ej.:
_"Analiza este resumen: identifica qué canal concentra el mejor engagement, en
cuál hay margen de mejora y genera 3 recomendaciones concretas para las
próximas publicaciones."_
El dashboard muestra **"Insights Estratégicos por IA"**: un titular corto,
resumen ejecutivo en texto claro y 3 recomendaciones, p. ej. _"Facebook
concentra la mayor tasa de engagement; Instagram tiene margen para mejorar el
copy. Se sugiere priorizar la próxima pieza en Facebook y probar una variante
en Instagram."_ El prompt prohíbe inventar horarios, tendencias, formatos o
causas que el agregado no demuestra.

**Decisión de librería:** Shadcn UI **no es** un motor de gráficos — sus componentes `chart` (`ui.shadcn.com/docs/components/base/chart`) son envoltorios declarativos sobre **Recharts** (hoy Recharts v3). Por tanto el stack es **Shadcn UI (shell: cards, tabs, theming) + Recharts (motor de render, vía primitivas `chart` de Shadcn) + Tailwind**. Se descarta Chart.js: API imperativa y sin integración de primera clase con el theming Shadcn, mientras Recharts es React declarativo y el camino oficialmente documentado por Shadcn. Estado: **instalado y en uso** (capa a: KPIs + pipeline por estado + barras impresiones/interacciones por canal en `/dashboard/analytics`; series por destino quedan para la fase fina — el backend aún no publica ese endpoint; capa b: **implementada**).

**Implementación de la capa b (`StrategicInsightsCard`).** La tarjeta se ubica
entre los KPIs y los gráficos y consume `POST /api/analytics/insights` con la marca
activa. Muestra:

- un titular corto y un resumen ejecutivo interpretando los gráficos;
- exactamente 3 recomendaciones accionables;
- fecha de generación, indicador de cache y aviso ámbar si `stale: true`
  (los datos cambiaron después del análisis);
- botón **Actualizar análisis** (fuerza la regeneración con cooldown de 10 min)
  y estado de carga/error con reintento.

El backend cachea por hash de los datos: abrir la vista repetidamente **no**
genera llamadas nuevas. Se regenera como máximo cada 6 h si los datos cambiaron,
o cada 24 h aunque no cambien; el detalle está en `docs/backend.md` §8.1. Sin
métricas la tarjeta no se renderiza y el backend responde `422` sin llamar a
Gemini. El texto generado es una interpretación del agregado (no series
temporales): el prompt prohíbe inventar horarios, tendencias o causas.

```bash
pnpm --filter web run dev          # frontend en desarrollo
pnpm --filter web run check-types  # tsc --noEmit (lo corre turbo en la raíz)
pnpm --filter web run lint         # eslint
```
