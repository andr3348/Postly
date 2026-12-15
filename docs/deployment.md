# Despliegue free tier (muestra a instructores)

> Estado: guía operativa para la muestra previa a la sustentación. **No es un
> despliegue de producción**: los planes gratuitos duermen, expiran o no
> tienen backups. Última revisión: 14/12/2026.

## 1. Veredicto por servicio

| Servicio | Opción | Veredicto | Límites y riesgos |
| --- | --- | --- | --- |
| Frontend | Cloudflare Workers + OpenNext | **Viable** | Next.js 16 está soportado por OpenNext. Free: 100k requests/día, **10 ms de CPU** por request, 64 MiB de bundle. SSR pesado puede devolver `1102`; probar todas las vistas. |
| Backend | Render Web Service (Docker) | **Viable** | Free: 0.1 CPU / 512 MB, 750 horas/mes por workspace, duerme a los 15 min sin tráfico (~1 min de cold start), filesystem efímero, 5 GB de bandwidth y 500 min de build. |
| PostgreSQL | Supabase | **Viable** | Free: 500 MB, proyectos pausados tras 7 días de baja actividad, sin backups automáticos, 2 proyectos activos. Usar **Session Pooler** (puerto 5432) por IPv4. |
| Media | Cloudflare R2 | **Viable** | Free: 10 GB-mes, 1M operaciones Class A, 10M Class B y egreso gratis. Los videos de Kling pueden llenar la cuota; poner límite y limpieza. |
| Workflows | n8n en Render free | **No recomendado** | Un Free web service duerme a los 15 min, no tiene disco persistente y comparte las 750 h con el API. Los Schedule Trigger no corren mientras duerme. Ver §4. |

**Conclusión:** Cloudflare Workers + Render API + Supabase + R2 es una
combinación razonable para la demo. **n8n en Render free es el único bloqueante
real** para que la publicación programada y la recolección periódica funcionen
sin intervención.

## 2. Arquitectura propuesta

```text
Navegador
  │  HTTPS, cookies HttpOnly (mismo origen)
  ▼
Cloudflare Worker (Next.js/OpenNext)
  │  /api/*  (proxy mismo origen)
  ▼
Render API (NestJS, Docker)
  ├── Supabase PostgreSQL (Session Pooler)
  ├── Gemini / fal.ai
  ├── Cloudflare R2 (media)
  └── n8n (x-api-key para claim/report)

Meta OAuth ──callback──▶ Render API ──302──▶ Cloudflare Worker /dashboard/accounts
Render API ──publish-now webhook──▶ n8n
```

El frontend **no debe llamar al API de Render directamente desde el
navegador**: las cookies de sesión son `SameSite=Lax` y se perderían entre
dominios distintos. El Worker debe mantener el proxy `/api/*` para que todo
sea mismo origen. Esto también evita configurar CORS en el navegador.

## 3. Límites que condicionan el diseño

### Render free

- 750 horas de instancia por workspace al mes, compartidas entre servicios
  free. Un servicio encendido 24/7 consume ~730 h.
- Dos servicios siempre encendidos (API + n8n) superan las 750 h y Render
  suspende los free hasta el mes siguiente.
- El servicio duerme a los 15 min sin tráfico. El primer request tarda ~1 min.
- No hay disco persistente. No guardar SQLite, uploads ni ejecuciones en el
  filesystem.
- El API debe ser stateless: sesiones y datos en Supabase; media en R2.
- Health check sugerido: `GET /api` (responde `Hello World!`).

### Cloudflare Workers free

- 100k requests/día, 10 ms de CPU por request, 128 MB de memoria.
- Next.js 16 + App Router funciona con `@opennextjs/cloudflare`; el proyecto
  debe usar el runtime Node.js de Next, no Edge.
- El SSR y el middleware consumen CPU. Si aparecen errores `1102`
  (`Worker exceeded resource limits`), la salida es optimizar o pasar a
  Workers Paid ($5/mes); no es un fallo de la app.
- El bundle máximo actual es 64 MiB (sin límite comprimido desde sep-2026).
- Los assets estáticos y el proxy `/api` no deberían acercarse al límite de
  CPU; las páginas dinámicas son las que hay que medir.

### Supabase free

- 500 MB de base; suficiente para publicaciones/métricas de una demo.
- Se pausa tras ~7 días de baja actividad. El API y n8n generan actividad,
  pero si todo duerme, hay que reanudarlo desde el dashboard.
- **Sin backups automáticos.** Exportar el esquema/datos antes de la
  sustentación o mantener una copia local.
- Para Prisma y Render (IPv4) usar la cadena **Session Pooler** del puerto
  5432, no la conexión directa IPv6. El Transaction Pooler (6543) no es
  necesario para un proceso NestJS de larga vida.

### Cloudflare R2 free

- 10 GB-mes, 1M Class A, 10M Class B, egreso sin costo.
- El bucket debe ser público (r2.dev o dominio propio) para que el navegador
  cargue imágenes/videos; `R2_PUBLIC_BASE_URL` debe apuntar a esa base.
- Configurar `R2_MAX_UPLOAD_BYTES` y una política de limpieza si se generan
  videos grandes. No usar R2 como backup de la base.

## 4. n8n: Oracle Cloud Always Free (decidido y desplegado)

Render free **no puede garantizar** los workflows programados:

- Si n8n duerme, el Schedule Trigger de 1 min y el de métricas de 6 h no
  ejecutan nada.
- Si se mantiene despierto con un ping, consume horas free y compite con el
  API; dos servicios 24/7 superan las 750 h.
- No tiene disco persistente; SQLite se pierde en cada redeploy. Habría que
  usar Supabase como base de n8n y fijar `N8N_ENCRYPTION_KEY`, pero el
  problema de sueño/horas persiste.
- El webhook `publish-now` puede despertarlo, pero el cold start (~1 min)
  supera el timeout de 5 s del API y no sirve para una demo fluida.

**Decisión tomada: n8n está desplegado en Oracle Cloud Always Free** (VM
siempre encendida, Docker, volumen persistente). Alternativas evaluadas:

| Opción | Costo | Pros | Contras |
| --- | --- | --- | --- |
| **n8n en Render paid** | $7/mes (0.5 CPU/512 MB) o $25/mes (1 CPU/2 GB, recomendado por Render) | Siempre encendido, URL estable, mismo proveedor | Deja de ser 100% free |
| **n8n en Oracle Cloud Always Free** | $0 | VM siempre encendida, Docker, volumen persistente | Configuración manual (Docker + reverse proxy/TLS) |
| **n8n local + Cloudflare Tunnel** | $0 | Simple para los días de demo; misma base local | Depende de que la laptop esté encendida y online |
| **Render free solo durante la demo** | $0 | Se puede mostrar publicación inmediata con `publish-now` | Sin cron fiable; no dejar la app “funcionando” para que los instructores la usen cuando quieran |

Conclusión: se desplegó en **Oracle Cloud Always Free**. Render paid queda
como respaldo si Oracle falla; n8n local + túnel solo sirve para una demo
con la laptop encendida. Para una muestra asíncrona (los instructores
entran cuando quieran), no usar n8n Render free.

## 5. Supabase

1. Crear el proyecto y guardar la contraseña de la base.
2. En **Connect**, copiar la cadena **Session Pooler** (puerto 5432), con
   `sslmode=require`. Si el usuario es `postgres`, el formato es
   `postgresql://postgres.<project-ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require`.
3. Aplicar migraciones desde el repo:

```bash
export DATABASE_URL='postgresql://...:5432/postgres?sslmode=require'
pnpm --filter database exec prisma migrate deploy
```

`prisma7.config.ts` ya lee `DATABASE_URL`; no hace falta cambiar el schema.
Para cargar datos de demo, ejecutar el seed **solo si** se configuran
`SEED_ADMIN_*` y `SEED_MARKETING_PASSWORD`:

```bash
pnpm --filter database exec prisma db seed
```

No usar el seed como mecanismo de producción: crea un admin bootstrap y una
publicación demo.

## 6. Backend en Render

1. Crear un **Web Service → Docker** apuntando al repo.
2. Configurar:
   - Dockerfile path: `apps/api/Dockerfile`
   - Build context: raíz del repo
   - Plan: Free
   - Health check: `/api`
3. **Migraciones en Render free.** El *Pre-deploy command* es una función de
   pago. Para free hay dos opciones:

   **A. Aplicarlas al arrancar el contenedor (recomendada para la demo):**

   Configurar `RUN_MIGRATIONS_ON_START=true`. El entrypoint ejecuta
   `prisma migrate deploy` antes de `node dist/main.js`; es idempotente y
   `migrate deploy` usa el lock de Prisma. En un solo servicio free no hay
   problema de concurrencia.

   **B. Ejecutarlas manualmente antes de cada deploy:**

   ```bash
   DATABASE_URL='postgresql://...:5432/postgres?sslmode=require' \
     pnpm --filter database exec prisma migrate deploy
   ```

   Y dejar `RUN_MIGRATIONS_ON_START` sin definir (o en `false`).

   Si en el futuro se pasa a un plan pago, el Pre-deploy command equivalente
   es:

   ```bash
   node node_modules/prisma/build/index.js migrate deploy --config=prisma.runtime.config.mjs
   ```

   En ese caso conviene dejar `RUN_MIGRATIONS_ON_START=false` para no repetir
   la comprobación en cada arranque.

4. Variables de entorno mínimas:

| Variable | Valor |
| --- | --- |
| `NODE_ENV` | `production` (ya viene en la imagen) |
| `DATABASE_URL` | Session Pooler de Supabase |
| `RUN_MIGRATIONS_ON_START` | `true` en free; `false` si se usa pre-deploy/manual |
| `JWT_ACCESS_SECRET` | secreto nuevo (`openssl rand -hex 32`) |
| `JWT_ACCESS_EXPIRES_IN_SECONDS` | `900` (15 min) |
| `JWT_REFRESH_EXPIRES_IN_SECONDS` | TTL de la sesión/refresh opaco; `604800` (7 días) por defecto |
| `ENCRYPTION_KEY` | **64 hex chars**, estable; no rotar entre OAuth y publicación |
| `N8N_API_KEY` | secreto compartido con n8n |
| `INTERNAL_WEBHOOK_SECRET` | secreto del webhook `publish-now` |
| `N8N_DISPATCH_WEBHOOK_URL` | URL pública del webhook de n8n |
| `WEB_ORIGIN` | URL del Worker (p. ej. `https://postly.workers.dev`) |
| `WEB_APP_URL` | misma URL del Worker (callback OAuth) |
| `META_APP_ID` / `META_APP_SECRET` | app de Meta; el App ID debe ser numérico |
| `META_OAUTH_REDIRECT_URI` | `https://<api>.onrender.com/api/connected-accounts/meta/oauth/callback` |
| `META_OAUTH_CONFIG_ID` | opcional: config de Facebook Login for Business; si se omite se usan `META_OAUTH_SCOPES` (ver `apps/api/.env.example`) |
| `META_GRAPH_VERSION` / `META_OAUTH_SCOPES` | opcionales; defaults en el código (Graph `v25.0`) |
| `LINKEDIN_CLIENT_ID` / `LINKEDIN_CLIENT_SECRET` | app de LinkedIn con Community Management API aprobada; sin ellas el OAuth de LinkedIn responde 503 |
| `LINKEDIN_OAUTH_REDIRECT_URI` | `https://<api>.onrender.com/api/connected-accounts/linkedin/oauth/callback` (en local, túnel HTTPS) |
| `LINKEDIN_API_VERSION` / `LINKEDIN_OAUTH_SCOPES` | opcionales; defaults `202610` y scopes de organización (ver `.env.example`) |
| `GEMINI_*`, `FAL_*`, `R2_*` | credenciales reales de la demo |
| `OPENAI_COMPATIBLE_*` | opcional: respaldo de texto compatible con OpenAI (ver `docs/backend.md` §9.1.1) |

`PORT` lo inyecta Render; el `main.ts` ya lo respeta. No commitear `.env` ni
secretos: el `.dockerignore` los excluye.

El Dockerfile:

- buildea `@postly/database` (Prisma Client) y `api`;
- publica solo el API + `@postly/database` con `pnpm deploy --prod --legacy`
  (no incluye `apps/web`);
- copia `dist` (está gitignored) e incluye el CLI de Prisma,
  `prisma.runtime.config.mjs` y `docker-entrypoint.sh` para migrar en free
  (por eso la imagen conserva Prisma CLI; el resto de devDependencies del API
  no se usa en runtime);
- arranca con el entrypoint: si `RUN_MIGRATIONS_ON_START=true`, aplica
  migraciones y luego ejecuta `node dist/main.js`; si no, arranca directo.

Build local de prueba:

```bash
docker build -f apps/api/Dockerfile -t postly-api .
docker run --rm -p 10000:10000 --env-file apps/api/.env \
  -e DATABASE_URL='postgresql://...' -e PORT=10000 \
  -e RUN_MIGRATIONS_ON_START=true postly-api
```

`GET http://localhost:10000/api` debe responder `Hello World!`.

## 7. Frontend en Cloudflare Workers

Ya está implementado en `apps/web`:

- dependencias `@opennextjs/cloudflare` y `wrangler`;
- `open-next.config.ts` y `wrangler.jsonc` (Worker `postly-web`);
- `API_ORIGIN=https://postly-xmk5.onrender.com` en `wrangler.jsonc`;
- proxy explícito `src/app/api/[...path]/route.ts` para `/api/*`, con reenvío
  de `Set-Cookie` (las cookies quedan en el dominio del Worker);
- `images.unoptimized = true` para no depender de Cloudflare Images en free;
- fuentes del sistema en lugar de `next/font/google` (el build no depende de
  descargar fuentes);
- lockfiles duplicados de `apps/web` eliminados: ahora manda el workspace raíz.

Pasos para desplegar:

```bash
pnpm install
pnpm --filter web exec wrangler login   # una sola vez
pnpm --filter web run preview           # opcional, local en el runtime Workers
pnpm --filter web run deploy            # build OpenNext + deploy
```

`pnpm --filter web run deploy` ejecuta `opennextjs-cloudflare build` y
`opennextjs-cloudflare deploy`. El nombre `postly-web` está en
`wrangler.jsonc`; si ya está ocupado en tu cuenta, cámbialo antes de desplegar.

1. Al terminar, Cloudflare muestra la URL
   `https://postly-web.<tu-subdominio>.workers.dev`.
2. Configurar en Render:
   - `WEB_ORIGIN=https://postly-web.<tu-subdominio>.workers.dev`
   - `WEB_APP_URL=https://postly-web.<tu-subdominio>.workers.dev`
3. Reiniciar/redeploy del API para que CORS y el callback usen esa URL.
4. Probar login a través del Worker. El proxy ya fue probado con un mock:
   reenvía `Set-Cookie` de access y refresh como cookies independientes.
5. `META_OAUTH_REDIRECT_URI` sigue apuntando al **API** de Render, no al
   Worker: `https://postly-xmk5.onrender.com/api/connected-accounts/meta/oauth/callback`.

Notas:

- Si cambias el backend, actualiza `API_ORIGIN` en `wrangler.jsonc` y vuelve a
  desplegar. Si lo configuras desde el dashboard de Cloudflare, usa
  `--keep-vars` para que el deploy no lo borre.
- OpenNext muestra un aviso de que el middleware Node.js es experimental. El
  `proxy.ts` de Next 16 se compiló y respondió correctamente en la prueba
  local; si algo falla, revisar primero ese middleware.
- Bundle verificado el 14/12/2026 (`wrangler deploy --dry-run`): **8.7 MiB
  sin comprimir / 1.8 MiB gzip**, dentro del límite free de 64 MiB.
- Si el SSR supera los 10 ms de CPU y aparecen `1102`, evaluar Workers Paid o
  Vercel Hobby como fallback; no es un problema de lógica de la app.

## 8. Cloudflare R2

1. Crear el bucket `postly-media`.
2. Habilitar acceso público (r2.dev para la demo o un dominio propio).
3. Crear un API token con permiso de Object Read & Write y guardar:
   - `R2_ACCOUNT_ID`
   - `R2_ACCESS_KEY_ID`
   - `R2_SECRET_ACCESS_KEY`
   - `R2_BUCKET=postly-media`
   - `R2_PUBLIC_BASE_URL=https://pub-xxxxxxxx.r2.dev` (o el dominio público)
     **No** uses `https://<account>.r2.cloudflarestorage.com/...`: es el
     endpoint S3 privado, el upload funciona pero el navegador no puede leer la
     media.
4. No hace falta CORS para `<img>`/`<video>` de solo lectura; el upload lo hace
   el backend mediante `POST /uploads` (multipart, autenticado), que valida
   magic bytes y límites (logo 5 MB; imagen 25 MB; video 100 MB) antes de
   escribir en R2. Si se sube desde el navegador directo a R2 en el futuro,
   configurar CORS.
5. Vigilar los 10 GB: los videos de Kling son los que más pesan.

Si ya subiste archivos con el endpoint privado, cambia `R2_PUBLIC_BASE_URL` y
vuelve a subir el logo/media desde la UI. Para conservar los objetos existentes,
actualiza las URLs guardadas (ejemplo; reemplaza las dos bases):

```sql
UPDATE "Brand"
SET "logoUrl" = replace("logoUrl", 'https://<cuenta>.r2.cloudflarestorage.com/postly-media', 'https://pub-xxxxxxxx.r2.dev')
WHERE "logoUrl" LIKE 'https://<cuenta>.r2.cloudflarestorage.com/postly-media%';

UPDATE "Publication"
SET "mediaUrl" = replace("mediaUrl", 'https://<cuenta>.r2.cloudflarestorage.com/postly-media', 'https://pub-xxxxxxxx.r2.dev')
WHERE "mediaUrl" LIKE 'https://<cuenta>.r2.cloudflarestorage.com/postly-media%';
```

## 9. n8n en Oracle Cloud Always Free

Variables mínimas para n8n:

```env
N8N_HOST=<host>
N8N_PORT=5678
N8N_PROTOCOL=https
WEBHOOK_URL=https://<host>/
N8N_EDITOR_BASE_URL=https://<host>/
N8N_ENCRYPTION_KEY=<secreto estable>
N8N_SECURE_COOKIE=true
N8N_PROXY_HOPS=1
N8N_DIAGNOSTICS_ENABLED=false
N8N_VERSION_NOTIFICATIONS_ENABLED=false
EXECUTIONS_DATA_PRUNE=true
DB_TYPE=postgresdb
DB_POSTGRESDB_HOST=<supabase-host>
DB_POSTGRESDB_PORT=5432
DB_POSTGRESDB_DATABASE=postgres
DB_POSTGRESDB_USER=postgres.<project-ref>
DB_POSTGRESDB_PASSWORD=<password>
DB_POSTGRESDB_SCHEMA=n8n
```

- Usar una base/esquema separado del API (`n8n`) o un segundo proyecto
  Supabase. No compartir tablas. Si se usa esquema, crearlo antes:
  `create schema if not exists n8n;`.
- `N8N_ENCRYPTION_KEY` debe quedar fija: si cambia, se pierden las
  credenciales cifradas de n8n.
- Importar los snapshots de `docs/n8n/`, configurar `Postly Dispatch API` y
  `Webhook Credential`, publicar y reiniciar.
- **Reemplazar el host en los workflows importados:** los snapshots apuntan al
  API local vía `http://host.docker.internal:3001` (solo válido con n8n en
  Docker en la misma máquina que el API). En Render/Oracle/VPS hay que
  sustituirlo por la URL pública del API (`https://<api>/api/v1/dispatch/...`
  y endpoints de métricas) en todos los nodos HTTP Request, o el claim, los
  reportes y la recolección de métricas quedarán contra un host inexistente.
- En Render, agregar `PORT=5678` o dejar que Render detecte el puerto; el
  servicio debe escuchar en `0.0.0.0`.
- Actualizar `N8N_DISPATCH_WEBHOOK_URL` del API con la URL pública de n8n.
- Si n8n está en Render free, recordar §4: el cron no es fiable.

## 10. Configuración de OAuth con estos hosts

- `META_OAUTH_REDIRECT_URI` debe ser **exactamente** la URL del API:
  `https://<api>.onrender.com/api/connected-accounts/meta/oauth/callback`.
- `WEB_APP_URL` debe ser la URL del Worker:
  `https://<worker>.workers.dev` (o el dominio propio).
- Registrar el redirect exacto en la app de Meta; en Live debe ser HTTPS.
- El callback del API redirige al Worker; el Worker hace el proxy `/api`, así
  que la sesión y el selector de página funcionan con cookies del mismo
  origen.
- `WEB_ORIGIN` del API también debe incluir la URL del Worker.
- LinkedIn: `LINKEDIN_OAUTH_REDIRECT_URI` debe ser exactamente
  `https://<api>.onrender.com/api/connected-accounts/linkedin/oauth/callback`
  (HTTPS siempre; en local solo vía túnel) y registrado así en la app de
  LinkedIn, con `w_organization_social` + `rw_organization_admin` aprobados.
  Sin `LINKEDIN_CLIENT_ID`/`LINKEDIN_CLIENT_SECRET` el endpoint responde 503
  `LINKEDIN_OAUTH_NOT_CONFIGURED`. Ojo: la conexión OAuth está lista, pero
  n8n aún no publica en LinkedIn (ver `docs/n8n.md` §9.1).

## 11. Checklist antes de la sustentación

- [ ] `GET https://<api>.onrender.com/api` responde 200.
- [ ] Migraciones aplicadas: `RUN_MIGRATIONS_ON_START=true` o comando manual
      ejecutado antes del deploy.
- [ ] Login y `/api/analytics/summary` funcionan a través del Worker.
- [ ] Worker `postly-web` desplegado; `API_ORIGIN` apunta al API correcto.
- [ ] `WEB_ORIGIN` y `WEB_APP_URL` de Render actualizados con la URL del Worker.
- [ ] Cold start del API probado (dejar 15 min sin tráfico y entrar).
- [ ] OAuth de Meta configurado (si aplica) con redirect HTTPS.
- [ ] OAuth de LinkedIn configurado (si aplica): `LINKEDIN_CLIENT_ID`,
      `LINKEDIN_CLIENT_SECRET` y redirect HTTPS exacto en Render.
- [ ] Workflows de n8n importados con el host del API ya reemplazado
      (nada de `host.docker.internal` fuera de local).
- [x] n8n desplegado en Oracle Cloud Always Free, despierto y con
      `publish-now` funcionando.
- [ ] `Collect Metrics` y Analytics con datos de demo.
- [ ] R2 público y `R2_PUBLIC_BASE_URL` correcto.
- [ ] Supabase con actividad y exportación/backup manual.
- [ ] Secretos solo en Render/Cloudflare/Supabase, nunca en git.
- [ ] Revisar horas/bandwidth de Render y almacenamiento de R2 antes de la
      demo.

## 12. Pendientes conocidos

- Configurar backups/exportación de Supabase (free no los incluye).
- Evaluar límites de CPU del Worker con las vistas reales.
- Los planes free no son producción: no usar esta configuración para datos
  definitivos ni para usuarios externos.
