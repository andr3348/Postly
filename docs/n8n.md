# n8n — Publicación programada y recolección de métricas

> Estado: dos workflows activos en el n8n local (`http://localhost:5678`):
> `Post Content` (cron cada minuto + webhook) y `Collect Metrics` (cron cada
> 6 horas). El backend es la fuente de verdad de la cola; n8n solo reclama,
> publica, reporta y recolecta métricas.
> Snapshots importables: [`n8n/post-content.workflow.json`](./n8n/post-content.workflow.json)
> y [`n8n/collect-metrics.workflow.json`](./n8n/collect-metrics.workflow.json).
> Son solo para importación manual; el backend no los lee en runtime.

## 1. Contrato con el backend

```text
POST /api/v1/dispatch/claim
  header: x-api-key: <N8N_API_KEY>
  → 200 {
      publication: { id, ..., dispatchAttemptId },
      targets: [{ target, credentials, caption }]
    }

POST /api/v1/dispatch/targets/:targetId/report
  header: x-api-key: <N8N_API_KEY>
  body: {
    dispatchAttemptId: string,          // el del claim vigente
    status: "SUCCESS" | "FAILED",
    stage: "MEDIA_PREPARATION" | "PUBLISH",    // obligatorio en FAILED; opcional en SUCCESS
    externalPostId?: string,            // obligatorio en SUCCESS
    externalPostUrl?: string,
    errorMessage?: string,              // obligatorio en FAILED (o error)
    error?: {                           // recomendado: error crudo de Meta
      code?, subcode?, message?, type?,
      isTransient?, httpStatus?, traceId?, retryAfterSeconds?
    },
    metrics?: { impressions?, likes?, comments?, shares?, clicks? }
  }

GET /api/v1/dispatch/metrics-targets?limit=50
  header: x-api-key: <N8N_API_KEY>
  → 200 {
      targets: [{
        target, credentials,
        lastCapturedAt: string | null
      }]
    }

POST /api/v1/dispatch/targets/:targetId/metrics
  header: x-api-key: <N8N_API_KEY>
  body: { impressions?, likes?, comments?, shares?, clicks? }  // ≥1 métrica
  → 201 TargetMetric
```

- Un claim vacío responde `200` con `{ publication: null, targets: [] }`; el
  workflow termina sin publicar.
- Si la publicación vencida más antigua tiene un canal sin cuenta conectada,
  el claim responde `400` (`MissingConnectedAccountError`) sin reclamar nada.
  Como cada ciclo vuelve a tomar la misma pieza primero, ese `400` bloquea a
  las siguientes vencidas hasta conectar la cuenta o quitarle el target: en
  la práctica, no agendar destinos sin cuenta (los workflows actuales solo
  publican en Facebook/Instagram).
- El claim marca la publicación como `PROCESSING` con un lease de 15 minutos y
  genera un `dispatchAttemptId` nuevo. **Todos los reportes deben enviar ese
  mismo id**; uno de un intento anterior responde `409` y no toca la
  publicación. Un reintento manual genera un intento nuevo.
- Si n8n muere, el watchdog del backend reencola o cierra la publicación. Un
  reporte duplicado con el mismo estado es idempotente; con otro estado
  responde `409` para no sobrescribir un resultado ya confirmado.
- Cada target del claim ya trae `target.platform`, `target.format`
  (`FEED | REEL`), `target.id`, `credentials` descifradas y `caption`: el
  texto único que publican las APIs actuales, ya compuesto por el backend
  (título + línea en blanco + descripción; sin título es `copy` intacto). El
  workflow **debe reportar todos los targets**, incluso cuando uno falle.
- `caption` es aditivo: un workflow que aún lea `publication.copy` sigue
  funcionando; para publicar el título basta usar `target.caption` en las
  expresiones que arman `caption`/`description`.
- Las credenciales quedan congeladas en el claim: si se cambia la cuenta o el
  token, hay que volver a reclamar (o esperar al siguiente ciclo).
- `metrics` en el reporte sigue existiendo por compatibilidad, pero el workflow
  de publicación **no lo envía**: las métricas crecen con el tiempo y las
  recolecta el workflow periódico §8. `metrics-targets` solo devuelve targets
  `SUCCESS` de Facebook/Instagram con `externalPostId`, publicados en los
  últimos 30 días y sin un snapshot en las últimas 6 horas. No reserva nada:
  leer insights es idempotente, así que repetir la llamada puede devolver el
  mismo target hasta que se registre su snapshot.

## 2. Disparadores

| Disparador | Workflow | Ruta | Uso |
| --- | --- | --- | --- |
| Schedule | `Post Content` | cada 1 minuto | Red de seguridad; publica lo que esté vencido. |
| Webhook | `Post Content` | `POST /webhook/publish-now` | Solo despierta el flujo tras un “publicar ahora”. |
| Schedule | `Collect Metrics` | cada 6 horas | Refresca los insights de los targets publicados. |

El webhook:

- Usa Header Auth con `x-webhook-secret` = `INTERNAL_WEBHOOK_SECRET` en la
  credencial `Webhook Credential`. No usa `Nest.js Backend` (esa credencial ya
  no existe en n8n).
- No lleva body y responde de inmediato (`Respond Immediately`).
- No publica por sí mismo: después del disparo se ejecuta el mismo
  `POST /dispatch/claim`.
- En desarrollo, la URL de prueba es `/webhook-test/publish-now`; en producción
  (workflow activo) es `/webhook/publish-now`. El API debe apuntar a la URL de
  producción en `N8N_DISPATCH_WEBHOOK_URL`.

## 3. Ramas de publicación

Después del claim, el workflow normaliza la respuesta, hace `Split Out` de
`targets` y ramifica con `platform + format + mediaType`:

- El snapshot ya trae el nodo `Split Out` configurado así: campo a dividir
  `targets`, `include: allOtherFields` y
  `options.destinationFieldName = "targets"`, de modo que cada item conserva
  `publication` y agrega `targets: { target, credentials, caption }`. Si se
  reconstruye el flujo a mano, hay que replicar esa configuración o cambiar
  las expresiones de las ramas a `$json.target.*`/`$json.credentials.*`.
- El `dispatchAttemptId` vive en la publicación del claim, no en cada target.
  Los nodos de reporte lo leen del item ya dividido, p. ej.
  `$('Split Out').item.json.publication.dispatchAttemptId`. Ojo al copiar
  ejemplos viejos: el nodo del claim en el snapshot se llama `HTTP Request`
  (no `Claim`) y responde con `fullResponse`, así que su cuerpo llega en
  `item.json.body.publication`; quien lea el claim directamente debe desenvolver
  `body` primero.

| Rama | Condición | Llamada |
| --- | --- | --- |
| Facebook Feed imagen | `FACEBOOK`, `FEED`, `IMAGE` | `POST /{page-id}/photos` (`url`, `caption`) |
| Facebook Feed video | `FACEBOOK`, `FEED`, `VIDEO` | `POST /{page-id}/videos` (`file_url`, `description`) |
| Facebook Reel | `FACEBOOK`, `REEL` | `video_reels` start → upload al `upload_url` con header `file_url` → finish (`video_state=PUBLISHED`) |
| Instagram Feed imagen | `INSTAGRAM`, `FEED`, `IMAGE` | `POST /{ig-id}/media` (`image_url`) → polling de estado (5 s × hasta 20) → `media_publish` |
| Instagram Feed video | `INSTAGRAM`, `FEED`, `VIDEO` | `POST /{ig-id}/media` (`media_type=REELS`, `share_to_feed=true`) → polling → `media_publish` |
| Instagram Reel | `INSTAGRAM`, `REEL` | `POST /{ig-id}/media` (`media_type=REELS`, `share_to_feed=true`) → polling → `media_publish` |

Todas las ramas que aceptan texto publican `target.caption` (título +
descripción ya fusionados por el backend); la tabla lista el argumento de cada
API (`caption`/`description`).

> LinkedIn no tiene rama en este workflow: el dashboard puede conectar la
> página por OAuth, pero la publicación en LinkedIn queda fuera de esta fase.
> El claim sí entrega la credencial y el `caption`; al no reportarse, el
> watchdog cierra el target como `FAILED`.

Notas de Meta (Graph API `v25.0`):

- Facebook Reels solo se publican en Pages y requieren un video vertical
  9:16 (mínimo 540×960). Un video 16:9 puede funcionar como Feed, no como Reel.
- El upload de Reels acepta una URL pública en el header `file_url` de
  `rupload.facebook.com`; no se sube el binario por n8n.
- Instagram exige crear el contenedor, esperar `status_code=FINISHED` y recién
  entonces llamar a `media_publish`. Hay dos bucles de polling en el workflow:
  el de video espera 15 s hasta 20 intentos (5 minutos) y el de imagen espera
  5 s hasta 20 intentos; si expira, reporta el target como `FAILED`.
- Meta ya no acepta `media_type=VIDEO` para videos de Instagram. Feed y Reel se
  crean con `media_type=REELS` y ambos usan `share_to_feed=true` para que
  aparezcan en el feed y en la pestaña Reels. La distinción `FEED`/`REEL` se
  conserva en la base y en la UI (y sí cambia el flujo de Facebook), pero en
  Instagram no altera la visibilidad del feed. Los videos deben cumplir las
  especificaciones de Reels (hasta 15 min; 9:16 recomendado).
- Facebook procesa el video de forma asíncrona: el reporte `SUCCESS` significa
  que la carga/publicación fue aceptada, no que el procesamiento terminó.

## 4. Reporte, fallos y reintento

Cada rama termina en un nodo de reporte:

- Éxito: `status=SUCCESS` + `externalPostId` (el `post_id` de una foto de
  Facebook, o el `id` del video/Reel/medio de Instagram) y `externalPostUrl`.
  Facebook lo obtiene con `permalink_url` y, si esa consulta falla, lo
  construye desde `post_id`/`id`; Instagram lo obtiene con `permalink` después
  de `media_publish` y, si falla, reporta el éxito sin URL (la publicación ya
  existe; no se debe convertir en fallo). En fotos de Facebook se reporta
  `post_id` (no el id interno de la foto) porque es el identificador que acepta
  `/insights` en la recolección de métricas.
- El backend valida que, si viene `externalPostUrl`, sea HTTPS de la red del
  canal (`isExternalPostUrlForPlatform`); el dashboard la enlaza desde el
  navegador («Ver en …», pestaña nueva) como verificación humana del post.
  Un `SUCCESS` de Instagram sin URL se muestra «sin enlace disponible» y uno
  de Facebook puede derivar el permalink desde el `externalPostId`.
- Error: `status=FAILED` + `stage` + `errorMessage` (mensaje de Graph o
  timeout) y, si se puede, `error` estructurado. El backend clasifica el fallo:
  causa, acción sugerida, código/subcódigo y si es seguro reintentar.
- El backend recalcula la publicación cuando ya no quedan targets `PENDING`:
  todo éxito → `PUBLISHED`; mezcla → `PARTIAL`; todo fallo → `FAILED`.

`stage` no es decorativo: define si un error es seguro de reintentar.

- `MEDIA_PREPARATION`: creación del contenedor de Instagram, polling de
  `status_code`, upload de Reels o cualquier paso **antes** del publish final.
  Un timeout/5xx aquí no creó el post; puede ser reintentable.
- `PUBLISH`: llamada final que crea el post (`media_publish`, `/photos`,
  `/videos`, finish de Reel). Un timeout/5xx **sin código de Meta** aquí es
  `UNKNOWN_OUTCOME`: el post pudo crearse y la UI no ofrece reintento. El
  usuario debe revisar la red social.
- Los errores 4xx con código de Meta se clasifican por subcódigo → código →
  HTTP/`is_transient`. Un 4xx desconocido se considera rechazo seguro (no creó
  post) y permite reintento; auth, permisos, contenido inválido y cuenta
  bloqueada no lo permiten.

Ejemplo de mapeo del error crudo de Graph en el nodo de reporte:

```json
{
  "dispatchAttemptId": "{{ $('Split Out').item.json.publication.dispatchAttemptId }}",
  "status": "FAILED",
  "stage": "PUBLISH",
  "errorMessage": "{{ $json.error.message }}",
  "error": {
    "code": "{{ $json.error.code }}",
    "subcode": "{{ $json.error.error_subcode }}",
    "message": "{{ $json.error.message }}",
    "type": "{{ $json.error.type }}",
    "isTransient": "{{ $json.error.is_transient }}",
    "traceId": "{{ $json.error.fbtrace_id }}"
  }
}
```

### Reintento manual desde el dashboard

`POST /api/publications/:id/retry` (solo ADMIN, `202`) con
`{ platforms: ["FACEBOOK" | "INSTAGRAM"] }`:

- Solo acepta publicaciones `PARTIAL` o `FAILED`.
- Es todo-o-nada: todos los canales pedidos deben estar `FAILED`, con fallo
  clasificado como seguro (reintentable) y menos de 3 reintentos manuales.
  Si uno solo no cumple, la petición entera se rechaza (`409`, o `404` si el
  canal no existe) y ningún target se reinicia.
- Si pasa la validación, pone únicamente esos targets en `PENDING`, limpia su
  error/`failure`, incrementa su `retryCount`, deja la publicación en
  `SCHEDULED` y limpia el `dispatchAttemptId`. Los targets que ya salieron
  bien no se tocan.
- Reutiliza la aprobación original: no pide re-aprobación ni cambia
  `approvedBy`/`approvedAt`.
- Despierta a n8n con el mismo webhook de “publicar ahora”; el cron de 1 minuto
  es la garantía si el webhook falla. n8n reclama solo los targets `PENDING`.
- LinkedIn/TikTok no tienen reintento en esta fase. Un fallo no reintentable
  muestra la causa y la acción, pero no botón.

## 5. Operación

1. Importar/editar los dos workflows en n8n y activarlos. Los snapshots
   saneados y las instrucciones de importación están en
   [`n8n/post-content.workflow.json`](./n8n/post-content.workflow.json),
   [`n8n/collect-metrics.workflow.json`](./n8n/collect-metrics.workflow.json)
   y [`n8n/README.md`](./n8n/README.md).
2. Configurar el webhook con Header Auth (`x-webhook-secret`) y respuesta
   inmediata.
3. Configurar la API key del backend como credencial Header Auth
   (`x-api-key`) para el claim, los reportes y la recolección; no como texto
   fijo en un nodo. Si estuvo hardcodeada, rotarla y actualizar `N8N_API_KEY` en
   el API y en n8n.
4. Verificar `N8N_DISPATCH_WEBHOOK_URL` en `apps/api/.env`:
   `http://localhost:5678/webhook/publish-now`.
5. Reiniciar el API después de cambiar el `.env`.
6. Probar el disparo inmediato solo con una publicación de prueba. Para pruebas
   de contrato/backend, **pausar los workflows en n8n** para que los crons no
   publiquen ni midan de verdad; el backend permite simular claim/report y
   métricas con la API key.
7. Mantener el cron de publicación en **cada 1 minuto**; también es el barrido
   perezoso de leases vencidos. El de métricas va **cada 6 horas**: el backend
   excluye los targets con un snapshot más reciente que esa ventana y deja de
   consultar posts con más de 30 días.

El workflow no guarda secretos en el repositorio: la API key y el secreto del
webhook viven en las credenciales de n8n y en el `.env` local.

**Requisitos de Meta para que el workflow publique**

- El Page token del claim viene del OAuth del dashboard (o de un token manual
  verificado). Facebook e Instagram comparten el mismo token; si la cuenta
  está `EXPIRED`, hay que reconectar Facebook antes de reintentar.
- La Page debe tener tareas `MANAGE`/`CREATE_CONTENT` (o `PROFILE_PLUS_*`) y
  una cuenta de Instagram profesional vinculada. Si el rol viene de Business
  Manager, Meta exige además `ads_read` o `ads_management` para IG.
- PPA (*Page Publishing Authorization*) y 2FA pueden bloquear la publicación
  aunque el token sea válido.
- Si en la app de Meta se activa **Require App Secret**, n8n debe enviar
  `appsecret_proof` (HMAC-SHA256 del token con el App Secret) en cada llamada
  a Graph. La API no lo implementa; la opción recomendada es dejar esa
  configuración desactivada. Ver `docs/backend.md` §6.

## 6. Diagnóstico

- Las ejecuciones del webhook de producción aparecen en **Executions** con
  `mode=webhook`; no se ven con "Listen for test event" (esa URL es
  `/webhook-test/...`).
- `POST /webhook/publish-now` responde `200 Workflow was started`; el endpoint
  del API responde `202` aunque el webhook falle (el cron es la garantía).
- El cron de 1 minuto aparece como ejecución programada; un claim vacío termina
  sin publicar y no es un error.
- Para verificar una publicación: revisar `targets[].target.format` en el claim,
  el reporte de cada target y el `externalPostId`/permalink en la red.
- Un reporte con `dispatchAttemptId` viejo responde `409`; volver a reclamar
  antes de reportar. Un `409` por target ya reportado significa que n8n está
  duplicando un reporte con otro estado: no reintentar el POST.
- Si la UI muestra `Estado desconocido` (`UNKNOWN_OUTCOME`), revisar la red
  social antes de crear otra publicación: el post pudo haberse creado aunque
  n8n haya visto un timeout.
- n8n distingue **draft** y versión publicada: tras editar/importar hay que
  publicar y reiniciar; una edición en el editor no cambia el workflow activo
  hasta ese paso.
- `GET /api/v1/dispatch/metrics-targets` vacío justo después de publicar es
  normal si el snapshot ya se registró o si el post tiene más de 30 días. Las
  métricas no llegan en el reporte de publicación: las agrega
  `Collect Metrics` cada 6 horas.
- Si `Collect Metrics` falla para una marca, revisar que Facebook/Instagram
  sigan `CONNECTED` y que el token sea descifrable. El claim de métricas omite
  esa marca y registra el error en el log de n8n; las demás siguen procesándose.
- Un target con `externalPostId` incorrecto no devuelve insights. En Facebook
  feed imagen debe ser el `post_id` (`<page>_<photo>`), no el id de la foto.
- Para comprobar que Analytics cambió: consultar el historial del target
  (`GET /publications/:id/targets/:platform/metrics`) y luego
  `GET /analytics/summary?brandId=...`. El resumen usa solo el último snapshot
  de cada destino.
- Un post de Instagram ya publicado no puede cambiarse a `share_to_feed=true`
  por API; si se creó como Reel-only, hay que borrarlo y volver a publicarlo.

## 7. Cambios aplicados al workflow local (`Post Content`)

El workflow local ya refleja este contrato:

- **Credencial Header Auth** `Postly Dispatch API` (`x-api-key`): el claim y
  todos los reportes la referencian; la API key ya no está escrita en el JSON
  del workflow y se rotó la clave anterior.
- **Credencial Header Auth del Webhook** `Webhook Credential`
  (`x-webhook-secret`): reemplaza la referencia a `Nest.js Backend`, que ya no
  existía en n8n. Su valor coincide con `INTERNAL_WEBHOOK_SECRET`.
- **`Split Out`** con `options.destinationFieldName = "targets"`, de modo que
  cada item conserva `publication` y agrega
  `targets: { target, credentials, caption }`.
- **Texto publicado**: las ramas de Facebook/Instagram usan
  `targets.caption`, no `publication.copy`. El backend ya fusionó título +
  descripción; n8n no compone texto.
- **Identificador de Facebook feed imagen**: `FB Report OK` reporta
  `post_id ?? id` y construye el permalink desde `post_id`. El id interno de la
  foto no sirve para consultar insights después.
- **Reportes con body JSON** y `dispatchAttemptId`:
  - `FB Report OK`, `IG Report OK` y `FB Reel Report OK` leen el intento con
    `$('Split Out').item.json.publication.dispatchAttemptId`.
  - `FB Report FAIL Media`, `FB Report FAIL Publish`, `IG Report FAIL Media` e
    `IG Report FAIL Publish` envían `stage`, `errorMessage` y `error`
    estructurado; los dos últimos son las ramas `PUBLISH` de los nodos
    originales `FB Report FAIL` e `IG Report FAIL`.
- **URLs de publicación**: `FB Permalink` (después de `FB Publish`/`FB Feed
  Video`) consulta `permalink_url`; `IG Permalink` (después de `IG Publish`)
  consulta `permalink`. Ambos usan `onError=continueErrorOutput`, timeout de
  10 s y reintentos, y sus dos salidas van al reporte de éxito, para que un
  fallo al leer la URL no convierta en fallo una publicación ya aceptada por
  Meta. `FB Report OK` e `IG Report OK` envían el `externalPostUrl` resultante.
  Un fallo de estos nodos no se reporta como fallo de publicación: solo omite
  la URL (Instagram) o usa la construida (Facebook).
- **Polling de imagen de Instagram**: nodos `IG Image Init`, `IG Image Wait`,
  `IG Image Check`, `IG Image Status`, `IG Image Ready?` e `IG Image Failed?`.
  Es el espejo del bucle de video pero con espera de 5 s (hasta 20 intentos)
  antes de `media_publish`; si agota los intentos o el contenedor termina en
  `ERROR`/`EXPIRED`, reporta `FAILED` con `stage=MEDIA_PREPARATION`.
- **Normalizadores** (nodos `Code`): `FB Media Failure`, `FB Publish Failure`,
  `IG Media Failure` e `IG Publish Failure`. Extraen recursivamente el error de
  Graph desde `details.body.error` (HTTP Request v4.5) o desde
  `error.message`/`error.response.data` (v4.2; el body de Meta llega
  serializado dentro del mensaje, p. ej. `400 - "{\"error\":{...}}"`), y emiten
  solo campos no nulos (`code`, `subcode`, `message`, `type`, `isTransient`,
  `httpStatus`, `traceId`, `retryAfterSeconds`).

Mapeo de `stage`:

| Nodo que falla | Stage |
| --- | --- |
| `FB Reel Start`, `FB Reel Upload` | `MEDIA_PREPARATION` |
| `IG Container`, `IG Feed Video Container`, `IG Reel Container`, `IG Video Check`, `IG Video Failed?`, `IG Image Check`, `IG Image Failed?` | `MEDIA_PREPARATION` |
| `FB Publish`, `FB Feed Video`, `FB Reel Finish`, `IG Publish` | `PUBLISH` |

El **snapshot versionado** (`docs/n8n/post-content.workflow.json`) tiene hoy
**41 nodos** y viaja con `active: false` a propósito: es un artefacto de
importación (§5), y al importarlo hay que activarlo en la instancia. Incluye
el bucle de polling de imagen de Instagram descrito arriba, además del de
video. La verificación contra un mock local de Graph del 25/10/2026 (webhook
`200`, foto de Facebook publicada con la caption `Título\n\nDescripción` y
reportada `externalPostId=page-mock-1_fb_photo_1`, Instagram `ig_media_3`,
claims vacíos sin error) se hizo sobre la versión entonces activa en la
instancia local, de 35 nodos y previa al bucle de imagen: tras importar el
snapshot vigente, conviene repetir esa comprobación de punta a punta.

## 8. Workflow `Collect Metrics`

Snapshot: [`n8n/collect-metrics.workflow.json`](./n8n/collect-metrics.workflow.json)
(14 nodos). Recolecta insights **después** de publicar; no forma parte del
reporte de éxito porque las métricas crecen con el tiempo.

### 8.1 Flujo

1. `Schedule Trigger` cada 6 horas.
2. `GET /api/v1/dispatch/metrics-targets?limit=50` con `x-api-key`.
3. `Split Out` de `targets` y `Switch` por `targets.target.platform`.
4. Facebook: `GET /{post-id}/insights` +
   `GET /{post-id}?fields=likes.summary(true).limit(0),comments.summary(true).limit(0),shares`.
   Instagram: `GET /{media-id}/insights`.
5. Un nodo `Code` normaliza y descarta el item si Graph devolvió error (el
   workflow sigue con los demás targets).
6. `POST /api/v1/dispatch/targets/:targetId/metrics` con el snapshot plano.

Si el backend no devuelve targets, termina sin escribir nada. No hay lease ni
reserva: el backend excluye los targets medidos en las últimas 6 horas, así que
dos ejecuciones simultáneas pueden repetir la lectura, pero no publican nada.

### 8.2 Mapeo de métricas

| Destino | Graph | Campo backend |
| --- | --- | --- |
| Facebook imagen/video/Reel | `post_media_view` (fallback `post_total_media_view_unique`) | `impressions` |
| Facebook (todas las ramas) | `likes.summary.total_count`, `comments.summary.total_count`, `shares.count` | `likes`, `comments`, `shares` |
| Facebook (todas las ramas) | `post_clicks` | `clicks` |
| Instagram | `views`, `likes`, `comments`, `shares` | `impressions`, `likes`, `comments`, `shares` |
| Instagram | — | `clicks = 0` |

`v25.0` usa `post_media_view`/`post_total_media_view_unique` porque las
métricas clásicas de impresiones de página están en deprecación. El backend
guarda `views` en `impressions` para que Analytics tenga una sola columna.

### 8.3 Reglas y errores

- Solo targets `SUCCESS` de Facebook/Instagram, con `externalPostId`, publicados
  en los últimos 30 días.
- El token de la Page debe incluir `instagram_manage_insights`. Sin ese permiso
  Graph rechaza las insights de IG y no se guarda ningún snapshot de Instagram;
  Analytics solo muestra los canales que tienen al menos una métrica. Tras
  habilitarlo en Meta, reconecta Facebook (sincroniza el token de Instagram) y
  espera el siguiente ciclo.
- Se refresca un target como máximo cada 6 horas (`METRICS_REFRESH_HOURS`).
- El endpoint de registro exige al menos una métrica y un target `SUCCESS`;
  target inexistente → 404, no publicado → 400.
- Si una marca no tiene cuenta conectada o el token no se puede descifrar, el
  claim la omite y lo registra en el log; las demás marcas siguen.
- Si Graph devuelve error para un target, el `Code` lo descarta; el próximo
  ciclo lo reintenta. No se guardan ceros inventados.
- El 25/10/2026 se verificó con el mock: Facebook
  `1200/42/7/3/11` e Instagram `2600/95/14/6/0` (impresiones, likes,
  comentarios, shares, clicks), y el historial y `GET /analytics/summary`
  reflejaron los snapshots.

## 9. Pendientes para cerrar n8n

n8n cumple hoy el alcance **Facebook/Instagram**. No genera contenido (eso es
responsabilidad de Gemini/fal.ai y del backend): lo que falta es ampliar la
publicación y las métricas a las redes restantes y llevar la automatización a
producción con operación real. Mientras estos puntos sigan abiertos, el Obj. 5
del README queda pendiente.

### 9.1 LinkedIn y TikTok

- [ ] Agregar ramas de publicación en `Post Content`, con los formatos y
      límites que permita cada API (texto/imagen/video).
- [ ] Extender la recolección de métricas: `Switch` del workflow, mapeo de
      insights y filtros de `findDueTargets` (hoy solo FB/IG).
- [ ] Habilitar el reintento manual para sus targets fallidos; hoy el backend
      responde `UnsupportedRetryPlatformError`.
- [ ] Documentar credenciales, permisos y requisitos de revisión de cada red.

**Dependencia externa:** LinkedIn y TikTok exigen apps y permisos de
publicación aprobados; sin eso no se puede validar el flujo completo.

**Criterio de cierre:** publicar al menos un target de cada red, reportar
éxito/fallo correctamente y ver su snapshot reflejado en Analytics.

### 9.2 Validación con Meta real

- [ ] Ejecutar el flujo con una Page y una cuenta de Instagram profesional
      reales (no el mock), incluidos Feed/Reel e imagen/video.
- [ ] Verificar permisos de publicación, PPA/2FA y cuentas `EXPIRED`.
- [ ] Decidir si se exige `appsecret_proof`; si se activa en la app de Meta,
      implementarlo en los nodos HTTP (hoy la recomendación es desactivarlo).
- [ ] Probar tokens vencidos, rate limits, timeouts y el caso
      `UNKNOWN_OUTCOME` antes de confiar en el reintento.

**Criterio de cierre:** al menos una foto y un Reel publicados en Facebook e
Instagram reales, con URL/ID correctos y métricas recolectadas.

### 9.3 Despliegue en VPS

- [ ] Publicar n8n con dominio y HTTPS detrás de un reverse proxy; no exponer
      el puerto `5678` en claro.
- [ ] Definir `N8N_ENCRYPTION_KEY` estable, backups del volumen y una prueba
      de restauración.
- [ ] Configurar retención de ejecuciones y política de actualización de la
      imagen.
- [ ] Actualizar `N8N_DISPATCH_WEBHOOK_URL` y las credenciales de producción;
      activar ambos workflows y reiniciar n8n.

**Criterio de cierre:** publicación programada, publicación inmediata y
recolección de métricas funcionando en el VPS con las URLs públicas.

### 9.4 Operación y robustez

- [ ] Agregar un workflow de error de n8n que avise cuando falle una ejecución.
- [ ] Monitorear ejecuciones fallidas, claims vacíos y antigüedad de la cola.
- [ ] Documentar la rotación de `N8N_API_KEY` y `INTERNAL_WEBHOOK_SECRET`.
- [ ] Mantener una prueba de regresión de los snapshots importados contra el
      mock (hoy la verificación es manual).

**Criterio de cierre:** una falla de n8n genera una alerta accionable y existe
un runbook para diagnosticar y recuperar el servicio.

### 9.5 Hosting free para la muestra

Render free **no sirve** para los workflows programados: el servicio duerme a
los 15 min, no tiene disco persistente y comparte las 750 h del workspace con
el API. Si n8n duerme, los Schedule Trigger de publicación y métricas no
ejecutan. Opciones: n8n en Render paid, una VM always-free (Oracle Cloud) o
n8n local con Cloudflare Tunnel durante la demo. El detalle y la comparación
están en [`deployment.md`](./deployment.md) §4.
