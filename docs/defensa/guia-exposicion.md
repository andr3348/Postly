# Guía de exposición y demo — Postly

**Aprendiz:** Andy Nelson Barreda Vilcahuaman · **Asesor:** César Rosas Aragón
**Sustentación:** martes 22 de diciembre de 2026 · **Duración de la sesión:** 45 min
**Deck:** `docs/defensa/Postly.pptx` (24 láminas) · **Guion hablado:** `docs/defensa/guion-exposicion.md` · **Preguntas:** `docs/defensa/preguntas-jurado.md`

**Estructura de la sesión:** exposición 12:00 (con demo incluida) → ronda de preguntas del jurado → deliberación → resultados.

---

## 1. Plan por minuto — los 12:00 de exposición

| Reloj | Min | Qué pasa en pantalla | Qué digo (ver guion) |
|---:|---:|---|---|
| 0:00–0:15 | 0:15 | Lámina 1 · Portada | Apertura (saludo, nombre, Postly) |
| 0:15–1:00 | 0:45 | Lámina 2 · La empresa | Alma Quinta: B2B, Arequipa, Marketing Growth multitarea |
| 1:00–1:20 | 0:20 | Lámina 3 · Problema | Proceso manual y fragmentado |
| 1:20–1:40 | 0:20 | Lámina 4 · Objetivos | Objetivo general + 5 específicos |
| 1:40–2:00 | 0:20 | Lámina 5 · Justificación | Técnica, operativa, económica, organizacional |
| 2:00–2:40 | 0:40 | Lámina 6 · Ishikawa | 6M convergen en tiempo perdido |
| 2:40–3:20 | 0:40 | Lámina 7 · Pareto | **7 de 17 causas = 83,3 %** |
| 3:20–3:50 | 0:30 | Lámina 8 · DAP actual | **18 act. · 38 min** (aviso: el después en la 20) |
| 3:50–4:10 | 0:20 | Lámina 9 · Tecnologías | Stack backend / frontend / IA |
| 4:10–4:40 | 0:30 | Lámina 10 · Arquitectura | Next.js → NestJS → Prisma/PostgreSQL + servicios |
| 4:40–5:10 | 0:30 | Láminas 11–13 · Clases | **Rápidas: 10 s cada una**, una frase y avanzo |
| 5:10–7:00 | 1:50 | Lámina 14 · Casos MARKETING | La única UML que desarrollo: actor, procesos, CU11, human-in-the-loop |
| 7:00–7:20 | 0:20 | Láminas 15–16 · Casos ADMIN y sistemas | **Rápidas: 10 s cada una** |
| 7:20–7:50 | 0:30 | Láminas 17–19 · Secuencias | **Rápidas: 10 s cada una** |
| 7:50–8:00 | 0:10 | Lámina 20 · DAP mejora | **9 act. · 5 min · −86,8 %** |
| 8:00–8:50 | 0:50 | Lámina 21 · Costos | **S/ 7 469,40** y su desglose |
| 8:50–9:40 | 0:50 | Lámina 22 · Beneficio | **S/ 1 500/mes · 12 000 · B/C 1,61 · mes 8** |
| 9:40–10:00 | 0:20 | Lámina 23 · Conclusiones | Cierre de cifras |
| 10:00–12:00 | 2:00 | **DEMO EN VIVO** (sin lámina) | Guion de la demo (§5) |
| (fuera) | ≤0:10 | Lámina 24 · Gracias | Solo si sobra tiempo; si aprieta, se omite |

- **Bloques obligatorios:** Empresa 1:00 · Problema/objetivo/justificación 1:00 · DAP+Ishikawa+Pareto 2:00 · UML+arquitectura 4:00 · Costo/Beneficio 2:00 · Aplicativo 2:00 = **12:00 exactos** (Gracias es opcional y va fuera).
- La demo va **después de la lámina 23 y antes de Gracias** (el deck no tiene lámina de «Aplicativo»); al terminar la 23 digo: «Ahora paso a la aplicación» y abro la pestaña ya preparada.

---

## 2. Checklist del día anterior

- [ ] **Deck final a mano:** copiar `Postly.pptx` a una **USB** y a la **nube** (Drive/OneDrive); verificar que abre en otro equipo.
- [ ] **PDF de respaldo** del deck (exportar desde PowerPoint u ONLYOFFICE; abrirlo para confirmar que se ve bien) en USB y nube.
- [ ] **Copia del guion** (`guion-exposicion.md`) impresa o en el celular, y este checklist.
- [ ] **Laptop cargada** al 100 %; **cargador** en la mochila; **adaptador HDMI/USB-C** probado con un proyector o TV.
- [ ] **Internet de respaldo**: activar **hotspot del celular** y probar que el equipo se conecta (la demo usa la app desplegada).
- [ ] **Ensayo cronometrado** completo (una vez), con cronómetro visible; marcar dónde me paso de tiempo y recortar según §«Si voy lento» del guion.
- [ ] **Ensayo de la demo** desde el borrador preparado (ver §4) y **grabar el video de respaldo** de 2:00 (pantalla completa), guardarlo en el escritorio **y** en la USB.
- [ ] **Capturas de respaldo** de los 5 momentos de la demo (borrador, aprobación, publicación, post en la red, Analytics) en una carpeta.
- [ ] Confirmar que las **cuentas de Facebook/Instagram siguen en `CONNECTED`** (no `EXPIRED`) y que los tokens no vencieron.
- [ ] Confirmar que el **workflow de n8n** (`Post Content`) está **activo** y que el **cron de 1 minuto** corre (última ejecución sin error).
- [ ] Dormir. Nada de cambios de último minuto al código ni a la configuración.

---

## 3. Checklist de la mañana (día de la sustentación)

- [ ] Laptop cargada y **cargador**; **adaptador**; **USB** con deck + PDF + video y capturas.
- [ ] **Internet**: red del local probada y **hotspot** del celular listo como respaldo. Prueba de velocidad rápida (basta para cargar la app).
- [ ] **Modo avión / no molestar** en el celular? No: el celular hace de hotspot, pero **silenciar notificaciones** (modo «No molestar» con llamadas permitidas). En la laptop: cerrar WhatsApp, correo, notificaciones de Teams/Windows (**«Asistente de concentración» / No molestar**).
- [ ] **Batería**: laptop enchufada durante la exposición; cargador de celular; batería del celular > 50 %.
- [ ] **Pantalla**: probar la conexión al proyector con **10 min de anticipación**; resolución y zoom de PowerPoint/ONLYOFFICE al **130–150 %** para que las láminas se vean grandes.
- [ ] **Sesión de Postly** iniciada en dos pestañas: **MARKETING** y **ADMIN** (o ventana privada para el segundo rol). Verificar que no pida login de nuevo.
- [ ] **Despertar la API de Render** (ver §4) **5–10 minutos antes** de exponer.
- [ ] Tener abiertas y en orden las pestañas: **1)** borrador DRAFT en Postly, **2)** bandeja de aprobación del ADMIN, **3)** Analytics de Postly, **4)** la publicación de Facebook/Instagram ya abierta para mostrarla.
- [ ] **Reloj/cronómetro** (el del teléfono o el proyector) a la vista para vigilar los 12 minutos.
- [ ] Agua. Respirar tres veces antes de empezar.

---

## 4. Antes de la demo (T-15 a T-5 minutos)

1. **Despertar Render (cold start).** El API corre en el plan gratuito de Render, que **se duerme por inactividad** y tarda en despertar. Abrir la aplicación y navegar 1–2 pantallas **5 a 10 minutos antes**; cada petición a `/api/...` despierta el servicio. Volver a abrir justo antes de exponer para confirmar que responde rápido.
2. **Dejar un borrador listo (DRAFT)** que ya tenga:
   - marca (Alma Quinta) y canal de destino: **Facebook** o **Instagram** (solo estos dos hoy);
   - **copy y media ya generados** (no se generan en vivo);
   - destino en estado **CONNECTED** (revisar en *Cuentas conectadas*).
3. **Probar una publicación programada a pocos minutos adelante** para ver el ciclo completo (opcional, como ensayo):
   - Ojo con la zona horaria: el usuario programa en **hora de Lima (UTC−5)**, y la base/servidor puede estar en UTC. Revisar en la UI que la fecha/hora mostrada coincida; **no** programar a un minuto antes de exponer.
   - El **cron de n8n corre cada 1 minuto** y el **webhook `publish-now`** sirve para publicar al instante; si se usa «publicar ahora», el despacho ocurre en segundos.
4. **Exportar un respaldo de Supabase** (opcional pero recomendable): Supabase → Database → Backups (o `pg_dump` si tengo acceso) antes de tocar datos de la demo. No borrar nada en vivo.
5. **Verificar n8n** (Oracle Cloud Always Free): que el workflow `Post Content` esté **activo** y que el **cron** haya corrido en el último minuto sin error. Si n8n no está, la demo puede usar «publicar ahora»? No: el webhook solo despierta a n8n; si n8n está caído, la pieza queda `SCHEDULED`. En ese caso, **pasar al Plan B**.
6. **Reloj sincronizado**: la hora del equipo y la del servidor deben estar correctas (n8n corre en `America/Lima` según `compose` local; en Oracle, revisar la zona).

---

## 5. Demo en vivo — 2:00 paso a paso

**Regla de oro:** no genero nada en vivo. El copy y la media ya están generados; en vivo **reviso, apruebo, publico y muestro**.

| Tiempo | Qué hago en pantalla | Qué digo (frase corta) |
|---:|---|---|
| 0:00–0:15 | Pestaña 1: abro la publicación en **DRAFT** (ya trae copy e imagen) | «Este borrador ya nació con copy y media generados desde el perfil de la marca; generarlos en vivo tomaría más tiempo.» |
| 0:15–0:35 | Reviso el copy, la imagen y el destino (Facebook o Instagram) | «Reviso el copy, la imagen y el destino: Facebook o Instagram según el formato.» |
| 0:35–0:50 | Clic en **Enviar a aprobación** → estado **`PENDING_APPROVAL`** | «Lo envío a aprobación: el estado cambia a PENDING_APPROVAL y la pieza queda bloqueada para edición.» |
| 0:50–1:15 | Pestaña 2 (ADMIN): bandeja de pendientes → abro la pieza → **Aprobar** con fecha y hora | «Entro como ADMIN: la bandeja lista las piezas pendientes. Reviso y apruebo con fecha y hora; queda registrado quién y cuándo.» |
| 1:15–1:30 | La pieza pasa a **`SCHEDULED`**; clic en **Publicar ahora** (o esperar el cron si es programada) | «Ahora la pieza está programada. Uso publicar ahora: se dispara el webhook y n8n reclama la pieza con un claim atómico.» |
| 1:30–1:50 | Pestaña 4: abro la red social y muestro el **post publicado** | «El despacho publica y reporta. Este es el post publicado, con su enlace.» |
| 1:50–2:00 | Vuelvo a Postly y muestro el estado **`PUBLISHED`** (y/o Analytics) | «El estado se cierra como PUBLISHED. Si un destino fallara, queda PARTIAL y se gestiona desde el panel. Cierro el ciclo: las métricas alimentan la próxima pieza.» |

- **Estados que deben verse:** `DRAFT` → `PENDING_APPROVAL` → `SCHEDULED` → `PROCESSING` (muy breve) → `PUBLISHED`. Si un destino falla, `PARTIAL`.
- Si el **cron de 1 min** publica antes que la ventana estimada, seguir conversando sobre lo que se ve; **no** refrescar como loco.
- Al terminar, **volver a la lámina 24 (Gracias)** si queda tiempo, o cerrar con «Gracias; quedo atento a sus preguntas».

---

## 6. Qué NO hacer en vivo

- **No generar texto/imagen/video con IA** (Gemini / fal.ai): tarda, gasta créditos y puede fallar por red; el borrador ya viene listo y demuestra igual el valor.
- **No reconectar cuentas con OAuth** (Meta/LinkedIn): es lento, interactivo y puede pedir permisos; ya deben estar conectadas.
- **No usar LinkedIn ni TikTok** como destino de la demo: están fuera del despacho automático en esta fase (solo Facebook e Instagram).
- **No correr migraciones** ni `prisma` en vivo; no abrir la terminal.
- **No mostrar** `Configuración IA` ni claves/secretos (API keys, tokens). Nada de `.env`.
- **No entrar** a Supabase, n8n ni Render a configurar en vivo (solo mostrar la app; si preguntan, se explica en la ronda).
- **No borrar ni editar** publicaciones ya publicadas; no hacer reintentos en vivo si no es necesario (máx. 3 intentos manuales; no reintentar `UNKNOWN_OUTCOME`).

---

## 7. Plan B y Plan C

**Plan B — video de respaldo (2:00).**
- Reproduzco el video grabado (pantalla completa) que sigue el mismo recorrido y narro encima con las mismas frases.
- Debe estar en el escritorio **y** en la USB. Probar que se reproduce (formato MP4/H.264) antes de exponer.

**Plan C — capturas.**
- Si tampoco hay video: recorrer las 5 capturas en orden, narrándolas igual (borrador listo, aprobación ADMIN, publicación, post en la red, estado PUBLISHED/Analytics).

**Si falla una parte puntual:**
- **Render dormido y no despierta a tiempo:** no esperar en vivo; pasar al video y, si despierta, retomar la app al final.
- **n8n no publica en la ventana esperada:** mostrar la captura/video del post publicado y explicar que el cron corre cada minuto y el lease es de 15 minutos. **No** insistir con «publicar ahora» repetidamente.
- **Cuenta `EXPIRED`:** avisar «la cuenta caducó, se reconecta desde Cuentas conectadas» y pasar al video del flujo completo.

---

## 8. Oratoria — consejos breves

- **Ritmo:** 110–120 palabras por minuto máximo; **pausas de 1 segundo** después de cada cifra. El guion está medido así.
- **Mirada:** al jurado cuando digo el título y las cifras; a la pantalla solo para señalar (y en el diagrama de casos de uso).
- **Cuerpo:** de pie, manos libres (no leer del papel); si llevo la libreta, solo para el orden.
- **No leo las láminas:** las láminas tienen poco texto; las cifras ya las sé. Si digo algo distinto a la lámina, gana la lámina.
- **Un blanco (me quedo en silencio):** no llenarlo con «ehh…»; beber agua, decir «retomo:» y seguir con la última cifra o el título del bloque.
- **Me trabo:** «Perdón, retomo», y continúo. No me disculpo dos veces ni retrocedo láminas.
- **En las rápidas:** una frase y avanzo (10 s cada una). El tiempo está calculado con eso.
- **Si me piden repetir una pregunta:** escucho completo, repito en mis palabras («entiendo que pregunta por…») y respondo; así también gano segundos.

---

## 9. Ronda de preguntas — cómo comportarme

1. **Escuchar hasta el final** sin interrumpir; puedo tomar una nota rápida (máx. 2 palabras) para no olvidarla.
2. **Responder corto primero** (15–25 s): la respuesta directa. Si el jurado quiere más, se lo amplío: «¿le añado el detalle?».
3. **Toda afirmación con respaldo:** la cifra sale de la tesis (dar capítulo/sección) o el código (dar archivo). Si no estoy seguro, lo digo.
4. **Admitir lo que no sé con plan:** «Eso no lo medí / no está en la tesis; lo resolvería así: …». Nunca inventar cifras ni asegurar algo que no está documentado.
5. **Limitaciones con seguridad:** reconocerlas como decisión de alcance (fase actual) y explicar cómo se resolverían (multiempresa, LinkedIn/TikTok, bug del claim, costo de producción).
6. **Si la pregunta es hostil o trampa:** no defender lo indefendible; reformular con calma: «La limitación es real; aquí está lo que sí está garantizado y lo que viene».
7. **No pedir más tiempo del necesario:** una respuesta bien cerrada vale más que tres minutos. Si el jurado cambia de tema, no insistir.
8. **Al final:** agradecer por turno. Si quieren ver código, abrir lo preparado en `preguntas-jurado.md` (sección «Preguntas de código que pueden pedir abrir»).

---

## 10. Notas de honestidad (para tener presente, sin leerlas)

- **Alcance real de hoy:** Facebook e Instagram publican automáticamente; **LinkedIn** solo tiene conexión OAuth y **TikTok** está pendiente. Se dice claro si preguntan.
- **Evaluación económica:** beneficio **estimado**, sin VAN ni TIR (no hay tasa de descuento ni flujos financieros auditados); se presenta **B/C = 1,61** y recuperación ≈ **mes 8**, con inversión referencial de S/ 7 469,40 (no es cotización comercial).
- **Cómo llamar al beneficio:** no es «ganancia» ni venta de software; es **ahorro de costo** (horas-hombre que no se gastan + suscripciones y reprocesos evitados). Decir «beneficio económico estimado»; aclarar que S/ 5 760 es valorización de horas de práctica y S/ 1 709,40 desembolso efectivo.
- **Bug conocido del claim:** si una publicación vencida tiene un destino sin cuenta `CONNECTED`, el `claim` responde 400 y las siguientes vencidas pueden quedar bloqueadas. **Hoy no está activo** porque en producción no hay publicaciones programadas rezagadas; se explica como límite conocido y cómo resolverlo (saltar la publicación sin credenciales y marcarla o notificarla).
- **Multiempresa / SaaS:** el proyecto es **de una sola empresa** (Alma Quinta) con roles `ADMIN` y `MARKETING`. Convertirlo en SaaS (organizaciones, membresías, aislamiento por tenant, planes y cobro) es **trabajo futuro**, no hecho.
- **Infraestructura gratuita:** Render (API) tiene cold start y límites del plan free; n8n corre en Oracle Cloud Always Free y puede caerse; Supabase y R2 tienen cuotas. Decir que es una muestra académica y qué se contrata para producción.
