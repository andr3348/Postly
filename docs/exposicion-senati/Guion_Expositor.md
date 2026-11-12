# Guion de exposición — Postly

**Expositor:** Diego Andree  
**Duración objetivo:** 15 minutos  
**Formato:** 19 diapositivas (18 visibles + 1 anexo de referencias)  
**Nota de enfoque:** la exposición prioriza la gestión, la arquitectura y el analytics con insights de IA. El frente de IA generativa fue desarrollado por Andy y se presenta como componente complementario.

---

## 1. Tres ideas que deben quedar claras

| Elemento | Idea fuerza |
|---|---|
| **Problemática** | El contenido publicitario se produce y publica en silos: aprobaciones sin registro, programación manual y nula trazabilidad. |
| **Objetivo** | Optimizar la gestión, la validación human-in-the-loop y la distribución multicanal mediante una plataforma web centralizada y escalable; incluye analytics con insights de IA. |
| **Justificación** | La mejora es viable y necesaria por su impacto operativo, económico, tecnológico y académico, con un alcance delimitado. |

**Datos de la empresa (solo resumen corto):**  
**Alma Quinta** — Rubro: **Desarrollo de Software y Marketing digital** — Arequipa, 2026.

**Dos usos de la IA en el proyecto:**  
- **Frente de Diego Andree:** analytics e insights de métricas de publicación.  
- **Frente de Andy:** IA generativa para textos y recursos multimedia.

---

## 2. Estructura y tiempos

| # | Diapositiva | Tiempo | Acumulado |
|---|---|---|---|
| 1 | Portada | 0:15 | 0:15 |
| 2 | Agenda | 0:20 | 0:35 |
| 3 | Contexto | 0:55 | 1:30 |
| 4 | Problemáticas | 1:25 | 2:55 |
| 5 | Objetivos | 1:10 | 4:05 |
| 6 | Justificación | 1:00 | 5:05 |
| 7 | UML · Componentes | 1:00 | 6:05 |
| 8 | UML · Casos de uso | 1:20 | 7:25 |
| 9 | UML · Clases 1/2 | 0:50 | 8:15 |
| 10 | UML · Clases 2/2 | 0:45 | 9:00 |
| 11 | UML · Secuencia | 0:55 | 9:55 |
| 12 | UML · Estados | 0:55 | 10:50 |
| 13 | UML · Despliegue | 0:45 | 11:35 |
| 14 | Módulo gestión e insights | 0:55 | 12:30 |
| 15 | Módulo IA generativa (complementario) | 0:35 | 13:05 |
| 16 | KPIs | 0:45 | 13:50 |
| 17 | Cronograma | 0:35 | 14:25 |
| 18 | Conclusiones | 0:30 | 14:55 |
| 19 | Referencias (anexo) | — | — |

---

## 3. Guion diapositiva por diapositiva

### Diapositiva 1 — Portada (0:15)

> Buenos días. Soy **Diego Andree** y presento **Postly**, nuestro Proyecto de Mejora para SENATI.  
> Postly es una plataforma web con IA generativa y orquestación omnicanal para crear, aprobar y difundir contenido publicitario.  
> El proyecto lo desarrollé con mi compañero **Andy**, que aportó el frente de IA. En esta exposición priorizo la gestión, la arquitectura y la integración de ambos frentes.  
> La idea central es mostrar cómo un proceso fragmentado se convierte en un flujo medible, trazable y asistido por IA.

**Transición:** “Veamos la ruta de la exposición.”

---

### Diapositiva 2 — Agenda (0:20)

> La ruta tiene seis bloques. Empezamos con el contexto y las dos problemáticas. Luego los objetivos y la justificación.  
> El tercer bloque es el más técnico: los diagramas UML del repositorio, que son la evidencia del diseño.  
> Después mostramos el producto en acción, los KPIs y el cronograma. Cerramos con conclusiones y un anexo de referencias.  
> Los diagramas UML se presentan con fondo oscuro y texto grande para que se lean bien desde el auditorio.

**Transición:** “Empecemos por el contexto.”

---

### Diapositiva 3 — Contexto (0:55)

> El caso de aplicación es **Alma Quinta**, una empresa de **Desarrollo de Software y Marketing digital** en Arequipa, 2026.  
> Hoy el contenido se produce en silos: el brief llega por WhatsApp, el copy se hace en un documento, la imagen en otra herramienta, la aprobación por correo y la publicación se hace manualmente red por red.  
> La línea base del README es de **20 publicaciones al mes**, **45 minutos por publicación**, es decir, **15 horas mensuales**, y solo **dos redes** operadas de forma manual.  
> El problema no es que falten herramientas, sino que no existe un flujo integrado con trazabilidad.

**Transición:** “Ese contexto se concreta en dos problemáticas.”

---

### Diapositiva 4 — Problemáticas (1:25)

> El proyecto tiene dos problemáticas complementarias.  
> La primera, que es **mi frente**, es la **ineficiencia operativa y ausencia de trazabilidad en el flujo de aprobación, programación y distribución multicanal de contenidos publicitarios**.  
> La segunda, que corresponde al **frente de IA de Andy**, son los **elevados tiempos de producción y alta carga manual en la creación y adaptación de textos y recursos multimedia para campañas publicitarias**.  
> Son dos cuellos de botella del mismo proceso: uno aguas arriba, en la producción creativa; otro aguas abajo, en la gestión y publicación.  
> Además, las métricas quedan dispersas y no se convierten en insights accionables para decidir; por eso mi frente también incluye IA para analytics.  
> Mi exposición se centra en cómo la arquitectura y el flujo de gestión integran ambos frentes, para que la generación con IA no termine en un archivo suelto, sino que siga el flujo de revisión, aprobación, programación y publicación.

**Transición:** “Frente a eso, estos son los objetivos.”

---

### Diapositiva 5 — Objetivos (1:10)

> En esta diapositiva están los dos objetivos del proyecto.  
> El mío, **Diego Andree**, es **optimizar la gestión, validación (human-in-the-loop) y distribución automatizada de publicaciones hacia múltiples redes sociales mediante una plataforma web centralizada y escalable**.  
> El de **Andy**, que es el frente complementario de IA generativa, es **reducir los tiempos de producción creativa automatizando la generación de textos y recursos multimedia publicitarios mediante modelos de Inteligencia Artificial y flujos orquestados**.  
> En esta exposición me detengo en la línea de gestión; el frente de IA generativa se presenta como un componente integrado.  
> En mi línea también está el analytics con insights de IA: usar Gemini para interpretar las métricas de publicación y generar recomendaciones.  
> Los objetivos específicos se dividen en dos líneas: arquitectura modular, modelo de datos trazable, roles, auditoría y automatización multicanal; y, por el lado creativo, Gemini para texto, fal.ai para imagen y video, R2 para almacenamiento y plantillas de prompt por marca.  
> El alcance excluye app móvil, pauta pagada y BI avanzado.

**Transición:** “Pero ¿por qué este proyecto es viable y necesario?”

---

### Diapositiva 6 — Justificación (1:00)

> La justificación tiene cuatro dimensiones.  
> **Operativo:** reduce el tiempo por publicación de 45 minutos a 3–5 minutos y ordena las aprobaciones con historial.  
> **Económico:** libera alrededor de 15 horas mensuales y busca una relación beneficio/costo de 1.4 a 1.6.  
> **Tecnológico:** usa un stack accesible y probado: Next.js, NestJS, PostgreSQL, Prisma, Gemini, fal.ai, R2 y n8n.  
> **Académico:** integra arquitectura, backend, IA, pruebas, seguridad y despliegue.  
> El alcance incluye web responsive, roles y auditoría, aprobación HITL, calendario, Meta y LinkedIn, y texto, imagen y video con IA; excluye app móvil, pauta pagada, BI avanzado y TikTok en producción.  
> Esta justificación conecta directamente con la problemática y los objetivos que acabo de presentar.

**Transición:** “Con eso claro, pasemos a los diagramas UML.”

---

### Diapositiva 7 — UML · Componentes (1:00)

> Este es el diagrama de componentes.  
> El cliente es una aplicación web **Next.js 16**. **Nginx** termina TLS y enruta `/api` hacia el API **NestJS 12**, que aplica Clean Architecture y concentra las reglas de negocio y los secretos.  
> **PostgreSQL 17** con **Prisma 7** es la fuente de verdad.  
> **n8n** no toca la base de datos: solo reclama publicaciones, publica en Meta y reporta resultados al API.  
> **Gemini**, **fal.ai**, **Cloudflare R2** y **Meta Graph API** son servicios externos. Gemini se usa tanto para generación como para insights de métricas.  
> La regla de oro es que las credenciales viven en el backend.

**Transición:** “Este es el mapa de componentes; ahora veamos quién hace qué.”

---

### Diapositiva 8 — UML · Casos de uso (1:20)

> Este es el diagrama de casos de uso, que rediseñé para la exposición.  
> Los actores son **MARKETING**, **ADMIN** y **n8n**. La frontera del sistema es **Postly**.  
> Los casos de uso base no son independientes:  
> **Crear contenido** se extiende con **Generar contenido con IA**.  
> **Revisar publicación** se extiende con **Aprobar** y con **Rechazar**.  
> **Reclamar y publicar** incluye **Autenticar servicio** y **Adaptar contenido por canal**.  
> **Reportar resultado** incluye **Actualizar estado y métricas**.  
> **Consultar analítica** se extiende con **Generar insight con IA**.  
> Usamos `include` para comportamiento obligatorio y `extend` para comportamiento opcional.  
> Además, el HITL se ve en la frontera: ADMIN revisa y aprueba, MARKETING crea y programa, y n8n despacha.

**Transición:** “El siguiente diagrama es el modelo de datos, partido en dos para ganar legibilidad.”

---

### Diapositiva 9 — UML · Clases 1/2 (0:50)

> El diagrama de clases se partió en dos diapositivas para poder hacer zoom, como recomendó el instructor.  
> Esta es la vista 1 de 2: el **núcleo de publicaciones**.  
> **Publication** es la entidad central: guarda copy, media, estado, programación y datos de auditoría.  
> **PublicationTarget** representa cada red y su estado individual.  
> **TargetFailure** clasifica el fallo y decide si el reintento es seguro.  
> **TargetMetric** guarda snapshots de métricas para analytics.  
> La relación es de composición: una publicación tiene uno o más targets; cada target tiene métricas y, opcionalmente, un fallo.

**Transición:** “La segunda vista cubre identidad, marcas y canales.”

---

### Diapositiva 10 — UML · Clases 2/2 (0:45)

> La vista 2 de 2 cubre **identidad, marcas y canales**.  
> **User** y su rol aplican RBAC: ADMIN es global y MARKETING trabaja por marca.  
> **Brand** concentra tono, voz y audiencia, y alimenta los prompts de Gemini.  
> **ConnectedAccount** guarda la cuenta conectada y sus credenciales cifradas.  
> **MetaOAuthSession** y sus assets resuelven la vinculación con Facebook e Instagram.  
> Las credenciales se cifran con AES-256-GCM y nunca se exponen al frontend.  
> Separar esta vista permite leer los atributos sin letra diminuta.

**Transición:** “Con el modelo claro, veamos el flujo de generación.”

---

### Diapositiva 11 — UML · Secuencia (0:55)

> Este es el diagrama de secuencia de la generación asistida, simplificado para la exposición.  
> El brief entra por la UI y llega al API; el frontend no llama directamente a Gemini.  
> El API construye el prompt con la marca, pide el texto a Gemini, genera la media con fal.ai, la sube a R2 y recién entonces crea el **DRAFT** en PostgreSQL.  
> Si falla la generación o la subida, no se crea la publicación.  
> Ese DRAFT nace editable y sujeto a aprobación: la IA acelera, pero el humano decide.

**Transición:** “Ese DRAFT entra a una máquina de estados.”

---

### Diapositiva 12 — UML · Estados (0:55)

> Esta es la máquina de estados de **Publication**.  
> El flujo normal es **DRAFT → PENDING_APPROVAL → SCHEDULED → PROCESSING → PUBLISHED**.  
> El rechazo vuelve de PENDING_APPROVAL a DRAFT con comentario y versión conservada.  
> La aprobación solo la puede hacer ADMIN y registra aprobador y fecha.  
> n8n hace un claim atómico con **lease de 15 minutos**; si todos los targets salen bien, PUBLISHED; si algunos fallan, PARTIAL; si todos fallan, FAILED.  
> Los reintentos solo aplican a fallos retryable. Cada transición deja evidencia auditable.

**Transición:** “Veamos dónde corre todo esto.”

---

### Diapositiva 13 — UML · Despliegue (0:45)

> El diagrama de despliegue muestra la topología de la muestra.  
> Todo corre en un **VPS con Docker**: Nginx, el contenedor web Next.js, el contenedor API NestJS, PostgreSQL y n8n.  
> Nginx termina TLS y enruta hacia web y API.  
> n8n se comunica con el API por **claim/report** con `x-api-key`.  
> Gemini, fal.ai, R2 y Meta Graph API se consumen por HTTPS.  
> Esta separación permite desplegar la muestra sin acoplar los servicios externos y mantiene los secretos fuera del cliente.

**Transición:** “Pasemos al producto en acción.”

---

### Diapositiva 14 — Módulo gestión (0:55)

> El módulo de gestión es el corazón operativo: bandeja de aprobación con estados y comentarios, roles MARKETING y ADMIN, marcas y cuentas conectadas, calendario con claim atómico y lease de 15 minutos, publicación robusta con reintentos e idempotencia, y analytics e IA de insights: Gemini interpreta las métricas y genera recomendaciones.  
> En la maqueta se ve la bandeja: cada contenido tiene estado, responsable y acción.  
> Esto resuelve mi problemática: menos idas y vueltas, más control y trazabilidad.

**Transición:** “El frente de IA generativa alimenta este flujo.”

---

### Diapositiva 15 — Módulo IA generativa, complementario (0:35)

> El módulo de IA generativa es el **frente complementario que desarrolló Andy**. Lo incluyo porque alimenta el flujo de gestión: brand kit y tono de voz, plantillas de prompt por marca y red, generación de texto con Gemini, generación de imagen y video con fal.ai, almacenamiento en R2 y orquestación del flujo brief, variantes, selección y revisión.  
> El flujo separa texto y media, y cada variante entra al circuito de aprobación.  
> No me detengo en los detalles de implementación de este módulo; mi foco es la arquitectura y la integración.  
> La IA acelera la producción; el humano mantiene el criterio editorial.

**Transición:** “¿Cómo medimos la mejora?”

---

### Diapositiva 16 — KPIs (0:45)

> Estas son las **metas del README**, no resultados medidos.  
> La línea base es 45 minutos por publicación y 15 horas al mes para 20 publicaciones.  
> La meta es bajar a **3 a 5 minutos por publicación**, liberando más del **85%** del tiempo, es decir, alrededor de **1.7 horas al mes**.  
> También pasamos de **2 a 4 redes**, de **0 a 100% de trazabilidad** y buscamos una relación **beneficio/costo de 1.4 a 1.6**.  
> Se validan con un piloto de cuatro a seis semanas, usando los tiempos por transición, los logs de publicación y una encuesta de satisfacción.

**Transición:** “Este es el plan para llegar ahí.”

---

### Diapositiva 17 — Cronograma (0:35)

> El cronograma es de **quince semanas**.  
> Las primeras cuatro se dedican a análisis, requisitos, arquitectura y UML.  
> De la quinta a la séptima construimos gestión, aprobación y auditoría.  
> De la octava a la décima, integraciones y publicación.  
> La IA y la orquestación van de la octava a la duodécima, en paralelo.  
> Las últimas tres semanas son pruebas, despliegue y validación.  
> En responsabilidades: yo, Diego Andree, lideré arquitectura, backend, base de datos, integraciones, pruebas, despliegue y revisión; Andy aportó el frente de IA generativa; y el equipo compartió requisitos, UX, validación y documentación.  
> El MVP funcional está al cierre de la semana doce.

**Transición:** “Para cerrar.”

---

### Diapositiva 18 — Conclusiones (0:30)

> Para cerrar: el problema es real y acotado; la solución es integrada, no dos proyectos separados; y el diseño es verificable porque está documentado con UML, pruebas y despliegue.  
> Mi aporte se centra en la arquitectura, el flujo de gestión, el analytics con insights de IA y la integración del frente generativo.  
> Los siguientes pasos son un piloto con una mype, medir los KPIs durante cuatro a seis semanas, ampliar redes y formatos, y luego evaluar video y analytics.  
> La idea central es simple: **publicar más rápido, con menos errores y total trazabilidad**.  
> Muchas gracias. Quedo atento a sus preguntas.

---

### Diapositiva 19 — Referencias (anexo, no se expone)

> Este anexo contiene las referencias del marco conceptual y del stack real: Next.js, NestJS, Prisma, Gemini, fal.ai, n8n y Meta Graph API.  
> Si alguna pregunta requiere profundizar, puedo ampliar con la documentación técnica o con el detalle del repositorio.

---

## 4. Preguntas probables del jurado

| Pregunta | Respuesta corta |
|---|---|
| **¿Por qué no usar solo Hootsuite o Buffer?** | Porque esas herramientas no integran aprobación con roles, auditoría, modelo de datos propio ni generación de contenido con IA. Postly une el flujo completo. |
| **¿Cómo evitan que la IA publique sin revisión?** | El contenido nace como `DRAFT`; pasa a `PENDING_APPROVAL`; solo un `ADMIN` puede aprobarlo y programarlo. No hay publicación automática sin aprobación. |
| **¿Qué pasa si falla una red?** | Cada red es un `PublicationTarget` con estado propio. Si algunas fallan, la publicación queda `PARTIAL`; los reintentos solo aplican a fallos retryable. |
| **¿Cómo miden el 85% de reducción?** | Línea base: 45 min/post. Meta: 3–5 min/post. Se mide con tiempos por transición, logs de publicación y un piloto de 4–6 semanas. |
| **¿Por qué partieron el diagrama de clases?** | Para que las letras sean legibles en proyector. La vista 1 cubre publicaciones; la vista 2, identidad, marcas y canales. El diagrama completo está en el repositorio. |
| **¿Por qué usaron `include` y `extend`?** | `include` modela comportamiento obligatorio y compartido; `extend` modela variaciones opcionales, como generar con IA, aprobar, rechazar o generar un insight. |
| **¿La IA de Diego y la de Andy son lo mismo?** | No. La IA de mi frente interpreta las métricas y genera insights; la de Andy es IA generativa: genera textos y multimedia. Comparten Gemini y el API, pero tienen propósitos distintos. |
| **¿Qué falta para producción?** | Validar credenciales reales de Meta, fal.ai y R2; ejecutar el piloto; ampliar TikTok y video/analytics. El MVP funcional está al cierre de la semana 12. |
| **¿Cómo se despliega?** | Docker sobre un VPS: Nginx, Next.js, NestJS, PostgreSQL y n8n. Los servicios de IA y redes se consumen por HTTPS; los secretos viven en el backend. |

---

## 5. Checklist antes de exponer

- [ ] Verificar en portada: **Instructor: Cesar Aragon** y **Carrera: Ing. de Software con IA**.
- [ ] Verificar que el PPTX abra en modo presentación y que las notas del expositor estén disponibles.
- [ ] Probar el PDF en el equipo del aula; los diagramas UML deben verse con fondo oscuro y texto blanco.
- [ ] Llevar el guion impreso o en el móvil, con los tiempos acumulados.
- [ ] Tener a mano el repositorio y los diagramas originales por si el jurado pide profundizar.
- [ ] No afirmar resultados medidos: los KPIs son metas del README.
- [ ] No afirmar CI/CD con GitHub Actions ni TikTok en producción.
- [ ] Cerrar con la idea fuerza: **publicar más rápido, con menos errores y total trazabilidad**.

---

## 6. Datos de portada

| Dato | Valor |
|---|---|
| Expositor | Diego Andree |
| Instructor | Cesar Aragon |
| Carrera | Ing. de Software con IA |
| Empresa / caso | Alma Quinta · Desarrollo de Software y Marketing digital |
| Año | 2026 |
