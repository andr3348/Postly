# Guion de la demo en vivo — Postly (2:00)

**Va después de la lámina 23 (Conclusiones) y antes de Gracias (24).** El deck no tiene lámina de «Aplicativo»: al terminar la 23 digo «Ahora paso a la aplicación» y abro la pestaña ya preparada.
**Regla de oro:** no se genera nada en vivo. El borrador ya trae copy y media; en vivo se revisa, se aprueba, se publica y se muestra.

## Cronómetro (2:00 = 120 segundos)

| Tiempo | Acción en pantalla | Qué digo (quédate en esto) |
|---:|---|---|
| 0:00–0:15 | Pestaña 1: abro el borrador en **DRAFT** (copy + imagen ya generados) | «Este borrador ya nació con copy y media generados desde el perfil de la marca; generarlos en vivo tomaría más tiempo.» |
| 0:15–0:35 | Reviso copy, imagen y destino (Facebook o Instagram) | «Reviso el copy, la imagen y el destino: Facebook o Instagram según el formato.» |
| 0:35–0:50 | Clic en **Enviar a aprobación** → **`PENDING_APPROVAL`** | «Lo envío a aprobación: el estado cambia a PENDING_APPROVAL y queda bloqueado para edición.» |
| 0:50–1:15 | Pestaña 2 (ADMIN): bandeja de pendientes → abro la pieza → **Aprobar** con fecha y hora | «Entro como ADMIN: la bandeja lista las pendientes. Reviso y apruebo con fecha y hora; queda registrado quién y cuándo.» |
| 1:15–1:30 | La pieza pasa a **`SCHEDULED`** → clic en **Publicar ahora** | «La pieza está programada. Uso publicar ahora: se dispara el webhook y n8n la reclama con un claim atómico.» |
| 1:30–1:50 | Pestaña 4: abro la red social y muestro el **post publicado** | «El despacho publica y reporta. Este es el post publicado, con su enlace.» |
| 1:50–2:00 | Vuelvo a Postly: estado **`PUBLISHED`** (y/o Analytics) | «El estado cierra como PUBLISHED; si un destino fallara, queda PARTIAL y se gestiona en el panel. Las métricas alimentan la próxima pieza.» |

Recorrido que deben ver: **`DRAFT` → `PENDING_APPROVAL` → `SCHEDULED` → `PUBLISHED`** (y `PROCESSING` si se alcanza a ver, con el lease de 15 minutos).

## Antes de abrir la boca (T-10 a T-5 minutos)

- [ ] Render despierto: abrir la app y navegar 1–2 pantallas.
- [ ] Pestañas en orden: **1** borrador DRAFT · **2** bandeja ADMIN · **3** Analytics · **4** el post en Facebook/Instagram.
- [ ] Cuentas en **`CONNECTED`** (no `EXPIRED`); workflow `Post Content` activo y cron corriendo.
- [ ] Zoom 110–125 %, notificaciones silenciadas, proyector probado.
- [ ] Video de respaldo (2:00) y capturas a un clic.

## Qué NO hacer en vivo

- Generar texto, imagen o video con IA (tarda y gasta créditos).
- Reconectar cuentas por OAuth.
- Usar LinkedIn o TikTok como destino (hoy solo Facebook e Instagram).
- Correr migraciones, abrir la terminal, mostrar claves o `.env`.

## Plan B y Plan C

- **Plan B:** reproducir el **video de 2:00** y narrarlo con estas mismas frases.
- **Plan C:** recorrer las **5 capturas** en orden (borrador, envío, aprobación, publicación, PUBLISHED/Analytics).
- **Si n8n no publica en la ventana:** no insistir más de ~20 s; mostrar captura/video y seguir. El cron corre cada minuto y el lease de 15 min reencola o cierra la pieza abandonada.
- **Si una cuenta está `EXPIRED`:** avisar que se reconecta desde *Cuentas conectadas* y pasar al plan B.

> Guía completa (checklists, preparación, oratoria y preguntas): `docs/defensa/guia-exposicion.md`.
> Guion hablado de los 12 min: `docs/defensa/guion-exposicion.md`.
