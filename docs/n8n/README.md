# Workflows n8n: Post Content y Collect Metrics

Snapshots importables para que el equipo pueda revisar, importar y manipular
los dos workflows en n8n. Es documentación: el backend no lee estos archivos ni
los necesita para ejecutarse en producción.

- Contrato y operación: [`../n8n.md`](../n8n.md)
- Publicación: [`post-content.workflow.json`](./post-content.workflow.json)
  (35 nodos)
- Métricas: [`collect-metrics.workflow.json`](./collect-metrics.workflow.json)
  (14 nodos)

## Importación

1. En n8n, abrir **Workflows → Import from File** e importar
   `post-content.workflow.json` y `collect-metrics.workflow.json`.
2. Revisar los workflows antes de activarlos. Los exports se guardan con
   `active: false` para no activar nada por accidente.
3. Configurar las credenciales equivalentes en la instancia de destino:
   - `Postly Dispatch API`: Header Auth con header `x-api-key`; su valor debe
     coincidir con `N8N_API_KEY` del API. La usan el claim, los reportes y la
     recolección de métricas.
   - `Webhook Credential`: Header Auth con header `x-webhook-secret`; su valor
     debe coincidir con `INTERNAL_WEBHOOK_SECRET` del API. Solo la usa el
     webhook de `Post Content`.
4. Verificar `N8N_DISPATCH_WEBHOOK_URL` en el API. En local apunta a
   `http://localhost:5678/webhook/publish-now`; en producción debe apuntar al
   webhook equivalente.
5. Activar `Post Content` solo cuando las credenciales y la URL estén listas.
   Activar `Collect Metrics` cuando el backend ya tenga publicaciones
   `PUBLISHED`/`PARTIAL` con targets de Facebook o Instagram.
6. Tras importar o editar, publicar la versión y reiniciar n8n. Una edición en
   el editor no cambia el workflow activo hasta ese paso.

> Las URLs `http://host.docker.internal:3001/...` de los nodos HTTP son de
> desarrollo local (n8n en Docker). Antes de usarlos en producción hay que
> reemplazarlas por la URL real del API y revisar todos los nodos HTTP.

## Contenido de los exports

### Post Content

- `Schedule Trigger` cada 1 minuto.
- `Webhook` `POST /webhook/publish-now` para despertar el despacho inmediato.
- Ramas de Facebook e Instagram para `FEED`/`REEL` y `IMAGE`/`VIDEO`.
- Publica `targets.caption` (título + descripción ya compuestos por el backend).
- Reporte de éxito/fallo con `dispatchAttemptId` y `stage`.
- En Facebook feed imagen reporta `post_id` (no el id interno de la foto) para
  que la recolección de insights encuentre el post.
- Nodos de permalink posteriores al publish; sus fallos no convierten una
  publicación ya aceptada en fallo.

### Collect Metrics

- `Schedule Trigger` cada 6 horas.
- `GET /api/v1/dispatch/metrics-targets` para obtener los targets pendientes de
  refresco, con credenciales descifradas.
- Ramas para insights de Facebook e Instagram.
- `Code` normaliza la respuesta, descarta targets con error de Graph y envía
  `POST /api/v1/dispatch/targets/:targetId/metrics`.
- No publica ni reserva targets: solo escribe snapshots en `TargetMetric`.

Los JSON conservan las referencias de credenciales (`httpHeaderAuth`) por
nombre e ID, pero **no contienen sus valores**. Los IDs son referencias locales
de la instancia donde se exportó; al importar en otra instancia hay que
seleccionar la credencial equivalente si n8n no la encuentra.

## Actualización

Los workflows se editan en n8n, no directamente en estos JSON. Para actualizar
un snapshot:

1. Exportar el workflow desde n8n.
2. Conservar `name`, `nodes`, `connections`, `settings` y
   `meta.templateCredsSetupCompleted`.
3. Quitar metadatos de instancia (`id`, `versionId`, `instanceId`, fechas,
   contadores), `pinData`, `staticData` y datos de ejecuciones.
4. Mantener `active: false` y las referencias de credenciales.
5. Reemplazar el archivo correspondiente y actualizar la fecha del snapshot en
   este README.

## Seguridad

- No subir `.env`, `creds-meta.json`, la base de datos de n8n, logs ni
  ejecuciones.
- Las API keys y secretos viven en las credenciales de n8n y en el `.env`
  local; nunca en estos archivos.
- Este directorio es solo para importación manual. No agregar los JSON a
  `apps/api`, a `compose.yaml` ni a ningún proceso de arranque del backend.

## Snapshots

| Workflow | Nodos | Archivo |
| --- | --- | --- |
| `Post Content` | 35 | `post-content.workflow.json` |
| `Collect Metrics` | 14 | `collect-metrics.workflow.json` |

- Export: 25/10/2026
- Origen: n8n local (`http://localhost:5678`)
