# Preguntas probables del jurado — Postly

Respuestas cortas, de 30 a 60 segundos hablados. Las respuestas técnicas citan la ruta del repositorio donde se verifica.

## Tesis

### 1. ¿Cuál es el problema central que resuelve Postly?
Producir y publicar una pieza exigía transferir a mano la misma información entre herramientas desconectadas: IA de texto, de imagen y de video por separado, Metricool para programar y WhatsApp para aprobar. Eso genera demoras, retrabajo, errores de carga y tono de marca inconsistente, y no escala cuando crecen las marcas.

### 2. ¿Por qué el área de Marketing Growth y no otra área?
Es el área usuaria real: gestiona simultáneamente varias marcas, cada una con voz, calendario y canales propios. El diagnóstico (DOP, DAP, Ishikawa, Pareto) se levantó sobre su flujo diario de contenidos, y el beneficio (horas liberadas) se calculó con su volumen: 20 publicaciones mensuales.

### 3. ¿Cómo se construyó la línea base del proceso actual?
Se observó el flujo completo y se registró en el DOP y el DAP: el DAP actual suma 18 actividades y 38 minutos por pieza (8 operaciones, 5 inspecciones, 3 transportes, 1 demora y 1 almacenaje). Los tiempos por actividad están en el Diagrama DAP del expediente; la suma de tiempos cuadra con el total de 38.

### 4. ¿Qué revela el Ishikawa y por qué usar las 6M?
El Ishikawa agrupa las causas en Métodos, Máquinas/Software, Mano de Obra, Materiales/Datos, Medición y Medio Ambiente. Lo crítico: no hay flujo estándar, la aprobación depende de WhatsApp, todo son herramientas aisladas sin APIs, los prompts se redactan por ensayo y error y los activos viven dispersos en discos locales.

### 5. ¿Cómo priorizaron las causas con el Pareto?
Se contaron 60 eventos observados en 17 causas. Las siete primeras concentran 50 eventos, es decir el 83,3 %: publicación manual red por red, aprobaciones por WhatsApp, prompts iterativos, copiado/pegado, herramientas web aisladas, flujo fragmentado sin estándar y falta de integración por APIs. Esas siete definen los requisitos de la solución.

### 6. ¿Por qué el DOP habla de 14 actividades y el DAP de 18?
Porque miden cosas distintas: el DOP solo cuenta operaciones e inspecciones (9 + 5 = 14). El DAP es el análisis completo y agrega 3 transportes, 1 demora y 1 almacenaje: 14 + 4 = 18. No hay contradicción; el DAP es el instrumento adecuado para comparar antes y después, porque la mejora elimina justo esos transportes, la demora y el almacén.

### 7. El README del repositorio menciona una línea base de 45 minutos, pero el DAP mide 38. ¿Cuál vale?
Ambas cifras son compatibles. El README registra el rango diagnóstico observado de 30 a 45 minutos por publicación y usa el extremo alto del rango (45) como supuesto de planificación. El DAP, que es la medición actividad por actividad del expediente, da 38 minutos, dentro de ese rango. Para la evaluación económica se usó el valor medido del DAP: 38 → 5 minutos.

### 8. ¿Cómo se fijó la meta de 5 minutos?
Es el tiempo del DAP del proceso mejorado: generar con IA desde el brief (sin descargas ni subidas), aprobar en la bandeja interna y programar el despacho. La reducción es de 33 minutos por pieza (−86,8 %), equivalente a 11 horas mensuales a 20 publicaciones al mes, unas 132 horas al año.

### 9. ¿Qué errores concretos elimina la propuesta?
Los de carga y migración manual: copiar textos entre plataformas, descargar y renombrar archivos, subir la misma pieza red por red y programarla a mano en cada una. En Postly la media se copia una sola vez a Cloudflare R2 al generar el borrador, y n8n publica por canal desde esa única fuente. Verificable en `docs/backend.md`.

### 10. ¿Cómo se garantiza el tono de marca si genera IA?
Cada marca tiene perfil propio (tono, voz, audiencia, hashtags, paleta y estilo) y plantillas de prompt por marca. Al generar, el sistema recupera ese contexto y construye el prompt con la voz de la marca. Además rige el human-in-the-loop: el borrador lo revisa una persona antes de enviarse a aprobación. Verificable en `apps/api/src/modules/generation/` y `apps/api/src/modules/brand/`.

### 11. ¿Cómo se calculó la inversión de S/ 7,469.40?
Mano de obra de practicante: 480 horas a S/ 12,00 (análisis 60, diseño 80, desarrollo 230, pruebas 60, implementación 40 y soporte 10) = S/ 5,760. Equipos reutilizados: S/ 0. Software: S/ 300 en créditos de Gemini y fal.ai para desarrollo y demo. Otros costos de implementación: S/ 1,309.40 (hospedaje 6 meses, dominio, internet, materiales y traslados). Contingencia: S/ 100. Total: S/ 7,469.40.

### 12. ¿Los costos recurrentes (APIs de IA, hosting) están dentro de esa inversión?
Parcialmente, y así quedó documentado: los S/ 300 de software cubren créditos de IA solo para desarrollo y demo, y en "otros costos" se incluyen 6 meses de hospedaje/VPS, el dominio por un año e internet por 6 meses. No es un presupuesto perpetuo: en el flujo mensual de costos los desembolsos bajan tras la implementación, y el beneficio incorpora S/ 250 mensuales de suscripciones consolidadas que ya no se pagan. Validar precios de APIs y hospedaje antes de escalar es la recomendación 8.5 del informe.

### 13. ¿Por qué no hay VAN ni TIR en la evaluación?
Porque el encargo académico pide el método Beneficio/Costo con flujos referenciales a 12 meses, no un flujo de caja financiero con tasa de descuento: no hay una tasa de oportunidad definida para una empresa real ni flujos monetarios efectivos mes a mes auditados. El B/C = 1,61 (S/ 12,000 de beneficio en 8 meses frente a S/ 7,469.40 de inversión) es el indicador comprometido; calcularlo todo el tiempo posible sería más honesto que inventar una tasa.

### 14. ¿Qué supuestos sostienen el B/C?
Tres: (1) volumen de 20 publicaciones mensuales; (2) ahorro de 33 minutos por pieza, es decir 11 horas mensuales valoradas a S/ 100 por hora; y (3) beneficios desde el mes 4, cuando la plataforma ya está implementada, hasta el mes 11. Si el volumen bajara a la mitad, la recuperación se desplazaría algunos meses, pero el ahorro en suscripciones y reprocesos seguiría empujando el cociente sobre 1.

### 15. ¿Qué metodología de mejora se siguió?
Diagnóstico del proceso actual (DOP, DAP), análisis de causas (Ishikawa 6M) y priorización estadística (Pareto), plan de acción sobre las causas vitales, diseño técnico por fases (análisis de requerimientos, diseño UML, desarrollo, pruebas e implementación) y evaluación técnica y económica beneficio/costo. Está desarrollado capítulo por capítulo en el Trabajo Final.

## Técnicas

### 16. ¿Por qué eligieron casos de uso y estados como UML centrales?
Porque son los dos diagramas que se leen completos desde lejos y se defienden con código: el de casos de uso (`docs/uml/02_casos_uso.puml`) delimita actores y frontera, y el de estados (`docs/uml/07_estados_publication.puml`) muestra el ciclo de vida con sus reglas. La secuencia de despacho (`docs/uml/06_secuencia_despacho.puml`) tiene nueve participantes y queda en el apéndice.

### 17. ¿Qué diferencia hay entre el resumen CU01–CU09 y las vistas CU01–CU21?
Son dos numeraciones distintas a propósito: CU01–CU09 es el resumen por actor de `docs/uml/02_casos_uso.puml`; CU01–CU21 agrupa por procesos P1–P5 en `docs/uml/02b_casos_uso_procesos.puml` y sus vistas por actor `02c`, `02d` y `02e`. El propio diagrama advierte que no deben mezclarse códigos sin aclarar la fuente.

### 18. ¿Cómo se implementó la aprobación human-in-the-loop?
El estado PENDING_APPROVAL solo lo resuelve un ADMIN: aprobar pasa a SCHEDULED con auditoría (quién, cuándo y fecha programada) y rechazar devuelve a DRAFT con observación. Sin al menos un canal destino el envío responde 400. Verificable en `apps/api/src/modules/publications/application/approve-publication.use-case.ts`, `reject-publication.use-case.ts` y `submit-publication.use-case.ts`.

### 19. ¿Cómo evita n8n publicar dos veces la misma pieza?
Con reclamo atómico: `POST /api/v1/dispatch/claim` expira leases vencidos, marca la publicación PROCESSING con un lease de 15 minutos y un dispatchAttemptId; el reporte con un intento viejo responde 409 y un duplicado con el mismo estado es idempotente. Verificable en `apps/api/src/modules/dispatch/` y descrito en `docs/n8n.md`.

### 20. ¿Qué pasa si Meta (Facebook/Instagram) falla al publicar?
Cada destino reporta SUCCESS o FAILED por separado: si un canal falla, la pieza cierra PARTIAL y solo se reintenta ese target cuando el fallo está clasificado como reintentable, con un máximo de tres intentos manuales. Si el resultado es incierto (UNKNOWN_OUTCOME) no se reintenta a ciegas para no duplicar la publicación. Verificable en `docs/uml/07_estados_publication.puml` y `apps/api/src/modules/publications/domain/`.

### 21. ¿Cómo se protegen las credenciales de las redes?
Los tokens de cuentas conectadas se guardan cifrados con AES-256-GCM y solo se descifran en el momento del despacho, en el servidor. La configuración de IA (claves de Gemini/fal.ai) es exclusiva del rol ADMIN y nunca llega al navegador del equipo operativo. Detalle en `docs/backend.md` y `docs/deployment.md`.

### 22. ¿Cómo se autentica cada actor?
El usuario entra con JWT en cookie HttpOnly, validado por guard antes del controlador. n8n, en cambio, es un actor de sistema: usa el header `x-api-key` validado por `N8nApiKeyGuard`, sin JWT de usuario. Verificable en `apps/api/src/modules/auth/` y `apps/api/src/modules/dispatch/infrastructure/n8n-api-key.guard.ts`.

### 23. ¿Por qué PostgreSQL y qué tablas son el núcleo?
Porque el dominio es relacional y con auditoría: usuarios, marcas, publicaciones, destinos por publicación, cuentas conectadas, métricas por destino, fallos y auditoría de transiciones. El DER físico con 15 tablas y 12 enumeraciones está en `docs/uml/03d_der_postgresql.puml` y su fuente es `packages/database/prisma/schema.prisma`.

### 24. ¿Qué hace exactamente la IA generativa y qué no decide?
Gemini genera el copy y fal.ai la imagen o el video, siempre desde el contexto de la marca y una plantilla de prompt; la media se copia a Cloudflare R2 y solo entonces se crea el borrador. Qué se publica y cuándo lo decide una persona (aprobación ADMIN); la IA propone, el sistema no publica solo. Verificable en `apps/api/src/modules/generation/` y `docs/n8n.md`.

### 25. ¿Por qué n8n y no un cron interno o una cola propia?
Porque separa la orquestación visual de canales externos del dominio de negocio: Postly decide qué está aprobado y reclama atómicamente, n8n ejecuta contra cada red y reporta. Los workflows versionados están en `docs/n8n/post-content.workflow.json` y `docs/n8n/collect-metrics.workflow.json`, documentados en `docs/n8n.md`.

### 26. ¿Cómo está desplegado y por qué esas piezas gratuitas?
Topología multi-cloud ya desplegada: frontend en Cloudflare Workers, API en Render, PostgreSQL en Supabase, medios en Cloudflare R2 y n8n en Oracle Cloud Always Free. Se eligieron capas gratuitas o de bajo costo porque el presupuesto del proyecto es de práctica pre-profesional y el MVP debía operar sin gasto mensual fijo; la decisión y sus límites están en `docs/deployment.md`.

### 27. ¿Qué pruebas se ejecutaron?
Pruebas unitarias de los casos de uso críticos (generación del borrador, aprobación, reclamo de despacho y reporte por destino) y pruebas de extremo a extremo del flujo principal, más la evidencia de implementación con capturas de la aplicación en funcionamiento. El detalle por fase está en `docs/backend.md` y en las suites bajo `apps/api/` y `apps/web/`.

### 28. ¿Qué decisiones de diseño fueron las más difíciles?
Tres: (1) que el CLAIM lo gobierne el backend y n8n solo ejecute, para mantener una única fuente de verdad del estado; (2) guardar copy y media obligatorios ya en el DRAFT, para que ningún borrador nazca incompleto; y (3) tratar cada destino como unidad independiente con su propio estado, métricas y fallo, en vez de publicar la pieza como un todo.

### 29. ¿Qué limitaciones reconocen?
LinkedIn y TikTok no forman parte del despacho automático en esta fase (LinkedIn queda para verificación y fase posterior). El resultado incierto ante una red no se reintenta automáticamente. Y los precios de APIs y hospedaje deben validarse antes de escalar el volumen, porque la valorización actual es referencial para el MVP.

### 30. Si volvieras a hacerlo, ¿qué cambiarías y qué falta para producción?
Cambiaría dos cosas: medir tiempos reales en producción desde el primer mes (hoy la línea base es del diagnóstico) y automatizar la renovación de tokens de Meta antes de que venzan. Para producción formal faltan monitoreo con alertas sobre los workflows de n8n, respaldos programados y verificados de PostgreSQL, y un presupuesto recurrente aprobado para APIs y hospedaje más allá de los primeros seis meses.
