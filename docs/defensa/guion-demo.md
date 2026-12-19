# Guion de demo en vivo — Postly (1:40)

La lámina 12 ("Aplicativo") consume **0:20** de transición presentando el flujo en 4 pasos (*Generar → Aprobar → Despachar → Analizar*). La demo en vivo que sigue dura **1:40 exactos**. Recorrido único: abrir un borrador ya generado, enviarlo a aprobación, aprobarlo como ADMIN, publicar ahora, abrir el enlace en la red y cerrar en Analytics. Nada de generación con IA en vivo ni de OAuth.

## Cronometraje por segmentos (1:40 = 100 segundos)

| Tiempo | Acción en pantalla | Qué digo (frase) |
|---|---|---|
| 0:00–0:15 | Lista de publicaciones: abro un borrador en estado DRAFT que ya trae copy y media | «Este borrador ya nació con texto y media generados desde el perfil de la marca. Ningún paso manual entre herramientas.» |
| 0:15–0:30 | Revisión rápida del borrador: copy, imagen y canal destino (Facebook o Instagram) | «Reviso el copy y confirmo el destino. Sin imagen en R2, este borrador ni siquiera existiría.» |
| 0:30–0:45 | Clic en *Enviar a aprobación* → la pieza pasa a PENDING_APPROVAL | «Lo envío a revisión: desde aquí solo el ADMIN puede moverlo.» |
| 0:45–1:00 | Cambio a la bandeja del ADMIN y clic en *Aprobar* con fecha/hora (o *Publicar ahora*) | «Como ADMIN apruebo y programo: queda registrado quién, cuándo y a qué hora.» |
| 1:00–1:15 | La pieza pasa a SCHEDULED; disparo *Publicar ahora* (webhook a n8n) | «Esto despierta a n8n, que reclama la pieza y publica en el canal.» |
| 1:15–1:30 | Abro la publicación en la red social (pestaña ya abierta) y muestro el post real | «Y ya está publicada, con su enlace. El estado se cierra solo: PUBLISHED.» |
| 1:30–1:40 | Vista de Analytics de la pieza o del tablero | «Cierro donde empieza el ciclo siguiente: las métricas alimentan la próxima pieza. Gracias.» |

Regla de oro del recorrido: **no se genera nada en vivo**. El copy y la media se generan antes (ver preparación); en vivo solo se revisa, se aprueba y se publica, que es exactamente el cuello de botella que el proyecto elimina.

## Qué dejar preparado antes

- Sesión iniciada como MARKETING en una pestaña y como ADMIN en otra (o navegador privado), con la sesión verificada minutos antes.
- Un borrador DRAFT ya generado (copy + media en R2) con marca, canal (Facebook o Instagram) y formato correctos, dejado en la pantalla de revisión.
- Cuentas conectadas y verificadas: Facebook/Instagram con token vigente (revisar en *Cuentas conectadas*), sin depender de ningún OAuth en vivo.
- Pestañas abiertas y en orden: Postly (borrador), bandeja de aprobación ADMIN, la red social con el perfil ya abierto, y Analytics.
- Zoom del navegador al 110–125 % para que copy y botones se lean desde el fondo.
- El workflow de n8n activo y el cron de despacho corriendo (cada minuto); reloj del equipo sincronizado.
- Volumen y notificaciones del sistema en silencio; pantalla compartida o proyector probados a la resolución de la sala.

## Qué NO mostrar en vivo (y por qué)

- **Generación de texto con Gemini ni de imagen/video con fal.ai**: tardan, dependen de créditos y de red, y no aportan nada que el borrador ya generado no demuestre.
- **El flujo OAuth de conectar cuentas**: es lento, interactivo con Meta y puede pedir permisos o verificaciones imprevistas.
- **Configuración de IA, claves o secretos**: además de lento, no se exhiben credenciales ante el jurado.
- **LinkedIn o TikTok**: fuera del despacho automático en esta fase; mencionarlos solo si preguntan (ver apéndice A7).

## Plan B si algo falla

1. **Video grabado de 2 minutos**: tener listo un video (mismo recorrido, sin recortes) en el escritorio y en una USB. Si la red o Meta fallan, se reproduce el video y se narra sobre él; el guion de voz es el mismo, moviendo los tiempos a lo que el video muestra.
2. **Capturas de respaldo**: si tampoco hubiera video, recorrer las capturas ya preparadas (borrador con copy y media, bandeja de aprobación, publicación en la red, Analytics) en el mismo orden y con las mismas frases.
3. **Si n8n no reclama a tiempo**: no esperar en vivo más de ~20 segundos; pasar a la captura/video del estado final y seguir. El estado PROCESSING con lease vence solo y la pieza vuelve a SCHEDULED, así que no hay riesgo de duplicar nada por insistir.
4. **Si la sesión expiró**: cerrar y volver a entrar toma ~15 segundos con las credenciales a mano; si no, el plan B manda. Nunca teclear contraseñas buscando a tientas frente al jurado.

## Lista de verificación — 10 minutos antes de presentar

- [ ] 0:00–2:00 · Abrir Postly y confirmar sesión MARKETING y ADMIN vigentes.
- [ ] 2:00–4:00 · Dejar el borrador DRAFT listo en revisión (copy + media + 1 canal) y abrir las pestañas en orden.
- [ ] 4:00–5:00 · Verificar en *Cuentas conectadas* que Facebook/Instagram siguen conectados y con token vigente.
- [ ] 5:00–6:00 · Confirmar que n8n está activo y que el cron de despacho corre (últimas ejecuciones sin error).
- [ ] 6:00–7:00 · Abrir el perfil de la red en la pestaña correspondiente y comprobar que carga sin login.
- [ ] 7:00–8:00 · Video de respaldo localizado en escritorio y USB; capturas en una carpeta a un clic.
- [ ] 8:00–9:00 · Zoom 110–125 %, notificaciones silenciadas, brillo y proyector/entrega de pantalla probados.
- [ ] 9:00–10:00 · Cronómetro del teléfono en 1:40 listo; primera frase ensayada; respirar.

## Frase de transición desde la lámina 12 (0:20)

«El flujo completo cabe en cuatro pasos: generar con IA, aprobar, despachar con n8n y analizar. En vivo, en un minuto y cuarenta, recorro el tramo que antes tomaba media hora: revisar un borrador, aprobarlo y verlo publicado.»
