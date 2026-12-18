# Guion de exposición — Postly

**Expositor:** Diego Andree  
**Duración objetivo:** 15 minutos  
**Formato:** 18 diapositivas principales + `Anexo_UML_Postly` (9 diapositivas)  
**Enfoque:** la exposición prioriza gestión, arquitectura y analytics con insights de IA. El frente de IA generativa fue desarrollado por Andy y se presenta como componente complementario.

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
| 4 | Problemática | 1:20 | 2:50 |
| 5 | Objetivos | 1:10 | 4:00 |
| 6 | Justificación | 1:00 | 5:00 |
| 7 | UML · Componentes | 1:05 | 6:05 |
| 8 | UML · Casos de uso | 1:25 | 7:30 |
| 9 | UML · Clases 1/2 | 0:50 | 8:20 |
| 10 | UML · Clases 2/2 | 0:45 | 9:05 |
| 11 | UML · Secuencia | 0:55 | 10:00 |
| 12 | UML · Estados | 0:55 | 10:55 |
| 13 | UML · Despliegue | 0:45 | 11:40 |
| 14 | Producto en acción | 0:55 | 12:35 |
| 15 | Metas del piloto | 0:45 | 13:20 |
| 16 | Cronograma | 0:35 | 13:55 |
| 17 | Conclusiones | 0:30 | 14:25 |
| 18 | Referencias (anexo) | — | — |

> El anexo UML va en un archivo aparte (`Anexo_UML_Postly`) y no se expone en los 15 minutos; queda como material de apoyo para preguntas del jurado.

---

## 3. Guion diapositiva por diapositiva

### Diapositiva 1 — Portada (0:15)

> Buenos días. Soy **Diego Andree** y presento **Postly**, nuestro Proyecto de Mejora para SENATI.  
> Postly es una plataforma web con IA generativa y orquestación omnicanal para crear, aprobar y difundir contenido publicitario.  
> El proyecto lo desarrollé con mi compañero **Andy**, que aportó el frente de IA generativa. En esta exposición priorizo la gestión, la arquitectura y el analytics con insights de IA.  
> La idea central es mostrar cómo un proceso fragmentado se convierte en un flujo medible, trazable y asistido por IA.

---

### Diapositiva 2 — Agenda (0:20)

> La ruta tiene cuatro bloques.  
> Primero, el problema y los objetivos: contexto, problemática, objetivos y justificación.  
> Segundo, el diseño UML: componentes, casos de uso, clases, secuencia, estados y despliegue.  
> Tercero, el producto y las métricas: gestión, analytics con IA y metas del piloto.  
> Cerramos con el plan, las conclusiones y las referencias.

**Transición:** “Empecemos por el contexto.”

---

### Diapositiva 3 — Contexto (0:55)

> El caso de aplicación es **Alma Quinta**, una empresa de **Desarrollo de Software y Marketing digital** en Arequipa, 2026.  
> Hoy el contenido se produce en silos: aprobaciones por WhatsApp o correo, versiones duplicadas y publicación manual red por red.  
> La línea base es de **45 minutos por publicación**, **15 horas al mes** para 20 publicaciones y solo **dos redes** operadas manualmente.  
> El problema no es que falten herramientas, sino que no existe un flujo integrado con trazabilidad.

**Transición:** “Ese contexto se concreta en dos problemáticas.”

---

### Diapositiva 4 — Problemática (1:20)

> El proyecto tiene dos problemáticas complementarias.  
> La primera, que es **mi frente**, es la **ineficiencia operativa y ausencia de trazabilidad en el flujo de aprobación, programación y distribución multicanal de contenidos publicitarios**.  
> La segunda, que corresponde al **frente de IA generativa de Andy**, son los **elevados tiempos de producción y alta carga manual en la creación y adaptación de textos y recursos multimedia para campañas publicitarias**.  
> Son dos cuellos de botella del mismo proceso: uno aguas arriba, en la producción creativa; otro aguas abajo, en la gestión y publicación.  
> Además, las métricas quedan dispersas y no se convierten en insights accionables para decidir; por eso mi frente también incluye IA para analytics.

**Transición:** “Frente a eso, estos son los objetivos.”

---

### Diapositiva 5 — Objetivos (1:10)

> En esta diapositiva están los dos objetivos del proyecto.  
> El mío, **Diego Andree**, es **optimizar la gestión, validación (human-in-the-loop) y distribución automatizada de publicaciones hacia múltiples redes sociales mediante una plataforma web centralizada y escalable**.  
> El de **Andy**, que es el frente complementario de IA generativa, es **reducir los tiempos de producción creativa automatizando la generación de textos y recursos multimedia publicitarios mediante modelos de Inteligencia Artificial y flujos orquestados**.  
> En mi línea también está el **analytics con insights de IA**: usar Gemini para interpretar las métricas de publicación y generar recomendaciones.  
> La exposición prioriza gestión, arquitectura y analytics con insights de IA.

**Transición:** “Pero ¿por qué este proyecto es viable y necesario?”

---

### Diapositiva 6 — Justificación (1:00)

> La justificación tiene cuatro dimensiones.  
> **Operativo:** reduce el tiempo por publicación de 45 minutos a 3–5 minutos.  
> **Económico:** libera alrededor de 15 horas mensuales y busca una relación beneficio/costo de 1.4 a 1.6.  
> **Tecnológico:** usa un stack accesible y probado: Next.js, NestJS, PostgreSQL, Gemini y n8n.  
> **Académico:** integra arquitectura, IA, pruebas, seguridad y despliegue.  
> El alcance es acotado: web, HITL, Meta/LinkedIn y contenido con IA.  
> Esta justificación conecta directamente con la problemática y los objetivos.

**Transición:** “Con eso claro, pasemos a los diagramas UML.”

---

### Diapositiva 7 — UML · Componentes (1:05)

> Este es el diagrama de componentes.  
> El cliente es una aplicación web **Next.js 16**. **Nginx** termina TLS y enruta hacia el API **NestJS 12**, que concentra las reglas de negocio y los secretos.  
> **PostgreSQL 17** con **Prisma 7** es la fuente de verdad.  
> **n8n** no toca la base de datos: solo reclama publicaciones, publica en Meta y reporta resultados al API.  
> **Gemini**, **fal.ai**, **Cloudflare R2** y **Meta Graph API** son servicios externos. Gemini se usa tanto para generación como para insights de métricas.  
> La regla de oro es que las credenciales viven en el backend.

**Transición:** “Este es el mapa de componentes; ahora veamos quién hace qué.”

---

### Diapositiva 8 — UML · Casos de uso (1:25)

> Este es el diagrama de casos de uso, rediseñado para la exposición.  
> Los actores son **MARKETING**, **ADMIN** y **n8n**. La frontera del sistema es **Postly**.  
> Los casos de uso base no son independientes:  
> **Crear contenido** se extiende con **Generar contenido con IA**.  
> **Revisar publicación** se extiende con **Aprobar** y con **Rechazar**.  
> **Consultar analítica** se extiende con **Generar insight con IA**.  
> **Reclamar y publicar** incluye **Autenticar y adaptar**.  
> **Reportar resultado** incluye **Actualizar métricas**.  
> Usamos `include` para comportamiento obligatorio y `extend` para comportamiento opcional.  
> El HITL se ve en la frontera: ADMIN revisa y aprueba, MARKETING crea y programa, y n8n despacha.

**Transición:** “El siguiente diagrama es el modelo de datos, partido en dos para ganar legibilidad.”

---

### Diapositiva 9 — UML · Clases 1/2 (0:50)

> El diagrama de clases se partió en dos diapositivas para que se vea grande, como recomendó el instructor.  
> Esta es la vista 1 de 2: el **núcleo de publicaciones**.  
> **Publication** es la entidad central: guarda copy, media y estado.  
> **PublicationTarget** representa cada red y su estado individual.  
> **TargetFailure** clasifica el fallo y decide si el reintento es seguro.  
> Una publicación tiene varios targets; el estado se resuelve por destino.

**Transición:** “La segunda vista cubre identidad, marcas y canales.”

---

### Diapositiva 10 — UML · Clases 2/2 (0:45)

> La vista 2 de 2 cubre **identidad, marcas y canales**.  
> **User** y su rol aplican RBAC: ADMIN es global y MARKETING trabaja por marca.  
> **Brand** concentra tono, voz y audiencia, y alimenta los prompts de Gemini.  
> **ConnectedAccount** guarda la cuenta conectada y sus credenciales cifradas.  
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
> La arquitectura mantiene una sola salida a internet y los secretos fuera del cliente.

**Transición:** “Pasemos al producto en acción.”

---

### Diapositiva 14 — Producto en acción (0:55)

> El módulo de gestión es el corazón operativo: bandeja de aprobación con historial, roles MARKETING y ADMIN, calendario con claim atómico y lease de 15 minutos, y analytics con insights de IA.  
> En la maqueta se ve la bandeja: cada contenido tiene estado, responsable y acción.  
> El módulo de analytics usa IA para interpretar las métricas y generar recomendaciones; eso también es parte de mi frente.  
> El frente de IA generativa de Andy alimenta la creación, pero mi foco es la arquitectura y la integración.  
> Esto resuelve mi problemática: menos idas y vueltas, más control y trazabilidad.

**Transición:** “¿Cómo medimos la mejora?”

---

### Diapositiva 15 — Metas del piloto (0:45)

> Estas son las **metas del README**, no resultados medidos.  
> La línea base es 45 minutos por publicación y 15 horas al mes para 20 publicaciones.  
> La meta es bajar a **3 a 5 minutos por publicación**, liberando más del **85%** del tiempo, es decir, alrededor de **1.7 horas al mes**.  
> También pasamos de **2 a 4 redes**, de **0 a 100% de trazabilidad** y buscamos una relación **beneficio/costo de 1.4 a 1.6**.  
> Se validan con un piloto de cuatro a seis semanas: tiempos, logs y encuesta.

**Transición:** “Este es el plan para llegar ahí.”

---

### Diapositiva 16 — Cronograma (0:35)

> El cronograma es de **quince semanas**.  
> Las primeras cuatro se dedican a análisis y arquitectura.  
> De la quinta a la séptima, gestión y aprobación.  
> De la octava a la décima, integraciones y publicación.  
> La IA generativa va de la octava a la duodécima, en paralelo.  
> Las últimas tres semanas son pruebas y despliegue.  
> En responsabilidades: yo lideré arquitectura, backend, pruebas y despliegue; Andy aportó el frente de IA generativa; y el equipo compartió UX y validación.  
> El MVP funcional está al cierre de la semana doce.

**Transición:** “Para cerrar.”

---

### Diapositiva 17 — Conclusiones (0:30)

> Para cerrar: el problema es real y acotado; la solución es integrada, no dos proyectos separados; y el diseño es verificable porque está documentado con UML, pruebas y despliegue.  
> Mi aporte se centra en la arquitectura, el flujo de gestión, el analytics con insights de IA y la integración del frente generativo.  
> Los siguientes pasos son un piloto con una mype, medir los KPIs durante cuatro a seis semanas, ampliar redes y formatos, y luego evaluar video y analytics.  
> La idea central es simple: **publicar más rápido, con menos errores y total trazabilidad**.  
> Muchas gracias. Quedo atento a sus preguntas.

---

### Diapositiva 18 — Referencias (anexo, no se expone)

> Este anexo contiene las referencias del marco conceptual y del stack real: Next.js, NestJS, Prisma, Gemini, fal.ai, n8n y Meta Graph API.  
> Si alguna pregunta requiere profundizar, puedo ampliar con la documentación técnica o con el detalle del repositorio.

---

### Anexo UML separado (9 diapositivas, no se expone)

| # | Anexo | Diagrama del repo |
|---|---|---|
| 1 | Portada del anexo | — |
| 2 | Despliegue VPS | `09_despliegue.puml` |
| 3 | Secuencia de aprobación | `05_secuencia_aprobacion.puml` |
| 4 | Secuencia de despacho | `06_secuencia_despacho.puml` |
| 5 | Paquetes del monorepo | `08_paquetes_monorepo.puml` |
| 6 | Módulo Clean Architecture | `08b_paquetes_modulo.puml` |
| 7 | Puertos y adaptadores | `03b_puertos_adaptadores.puml` |
| 8 | Clases de generación | `03c_clases_generacion_analitica.puml` |
| 9 | Clases de analítica | `03c_clases_generacion_analitica.puml` |

> El despliegue real de la demo está en la diapositiva 13; el anexo 2 conserva la topología VPS del repositorio. El anexo es un archivo aparte: `Anexo_UML_Postly.pptx` / `.pdf`.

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
| **¿Cómo se despliega?** | La demo usa Cloudflare Workers (Next.js/OpenNext), Render (NestJS Docker), Supabase (PostgreSQL), R2 (media) y n8n en Oracle Cloud Always Free o Render paid. La topología VPS del repo está en el anexo 2. |

---

## 5. Checklist antes de exponer

- [ ] Verificar en portada: **Instructor: Cesar Aragon** y **Carrera: Ing. de Software con IA**.
- [ ] Verificar que el PPTX abra en modo presentación y que las notas del expositor estén disponibles.
- [ ] Probar el PDF en el equipo del aula; todas las diapositivas deben verse con fondo oscuro.
- [ ] Comprobar que los diagramas UML se lean a 2–3 metros de distancia.
- [ ] Llevar el guion impreso o en el móvil, con los tiempos acumulados.
- [ ] Tener a mano el repositorio y los diagramas originales por si el jurado pide profundizar.
- [ ] No afirmar resultados medidos: los KPIs son metas del README.
- [ ] No afirmar CI/CD con GitHub Actions ni TikTok en producción.
- [ ] Llevar el `Anexo_UML_Postly` como archivo aparte; no se recorre en los 15 minutos.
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
