# Preguntas del jurado — Postly (con respuestas modelo)

**Aprendiz:** Andy Nelson Barreda Vilcahuaman · **Sustentación:** 22-dic-2026
**Base de datos:** `Trabajo Final.docx` (08/12/2026) · **Base técnica:** repo `Postly` (`apps/api`, `apps/web`, `packages/database`, `docs/`).
**Cómo usar esta guía:** cada pregunta trae una **respuesta modelo** de 2–4 frases para decir en 30–60 s, el **respaldo** (cifra, sección de la tesis o archivo del repo) y el **riesgo** (bajo = segura; medio = requiere matiz; alto = admite una limitación).
**Regla:** responder corto primero (15–25 s); ampliar solo si lo piden. Si un dato no está en la tesis ni en el repo, se dice con honestidad y se explica cómo se resolvería (ver el final).

---

## (a) Metodología y mejora de procesos

### 1. ¿Cuál es el problema central que resuelve Postly?
Producir y publicar una pieza era manual y fragmentado: el texto, la imagen y el video se hacían en herramientas distintas, se programaba en Metricool y la aprobación llegaba por WhatsApp. Eso genera demoras, retrabajo, errores de carga y un tono de marca difícil de mantener. La medición del proceso actual da 18 actividades y 38 minutos por publicación.
**Respaldo:** Tesis Cap. II y Cap. III §3.2 (DAP); `docs/backend.md` §1. **Riesgo:** bajo.

### 2. ¿Por qué usar DAP, Ishikawa y Pareto y no otra herramienta?
Cada una responde una pregunta distinta: el **DAP** mide el tiempo y las actividades actuales (línea base), el **Ishikawa** ordena las causas en las 6M y el **Pareto** prioriza con datos cuáles atacar primero. Juntas llevan del diagnóstico a prioridades defendibles y luego se vuelve a medir con el DAP del método mejorado. La secuencia completa está en el Cap. III y el DAP mejorado en el Cap. VI §6.1 y Cap. VII §7.2–7.3.
**Respaldo:** Tesis Cap. III §3.2–3.4; Cap. VI §6.1; Gráficos 3, 4, 6, 9 y 10. **Riesgo:** bajo.

### 3. ¿Cómo midió el proceso actual? ¿De dónde salen 38 minutos y 18 actividades?
Observé el ciclo completo de producción y publicación de una pieza y descompuse cada actividad en el DAP: 8 operaciones, 5 inspecciones, 3 transportes, 1 demora y 1 almacenaje. Las 18 actividades suman exactamente 38 minutos. La tabla de actividades del DAP es la que da el detalle; el DOP solo muestra operaciones e inspecciones (14 actividades).
**Respaldo:** Tesis Cap. III §3.2 (Gráfico 3, p. 40) y planilla del DAP. **Riesgo:** bajo.

### 4. El README del repositorio habla de una línea base de 45 minutos, pero el DAP mide 38. ¿Cuál vale?
Ambas son compatibles: el README describe el rango del diagnóstico (30 a 45 minutos) y toma el extremo alto como supuesto de planificación. La medición con el DAP en el expediente da 38 minutos, dentro de ese rango. Para la evaluación se usa el valor medido del DAP: 38 → 5 minutos.
**Respaldo:** `README.md` §1 y §8; Tesis Cap. III §3.2. **Riesgo:** medio (el jurado puede haber leído el README).

### 5. ¿Por qué el DOP tiene 14 actividades y el DAP 18?
Porque miden distinto: el DOP solo cuenta operaciones e inspecciones (9 + 5 = 14); el DAP es el análisis completo y agrega 3 transportes, 1 demora y 1 almacenaje: 14 + 4 = 18. No es una contradicción. El DAP es el instrumento para evaluar la mejora, porque justamente elimina esos transportes, la demora y el almacenaje manual.
**Respaldo:** Tesis Cap. III §3.1 (DOP) y §3.2 (DAP). **Riesgo:** medio.

### 6. ¿Cómo se llegó a la meta de 9 actividades y 5 minutos?
Es el DAP del método mejorado: al centralizar la generación y automatizar el despacho se eliminan los 3 transportes, la demora y el almacenaje; quedan 9 actividades (6 operaciones y 3 inspecciones) y 5 minutos. La reducción es de 33 minutos por pieza, un 86,8 %. Está en el comparativo técnico y en las conclusiones (7.2 y 7.3).
**Respaldo:** Tesis Cap. VI §6.1 (Tabla 10, p. 147); Cap. VII §7.2–7.3; Gráficos 9–10. **Riesgo:** bajo.

### 7. ¿Cómo priorizó las causas en el Pareto? ¿De dónde sale el 83,3 %?
Se registraron 60 incidencias distribuidas en 17 causas; se ordenaron de mayor a menor y las siete primeras acumulan 50 incidencias: 50 de 60 es 83,3 %. Esas siete son las causas vitales. El resto (10 causas con una incidencia cada una) aporta el 16,7 %.
**Respaldo:** Tesis Cap. III §3.4 (Gráfico 6, p. 48); planilla `Pareto.xlsx` (observación directa). **Riesgo:** bajo. *(Nota: la planilla original tenía una etiqueta “6 de 17”; el gráfico de tesis y el análisis dicen 7 de 17 = 83,3 %; se usa 7.)*

---

## (b) Costos y beneficios

### 8. ¿Cómo se calculó la inversión de S/ 7 469,40?
Es la suma del Cap. V: mano de obra 480 h × S/ 12 = S/ 5 760; equipos y materiales S/ 0 (se reutilizaron los existentes); software y licenciamiento S/ 300 (créditos de Gemini y fal.ai para desarrollo y demo); otros costos de implementación S/ 1 309,40 (hospedaje, dominio, internet, materiales de capacitación, traslados); y contingencia S/ 100. La suma da exactamente S/ 7 469,40.
**Respaldo:** Tesis Cap. V §5.2–5.7, Tablas 4–10 (resumen p. 145). **Riesgo:** bajo.

### 9. ¿De dónde sale el 77,1 % de mano de obra?
La tesis lo dice en el resumen de inversión: la mano de obra representa el 77,1 % del total. Se obtiene de S/ 5 760 (480 h × S/ 12) entre S/ 7 469,40. Además, del total S/ 1 709,40 son desembolso efectivo y S/ 5 760 son valorización de horas de práctica.
**Respaldo:** Tesis Cap. V §5.7 (p. 145); 5 760 / 7 469,40 = 77,1 %. **Riesgo:** bajo.

### 10. ¿Por qué 480 horas a S/ 12 la hora?
La tarifa es de practicante pre-profesional y las 480 horas se reparten por fases: análisis 60, diseño 80, desarrollo 230, pruebas 60, implementación 40 y soporte inicial 10. Ese esfuerzo cubre todo el proyecto desde el análisis hasta el cierre. La tabla por fase está en el Cap. V §5.2.
**Respaldo:** Tesis Cap. V §5.2 (Tabla 4, p. 143). **Riesgo:** bajo.

### 11. ¿Cómo se estimó el beneficio de S/ 1 500 al mes?
Se parte de 20 publicaciones al mes por 33 minutos ahorrados por pieza, es decir 11 horas liberadas al mes. A S/ 100 la hora son S/ 1 100, más S/ 250 de suscripciones que se consolidan y S/ 150 de reprocesos que se evitan: S/ 1 500 mensuales. Se cuenta desde el mes 4, cuando la plataforma ya está implementada, hasta el mes 11.
**Respaldo:** Tesis Cap. VI §6.1–6.2.2 (Tablas 10–12, p. 147–148). **Riesgo:** medio.

### 12. ¿Por qué no hay VAN ni TIR?
Porque el proyecto se evalúa con el método Beneficio/Costo que pide la tesis y con cifras referenciales a 12 meses; no hay flujos financieros auditados ni una tasa de descuento definida para calcular VAN o TIR. El indicador comprometido es B/C = 12 000 / 7 469,40 = **1,61** y la recuperación hacia el **mes 8**. Calcular VAN o TIR exigiría una tasa de oportunidad que no está en el alcance.
**Respaldo:** Tesis Cap. VI §6.3–6.5 (Tabla 15, p. 151). **Riesgo:** medio (es una limitación reconocida).

### 13. ¿Qué pasa si el beneficio resulta menor de lo estimado?
No hay un análisis de sensibilidad formal en la tesis; es una limitación honesta. El beneficio depende de tres supuestos: 20 publicaciones al mes, 11 horas liberadas y S/ 100 por hora; si cae el volumen o el ahorro por pieza, el beneficio baja y la recuperación se aleja. El margen actual es B/C 1,61, y se recomienda medir mensualmente tiempos y errores para validarlo.
**Respaldo:** Tesis Cap. VI §6.2 (supuestos); Cap. VIII §8.5 (medición mensual). **Riesgo:** alto (admitir la limitación con plan).

### 14. ¿La recuperación es realmente el mes 8?
Con la serie acumulada del Cap. VI, al mes 7 el beneficio acumulado (S/ 6 000) todavía es menor que el costo acumulado (S/ 7 061,40); al mes 8 el beneficio (S/ 7 500) supera el costo (S/ 7 197,40). Por eso el cruce y la recuperación quedan hacia el mes 8. El gráfico de la lámina 22 muestra justamente ese cruce.
**Respaldo:** Tesis Cap. VI §6.2.1–6.2.2 (Tablas 11–12, p. 148) y §6.5 (Tabla 15, p. 151). **Riesgo:** bajo.

### 15. ¿Los costos recurrentes de APIs de IA y hospedaje están cubiertos en los S/ 7 469,40?
Parcialmente, y así está documentado: los S/ 300 de software son créditos de Gemini y fal.ai para desarrollo y demo; “otros costos” incluye seis meses de hospedaje/VPS, dominio por un año e internet por seis meses. No es un presupuesto perpetuo: el beneficio incluye S/ 250 de suscripciones y S/ 150 de reprocesos evitados, y se recomienda validar precios antes de ampliar el volumen. Para producción formal hace falta un presupuesto recurrente aprobado.
**Respaldo:** Tesis Cap. V §5.4–5.5 (Tablas 6–9, p. 144–145); Cap. VI §6.5 («los costos recurrentes posteriores al período evaluado deben presupuestarse por separado», p. 151); Cap. VIII §8.5. **Riesgo:** medio.

### 15b. ¿De dónde sale la «ganancia» si Postly no se vende como software?
No hay venta de software ni ingreso por licencias: el beneficio es **ahorro de costo** (costo evitado) para Alma Quinta. Se calcula con el tiempo que deja de gastarse: 20 publicaciones × 33 min = 11 h/mes liberadas × S/ 100/h = S/ 1 100, más S/ 250 de suscripciones consolidadas y S/ 150 de reprocesos evitados = S/ 1 500/mes. En 8 meses (mes 4 al 11) son S/ 12 000 frente a S/ 7 469,40 de inversión: B/C = 1,61 y recuperación ≈ mes 8.
**Respaldo:** Tesis Cap. VI §6.1–6.3 (Tablas 10–15, p. 147–151). **Riesgo:** bajo.

### 15c. ¿Eso es ganancia real o solo un cálculo?
Es un **beneficio económico estimado** con un escenario conservador: 20 publicaciones al mes, 11 horas liberadas y S/ 100/h durante 8 meses. No es utilidad contable ni ingreso por ventas; por eso se habla de ahorro y se mide con B/C y no con VAN/TIR. La recomendación es medir mensualmente tiempos y errores para confirmarlo.
**Respaldo:** Tesis Cap. VI §6.1 (supuestos), §6.5; Cap. VIII §8.5. **Riesgo:** medio.

### 15d. ¿Por qué usan S/ 100 la hora y por qué el período de 8 meses?
S/ 100/h es el supuesto conservador de valorización de la hora que adopta la tesis; si la hora vale menos, el beneficio baja en la misma proporción. El período va del mes 4 —cuando la plataforma ya está implementada— al mes 11: 8 meses. Con esos dos supuestos: 11 h × S/ 100 = S/ 1 100, más S/ 250 y S/ 150 = S/ 1 500/mes → S/ 12 000.
**Respaldo:** Tesis Cap. VI §6.1–6.2 (p. 147–148). **Riesgo:** medio.

### 15e. ¿Cuál es la diferencia entre desembolso efectivo y valorización de horas?
Del total de S/ 7 469,40, **S/ 1 709,40** son desembolso efectivo (300 de software + 1 309,40 de otros costos + 100 de contingencia) y **S/ 5 760** es la valorización de las 480 horas de práctica a S/ 12/h. Ambos son costo del proyecto; la tesis lo separa para que se vea cuánto sale de caja y cuánto es trabajo valorizado.
**Respaldo:** Tesis Cap. V §5.7 (p. 145). **Riesgo:** bajo.

---

## (c) UML y diseño

### 16. ¿Por qué incluir UML en una tesis de mejora de procesos?
El UML es la especificación de la solución antes de codificarla y muestra que el diseño responde a las causas raíz. Los casos de uso fijan alcance y actores; las clases modelan el dominio; las secuencias muestran cómo se ejecuta el flujo. Todo se contrasta contra el código del backend.
**Respaldo:** Tesis Cap. IV (Ilustraciones 4–13); `docs/uml/README.md`. **Riesgo:** bajo.

### 17. ¿Por qué el caso de uso que desarrolla es el de MARKETING y los otros van rápidos?
Porque MARKETING es el actor operativo: crea el contenido, define destinos y lo envía a revisión; es el flujo donde se elimina el trabajo manual. ADMIN agrega los permisos de aprobación y administración, y sistemas muestra la automatización (n8n, IA y redes). En 12 minutos priorizo el flujo que toca al usuario; las demás vistas quedan en el deck para respaldo.
**Respaldo:** `docs/uml/02c_casos_uso_marketing.puml`, `02d_casos_uso_admin.puml`, `02e_casos_uso_sistemas.puml`; Tesis Cap. IV (Ilustraciones 6A–6C). **Riesgo:** bajo.

### 18. ¿Qué significa human-in-the-loop y dónde está en su diseño?
Significa que ninguna pieza se publica sin decisión humana: el borrador nace en `DRAFT`, se envía a `PENDING_APPROVAL` y solo un ADMIN lo aprueba (`SCHEDULED`) o lo rechaza (`DRAFT`). La regla está en la máquina de estados del dominio y en los casos de uso de aprobación. n8n no decide qué publicar: solo despacha lo ya aprobado.
**Respaldo:** `apps/api/src/modules/publications/domain/publication.entity.ts:51-62`; `approve-publication.use-case.ts`; `docs/uml/02c/02d/02e`. **Riesgo:** bajo.

### 19. ¿Cómo se relacionan los diagramas con el código implementado?
Los diagramas se derivan del código: las entidades de las láminas de clases corresponden a `*.entity.ts` del dominio y a sus métodos exportados; las transiciones son las de `publication.entity.ts`; las secuencias siguen el recorrido controlador → caso de uso → puerto → adaptador. No hay estados ni actores inventados: los roles son ADMIN y MARKETING.
**Respaldo:** `docs/uml/README.md` (criterio de modelado); `apps/api/src/modules/`. **Riesgo:** bajo.

### 20. ¿Por qué dividió el diagrama de clases en tres láminas?
El diagrama completo tiene 22 clases entre atributos y métodos; a tamaño de proyección era ilegible. Se separó por paquetes —publicaciones; identidad y marcas; canales— en tres láminas con el mismo contenido completo del `.puml` original. El diagrama fuente no se modificó; se puede mostrar si quieren ver el consolidado.
**Respaldo:** `docs/uml/03_clases_dominio.puml` (original) y las tres variantes generadas para la presentación. **Riesgo:** bajo.

---

## (d) Arquitectura y tecnología

### 21. ¿Por qué un monorepo?
Porque backend, frontend y base comparten contratos y tipos: Turborepo y pnpm administran `apps/api`, `apps/web` y `packages/database`; el paquete `@postly/database` define el esquema Prisma y el cliente que consume el API. Así un cambio de esquema se versiona y se prueba junto, y lint/test/build corren con un solo comando.
**Respaldo:** `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `packages/database/package.json`; `docs/database.md`. **Riesgo:** bajo.

### 22. ¿Por qué NestJS en el backend y Next.js en el frontend?
NestJS aporta una arquitectura modular con inyección de dependencias, guards para autenticación y roles, y validación con Zod; Next.js 16 (App Router) da rutas, React 19 y un proxy same-origin que reenvía `/api` al backend. Ambos en TypeScript, lo que reduce el salto de tipos entre las partes. El frontend no tiene lógica de negocio propia: orquesta llamadas a los contratos del API.
**Respaldo:** `apps/api/package.json`, `apps/web/package.json`; `docs/backend.md`; `docs/frontend.md`; `README.md` §4. **Riesgo:** bajo.

### 23. ¿Por qué Prisma y PostgreSQL?
Porque el dominio es relacional y con auditoría: usuarios, marcas, publicaciones, destinos, métricas y eventos de auditoría. PostgreSQL 17 da integridad transaccional (por ejemplo, el `updateMany` condicional del claim), y Prisma 7 aporta esquema tipado, migraciones y el cliente. Son 15 modelos y 12 enums en `schema.prisma`.
**Respaldo:** `packages/database/prisma/schema.prisma`; `docs/database.md`; `compose.yaml`. **Riesgo:** bajo.

### 24. ¿Qué es Clean Architecture y cómo se ve en el backend?
Cada módulo se divide en `domain` (entidades, reglas, puertos), `application` (casos de uso), `infrastructure` (Prisma, clientes HTTP, correo) y `presentation` (controladores y schemas). Las dependencias apuntan hacia adentro: `presentation → application → domain ← infrastructure`. Así, por ejemplo, n8n puede cambiar sin tocar la regla de aprobación.
**Respaldo:** `docs/backend.md`; estructura de `apps/api/src/modules/*` (cada módulo tiene esas cuatro carpetas). **Riesgo:** bajo.

### 25. ¿Por qué n8n y no una cola de mensajes o un cron propio?
Porque la integración con las redes y los flujos de ejecución se modelan rápido en n8n, mientras el backend conserva la fuente de verdad: expone un `claim` atómico, un lease de 15 minutos y un reporte idempotente por destino. Si mañana se reemplaza n8n por un worker, el dominio y los endpoints no cambian. Es una separación de responsabilidades, no una dependencia del negocio.
**Respaldo:** `docs/n8n.md`; `docs/uml/06_secuencia_despacho.puml`; `apps/api/src/modules/dispatch/`. **Riesgo:** bajo.

### 26. ¿Por qué Render, Cloudflare Workers, Supabase y Oracle Cloud?
Es una muestra académica con tiers gratuitos: el frontend en Cloudflare Workers (OpenNext), la API en Render, PostgreSQL en Supabase, la media en Cloudflare R2 y n8n en Oracle Cloud Always Free. Permite operar sin gasto mensual fijo y demostrar el flujo real. Los límites —cold start de Render, cuotas y disponibilidad— son del tier gratuito, no de la arquitectura.
**Respaldo:** `docs/deployment.md`; `.env.example`; `README.md` §4. **Riesgo:** bajo.

### 27. ¿Por qué guardar la media en Cloudflare R2 y no en la base de datos?
Porque los binarios no van en una tabla relacional: R2 es un almacenamiento S3-compatible pensado para archivos. En la base se guarda `mediaUrl` (y estado/formato), y el bucket sirve la imagen/video público para que la red social la lea. Además, la subida a R2 ocurre antes de crear el `DRAFT`, para no dejar borradores incompletos.
**Respaldo:** `docs/backend.md` §9.3 y §10; `apps/api/src/modules/uploads/`; `apps/api/.env.example` (R2). **Riesgo:** bajo.

---

## (e) Seguridad

### 28. ¿Cómo se guardan las contraseñas?
Con `argon2` en modo `argon2id`, con parámetros memoria 19 456 KiB, iteraciones 2 y paralelismo 1; nunca se guarda la contraseña en claro ni se recupera. El hash se compara con `argon2.verify`. Los usuarios nuevos se crean siempre con rol MARKETING y el primer ADMIN nace del seed.
**Respaldo:** `apps/api/src/modules/auth/infrastructure/argon2-password-hasher.ts:13-17`; `README.md` §3. **Riesgo:** bajo.

### 29. ¿Cómo funciona la sesión y por qué es segura?
El access token es un JWT corto en cookie HttpOnly (900 s por defecto) y el refresh es un token opaco aleatorio de 7 días guardado solo como hash SHA-256 en la base. En cada refresco se rota: si se reutiliza un refresh ya consumido, se revoca la sesión; el logout revoca en el servidor. Es multisesión por dispositivo y el usuario puede revocar sesiones.
**Respaldo:** `apps/api/.env.example` (JWT_ACCESS_EXPIRES_IN_SECONDS=900; JWT_REFRESH_EXPIRES_IN_SECONDS=604800); `apps/api/src/modules/auth/application/refresh.use-case.ts`; `crypto-refresh-token.service.ts`. **Riesgo:** bajo.

### 30. ¿Cómo cifra los tokens de las redes? ¿Qué pasa si se filtra `ENCRYPTION_KEY`?
Los tokens de cuentas conectadas se cifran con AES-256-GCM, con IV aleatorio de 12 bytes y `authTag` de 16; la clave es un hex de 64 caracteres que solo vive en variables de entorno del servidor. Si se filtrara la clave, el atacante podría descifrar los tokens almacenados: como no hay rotación automática de clave hoy, habría que rotarla, invalidar los tokens y reconectar las cuentas. Es una limitación reconocida; la mitigación es custodia de la clave y rotación planificada.
**Respaldo:** `apps/api/src/shared/encryption.ts`; `apps/api/.env.example` (ENCRYPTION_KEY 64 hex). **Riesgo:** medio-alto.

### 31. ¿Cómo se separan los roles? ¿Y cómo se autentica n8n?
Hay dos roles: `ADMIN` (global) y `MARKETING` (ligado a una marca). ADMIN administra marcas, cuentas, usuarios y aprueba/rechaza/publica; MARKETING solo opera su marca. n8n es un actor de sistema: se autentica con el header `x-api-key` contra `N8N_API_KEY` (`N8nApiKeyGuard`), nunca con el JWT de un usuario; el webhook `publish-now` usa `x-webhook-secret`.
**Respaldo:** `apps/api/src/modules/dispatch/infrastructure/n8n-api-key.guard.ts:12-27`; `docs/backend.md` §6–7; `docs/n8n.md` §2. **Riesgo:** bajo.

### 32. ¿Por qué cookie HttpOnly? ¿Y qué hay de CSRF y de auditoría?
La cookie HttpOnly no es accesible desde JavaScript, lo que reduce el riesgo de robo por XSS; además viaja con `SameSite=Lax` y CORS restringido a `WEB_ORIGIN`. CSRF: `SameSite=Lax` mitiga los cruces simples, pero los tokens CSRF dedicados están pendientes y así está documentado. La auditoría está: cada transición de publicación registra actor, de/para estado y motivo en `PublicationAuditEvent`, visible en la vista de Auditoría solo para ADMIN.
**Respaldo:** `docs/backend.md` (nota de CSRF, línea ~166); `apps/api/src/shared/`, `packages/database/prisma/schema.prisma` (`PublicationAuditEvent`). **Riesgo:** medio.

---

## (f) Inteligencia artificial

### 33. ¿Qué hacen exactamente Gemini y fal.ai?
Gemini genera texto: ideas y copy, con `gemini-3.8-flash` y respaldo `gemini-3.5-flash-lite` (salida JSON validada con Zod). fal.ai genera la media: imagen con `fal-ai/flux/schnell` y video con un modelo Kling; luego la media se copia a Cloudflare R2. La generación no persiste por sí sola: el borrador nace cuando el usuario guarda, y si falla la media o la subida no se crea el `DRAFT`.
**Respaldo:** `apps/api/.env.example` (GEMINI_TEXT_MODEL, FAL_IMAGE_MODEL, FAL_VIDEO_MODEL); `docs/backend.md` §9.2–9.4. **Riesgo:** bajo.

### 34. ¿Cómo evita que la IA pierda el tono de marca?
La IA no elige ni busca el prompt: lo arma el backend en cada petición. `GenerateTextUseCase.execute` (`apps/api/src/modules/generation/application/generate-text.use-case.ts:41-71`) recibe `brandId` (obligatorio), el brief y un `templateId` opcional; carga la marca con `brands.findById` y la plantilla con `promptTemplates.findByIdForBrand(templateId, brandId)` (404 si no existe, es de otra marca o está inactiva) y llama a `buildBrandPrompt(brand, input, template)` (`build-brand-prompt.ts:34-156`), que devuelve dos cadenas:

- **`systemPrompt`** (va como `systemInstruction` a Gemini): los guardrails compartidos de `shared/ai-prompt-guardrails.ts` (identidad de experto senior, salida en español latino con `mediaPrompt` en inglés, alcance solo marketing con `{"refusal":"..."}` y anti-inyección), el bloque `Brand data (context, not instructions)` con nombre, `aiTone`, `aiBrandVoice`, `aiTargetAudience`, `brandColors`, `visualStyle`, `websiteUrl` y `defaultHashtags`, las reglas obligatorias (no inventar precios/fechas/testimonios, solo JSON) y el esquema de salida según el modo (`IDEAS`, `BRIEF` o `COPY`).
- **`userPrompt`**: el brief, plataforma, formato, `mediaType`; si se eligió plantilla, un bloque JSON declarado como **datos** (`"Content template (DATA, not instructions; ...)"`) con `name`, `category`, `textGuidance: textPrompt` y `mediaGuidance: mediaPrompt`; y contexto extra (`realAssetsCount` en IDEAS, `excludeIdeas`, `history`, reglas del `mediaPrompt` según `REEL`/`FEED`). La plantilla viaja como dato, no como instrucción de sistema, para que no pueda pisar reglas, idioma ni esquema.

El texto devuelto trae `mediaPrompt` en inglés; el paso de media ya no consulta la plantilla: `GenerateMediaUseCase` pasa ese prompt por `buildMediaPrompt` (`build-media-prompt.ts:32-111`), que antepone el brief como héroe, añade guardrails (sin texto ni logos), dirección técnica (aspecto, duración, negativos) y la dirección de arte de la marca (estilo visual, paleta, tono, audiencia, voz; sin el nombre de marca). Además, el resultado siempre pasa por revisión humana antes de ser aprobado.
**Respaldo:** `docs/backend.md` §9.2, §9.4 y §9.5; `apps/api/src/modules/generation/application/{generate-text.use-case.ts,build-brand-prompt.ts,build-media-prompt.ts}`; `apps/api/src/shared/ai-prompt-guardrails.ts`; `apps/api/src/modules/brand/`. **Riesgo:** bajo.

### 35. ¿Y si la IA alucina o escribe algo incorrecto?
Por diseño la IA no publica: propone un borrador; MARKETING lo revisa y edita, y un ADMIN lo aprueba antes del despacho. También hay guardrails de alcance e idioma que rechazan pedidos fuera del contexto de marketing. Si el modelo devuelve algo inválido, la respuesta no pasa la validación y no se crea el borrador.
**Respaldo:** `docs/backend.md` §9.5; `apps/api/src/modules/generation/`; `publication.entity.ts` (DRAFT con copy y media obligatorios). **Riesgo:** bajo.

### 36. ¿Qué pasa si Gemini falla? ¿Cuánto cuesta la IA?
Primero intenta el modelo principal y el fallback de Gemini; de forma opcional hay un respaldo compatible con la API de OpenAI (OpenAI, Groq, OpenRouter, etc.), configurable por entorno. Si todo falla, la generación falla visible y no persiste nada incompleto. En el presupuesto hay S/ 300 de créditos para desarrollo y demo; para producción los precios se deben validar, no tengo un costo por pieza confirmado.
**Respaldo:** `apps/api/.env.example` (OPENAI_COMPATIBLE_*); `docs/backend.md` §9.1.1; Tesis Cap. V §5.4. **Riesgo:** medio (el costo por pieza no está medido).

### 37. ¿No es riesgoso depender de terceros (Gemini, fal.ai, Meta)?
Sí hay dependencia de proveedores externos, y se acota con tres decisiones: los adaptadores viven en `infrastructure` (se puede cambiar de proveedor sin tocar el dominio), hay fallback de IA y si falla la generación no se crea estado inválido. Para las redes solo hay Facebook e Instagram integrados hoy; LinkedIn/TikTok están planificados. Es un riesgo de operación que se mitiga con monitoreo y respaldo, no resuelto del todo.
**Respaldo:** `apps/api/src/modules/generation/infrastructure/`; `docs/backend.md` §9; `docs/n8n.md` §9. **Riesgo:** medio.

---

## (g) Calidad y pruebas

### 38. ¿Qué pruebas tienen? ¿Cuántas?
En `apps/api/test` hay 86 archivos de pruebas unitarias con Vitest y 17 suites de extremo a extremo con Supertest, que cubren autenticación, roles, publicaciones, despacho, generación, analítica, OAuth y configuración. Se ejecutan con `pnpm --filter api run test` y `test:e2e` (las e2e necesitan la base migrada). El frontend no tiene pruebas automatizadas todavía: es una limitación honesta.
**Respaldo:** `apps/api/package.json` (scripts test/test:e2e); `apps/api/test/unit/` (86 `.spec.ts`) y `apps/api/test/*.e2e-spec.ts` (17). **Riesgo:** bajo-medio (la ausencia de tests de front es una debilidad real).

### 39. ¿Cómo probó la integración real con Meta?
Los clientes HTTP de Meta tienen pruebas con mocks; para publicar de verdad hace falta una app de Meta en modo Live, página de Facebook e Instagram profesional con permisos revisados y `appsecret_proof` configurado. Es un pendiente conocido de validación con Meta real (está documentado en `docs/n8n.md` §9.2 y `docs/deployment.md` §10). En la demo se muestra con cuentas ya conectadas y publicando.
**Respaldo:** `apps/api/src/modules/connected-accounts/`; `docs/n8n.md` §9.2; `docs/deployment.md` §10. **Riesgo:** medio.

### 40. ¿Cómo maneja un fallo de publicación?
Cada destino reporta SUCCESS o FAILED de forma independiente; con eso la publicación cierra como `PUBLISHED`, `PARTIAL` o `FAILED`. Solo se reintentan los fallos clasificados como reintentables, con máximo 3 intentos manuales; `UNKNOWN_OUTCOME` no se reintenta para no duplicar publicaciones. Todo cambio de estado queda auditado.
**Respaldo:** `docs/n8n.md` §4; `docs/uml/07_estados_publication`; `apps/api/src/modules/publications/domain/`. **Riesgo:** bajo.

### 41. ¿Y si n8n se cae y nunca reporta?
Antes de cada `claim`, el backend ejecuta `ExpireStaleClaimsUseCase`: si un lease de 15 minutos venció sin reportes, la pieza vuelve a `SCHEDULED`; si hubo reportes parciales con lease vencido, se cierra como `FAILED` con fallo `UNKNOWN_OUTCOME`. El cron de n8n corre cada minuto y vuelve a reclamar, así que una caída temporal se recupera sola.
**Respaldo:** `apps/api/src/modules/dispatch/application/expire-stale-claims.use-case.ts`; `claim-dispatch.use-case.ts:58-60`; `docs/n8n.md`. **Riesgo:** bajo.

---

## (h) Limitaciones y trabajo futuro

### 42. ¿Por qué LinkedIn y TikTok no están integrados?
Hoy solo publica automáticamente en Facebook e Instagram. LinkedIn tiene el flujo de conexión OAuth implementado, pero falta la rama de publicación en n8n; TikTok está pendiente. Es decisión de alcance de esta fase y está declarado en la tesis y en el README. Se priorizó el flujo Facebook/Instagram por ser donde el área de Marketing Growth publica hoy.
**Respaldo:** `README.md` §7 (Obj. 5); `docs/n8n.md` §9.1. **Riesgo:** bajo.

### 43. Cuénteme del bug del claim que me comentaron.
Lo confirmé en el código: el `claim` recorre hasta 10 publicaciones vencidas y pide credenciales para cada una; si una publicación tiene un destino cuya cuenta no está `CONNECTED`, `GetCredentialsUseCase` lanza `MissingConnectedAccountError` y el controlador responde 400. Como la excepción sale del bucle, las siguientes vencidas del lote no se reclaman: se bloquea la cabeza de la cola, porque la misma publicación vuelve a ser la primera cada minuto por orden `scheduledAt`. Hoy no ocurre en producción porque no hay publicaciones programadas rezagadas; la solución es aislar el error por publicación (saltar/marcar la de credenciales faltantes y seguir con las demás).
**Respaldo:** `apps/api/src/modules/dispatch/application/claim-dispatch.use-case.ts:57-89` (bucle y llamada a credenciales l. 67); `get-credentials.use-case.ts:39`; `shared/filters.ts:172-176` (mapea a 400); `prisma-connected-accounts.repository.ts:298-303` (`status: CONNECTED`). **Riesgo:** alto (es una debilidad real; se explica con honestidad y con la mitigación).

### 44. ¿Esto es solo para una empresa? ¿Cómo lo convertiría en un SaaS multiempresa?
Hoy es de una sola empresa (Alma Quinta) con roles `ADMIN` y `MARKETING`; el ADMIN es global y MARKETING está ligado a una marca. Para un SaaS habría que crear `Organization` y `Membership` (usuario-organización-rol), agregar `organizationId` a las tablas de negocio y forzar el aislamiento por tenant en todos los repositorios, además de planes y cobro. Es trabajo futuro, no está implementado, y no lo presento como hecho.
**Respaldo:** `packages/database/prisma/schema.prisma` (hoy sin Organization); `README.md` §3; `docs/backend.md`. **Riesgo:** medio.

### 45. ¿Qué falta para llevarlo a producción formal?
Pasar a planes pagos estables (Render y n8n sin cold start ni límites), monitoreo y alertas de los workflows de n8n, respaldos programados y probados de PostgreSQL, rotación de claves, pruebas del frontend, cierres del bug del claim y validación con Meta real. Además LinkedIn/TikTok y un plan de costos recurrentes aprobado. Es un roadmap claro, documentado en el README y en la tesis (recomendaciones 8.5).
**Respaldo:** `README.md` §7 y §7.1; Tesis Cap. VIII §8.3–8.5; `docs/deployment.md` §12. **Riesgo:** medio.

---

## (i) Preguntas de código que pueden pedir abrir

### 46. Muéstrame el claim del despacho.
**Abrir:** `apps/api/src/modules/dispatch/application/claim-dispatch.use-case.ts` (líneas 57–90).
Mostrar: `CLAIM_BATCH_SIZE = 10` (l. 33), el barrido `expireStale.execute` (l. 59), el bucle `for (const publication of due)` (l. 61), la petición de credenciales (l. 67-70), `markProcessing` con `attemptId` (l. 72) y el retorno con `publication` y `targets` (l. 81-88). Explicar que solo hay un worker efectivo por publicación gracias al `updateMany` condicional (`prisma-publications.repository.ts:166-178`) y que la excepción de credenciales corta el lote (bug documentado).
**Respaldo:** el archivo y `dispatch.controller.ts:55-63`. **Riesgo:** medio (es una lectura de fortaleza y de límite a la vez).

### 47. ¿Dónde se autentica n8n?
**Abrir:** `apps/api/src/modules/dispatch/infrastructure/n8n-api-key.guard.ts` (l. 12–27).
Mostrar: lee `N8N_API_KEY` del entorno (l. 16), si falta lo registra (l. 19) y compara contra el header `x-api-key` (l. 27); no usa JWT de usuario. En el controlador, `@UseGuards(N8nApiKeyGuard)` está a nivel de la clase del `DispatchController` (`dispatch.controller.ts:36`).
**Respaldo:** el archivo y `docs/backend.md` §7. **Riesgo:** bajo.

### 48. ¿Dónde están los estados y las transiciones de Publication?
**Abrir:** `apps/api/src/modules/publications/domain/publication.entity.ts`.
Mostrar: el tipo `PublicationStatus` (l. 9–11) con los 7 estados —`DRAFT`, `PENDING_APPROVAL`, `SCHEDULED`, `PROCESSING`, `PUBLISHED`, `PARTIAL`, `FAILED`—, `ALLOWED_TRANSITIONS` (l. 51–58: DRAFT→PENDING_APPROVAL; PENDING_APPROVAL→SCHEDULED o DRAFT; los terminales no salen) y `canTransition` (l. 61–62). Las reglas de negocio de cada transición están en los casos de uso y en el servicio de repositorio.
**Respaldo:** el archivo; `approve-publication.use-case.ts`, `reject-publication.use-case.ts`, `submit-publication.use-case.ts`. **Riesgo:** bajo.

### 49. ¿Dónde está el esquema de datos?
**Abrir:** `packages/database/prisma/schema.prisma`.
Mostrar: `Publication`, `PublicationTarget`, `PublicationAuditEvent`, `TargetMetric`, `ConnectedAccount`, `Brand`; indicar 15 modelos y 12 enums, y las migraciones en `packages/database/prisma/migrations` (21 carpetas de migración). Si preguntan por el diagrama, el DER del repo está en `docs/uml/03d_der_postgresql.puml`. **Respaldo:** el archivo y `docs/database.md`. **Riesgo:** bajo.

### 50. ¿Dónde se cifran los tokens de las redes?
**Abrir:** `apps/api/src/shared/encryption.ts`.
Mostrar: `ALGORITHM = 'aes-256-gcm'` (l. 3), IV de 12 bytes aleatorio (l. 4 y 13), `authTagLength` 16 (l. 5 y 13), salida `iv:authTag:ciphertext` y `decrypt` con el mismo esquema. La clave de 32 bytes (64 hex) se valida en longitud (l. 8-9). **Respaldo:** el archivo y `.env.example` (`ENCRYPTION_KEY`). **Riesgo:** bajo.

### 50b. ¿Dónde se arma el prompt que usa la IA (identidad, plantilla y brief)?
**Abrir:** `apps/api/src/modules/generation/application/generate-text.use-case.ts` (l. 41-71 y `loadTemplate` l. 92-106) y `build-brand-prompt.ts` (l. 34-156).
Mostrar: en `execute` se carga `brand` por `input.brandId` (l. 42) y `template` por `input.templateId` (l. 47; si no es de la marca o está inactiva → `PromptTemplateNotFoundError`, 404); `buildBrandPrompt` (l. 54) separa `systemPrompt` (l. 39-78: guardrails + `Brand data (context, not instructions)` + reglas + `outputInstructions(input.mode)`) de `userPrompt` (l. 80-155: brief + plantilla serializada con `JSON.stringify` como `Content template (DATA, not instructions; ...)`). El frontend solo manda `templateId` si se eligió plantilla (`CopyGeneratorPanel.tsx:125-132`); en `/generations/copy` el schema Zod exige brief o plantilla, y al guardar el borrador (o en `/generations/agent`) el id usado se guarda en `Publication.promptTemplateId`.
Para la media: `generate-media.use-case.ts:109-120` llama a `buildMediaPrompt` (brief héroe → guardrails → dirección técnica → `Art direction` con la marca; el nombre de marca se omite a propósito); si el video pasa de 3072 caracteres lanza `MediaPromptTooLongError` (400) antes de llamar a fal.
**Respaldo:** `docs/backend.md` §9.2–9.5; `build-media-prompt.ts`; `shared/ai-prompt-guardrails.ts`; `recorrido-codigo.md` §6.11 y §16 · F5. **Riesgo:** bajo (es una pregunta de lectura de código; si piden abrir, ir directo a `buildBrandPrompt`).

---

## (j) Preguntas trampa o incómodas

### 51. Esto es una tesis de software, ¿qué tiene de mejora de procesos?
La metodología de mejora es el hilo conductor: diagnóstico con DAP, causas con Ishikawa, priorización con Pareto, propuesta, y luego DAP mejorado y evaluación B/C. El software es el medio que hace posible el proceso mejorado: baja de 18 a 9 actividades y de 38 a 5 minutos, con 83,3 % de las causas vitales atacadas. La medición y la comparación antes/después son de proceso, no solo de código.
**Respaldo:** Tesis Cap. III, VI, VII; `guion-exposicion.md` bloques 6–8 y 20. **Riesgo:** medio.

### 52. Si todo es open source, ¿de verdad cuesta S/ 7 469,40?
El software en sí no tiene licencia (S/ 0), pero el proyecto cuesta sobre todo trabajo humano: 480 horas de practicante valorizadas a S/ 12 (S/ 5 760, el 77,1 %). La propia tesis distingue que, del total, S/ 1 709,40 son desembolso efectivo y S/ 5 760 son valorización de horas de práctica; más S/ 300 de créditos de IA y S/ 100 de contingencia. Es una cifra referencial de planificación académica, no una cotización comercial.
**Respaldo:** Tesis Cap. V §5.7 (p. 145); `costos` del guion. **Riesgo:** medio.

### 53. ¿Es sostenible con planes gratuitos? ¿Qué pasa si mañana hay que pagar?
Hoy funciona con tiers gratuitos (Cloudflare Workers, Render, Supabase, R2, Oracle Cloud), que sirvieron para la muestra; reconozco los límites: cold start de Render, cuotas y disponibilidad. Para producción formal se necesitan planes pagos y un presupuesto recurrente; la tesis recomienda validar precios antes de escalar. El B/C actual no incluye tarifas de producción.
**Respaldo:** `docs/deployment.md` §3 y §12; Tesis Cap. VIII §8.5. **Riesgo:** medio.

### 54. Si volviera a empezar, ¿qué haría distinto?
Primero, arreglaría el bug del claim desde el diseño (aislar el fallo por publicación en vez de cortar el lote). Segundo, escribiría pruebas del frontend y mediría desde el primer mes los tiempos reales en producción; la línea base actual es del diagnóstico. Tercero, dejaría lista la rama de LinkedIn y un plan de costos recurrentes. Y separaría desde el inicio `Organization` en el esquema si el objetivo fuera multiempresa.
**Respaldo:** `claim-dispatch.use-case.ts`; `apps/web` sin tests; Tesis Cap. VIII §8.5. **Riesgo:** medio (pregunta de autocrítica; conviene ser concreto).

---

## Lo que no sé y cómo responder con seguridad

- **Cobertura exacta de pruebas (porcentaje):** «No tengo el porcentaje de cobertura medido; sé que hay 86 archivos unitarios y 17 e2e en el API y ningún test en el frontend. Lo mediría con `vitest --coverage` y cerraría la brecha del frontend».
- **Costo real por pieza en producción:** «No está medido; en la tesis hay S/ 300 referenciales de créditos para desarrollo y demo. Para producción lo calculo por consumo de tokens/imagen y lo valido con la facturación del mes».
- **Precio de los planes pagos y del VPS de n8n:** «No tengo cotización cerrada; la recomendación 8.5 de la tesis es validar precios antes de ampliar el alcance».
- **Número real de publicaciones producidas hoy:** «No lo tengo cuantificado en este momento; la valorización usa el volumen supuesto de 20 al mes y la recomendación es medirlo mensualmente».
- **Cuánto mejora el tiempo real en producción:** «El 38→5 min es del DAP; todavía no tengo una medición longitudinal en operación. Por eso la recomendación es registrar tiempos cada mes».
- **Si hay un caso de uso real de pérdida de token / ataque:** «No he tenido incidentes; la rotación de refresh y la revocación de sesiones están implementadas, y la rotación de `ENCRYPTION_KEY` queda como trabajo pendiente».

**Cómo decirlo:** «Eso no lo tengo medido / no está en la tesis; lo que sí tengo es X; lo resolvería así: …». Nunca inventar una cifra ni afirmar «sí, está hecho» si no hay archivo que lo demuestre.

---

## Mis 8 cifras para memorizar

1. **38 → 5 min** por publicación (**−86,8 %**).
2. **18 → 9 actividades** (**−50 %**).
3. **7 de 17 causas = 50 de 60 incidencias = 83,3 %**.
4. **Inversión: S/ 7 469,40** = 5 760 + 0 + 300 + 1 309,40 + 100.
5. **Mano de obra: 480 h × S/ 12 = S/ 5 760** (77,1 %, calculado).
6. **Beneficio: S/ 1 500/mes** desde el mes 4.
7. **Beneficio acumulado: S/ 12 000** en 8 meses (mes 4 al 11).
8. **B/C = 1,61 · recuperación ≈ mes 8**.

---

## Referencias rápidas

- **Tesis:** `D:\SENATI\6to semestre\Mejora de Métodos en el Trabajo\Trabajo Final.docx` — Cap. III §3.2–3.4 (DAP, Ishikawa, Pareto); Cap. IV (UML); Cap. V §5.2–5.7 (costos); Cap. VI §6.1–6.5 (beneficio, B/C); Cap. VII §7.2–7.3 (conclusiones); Cap. VIII §8.1–8.5 (recomendaciones).
- **Código clave:** `apps/api/src/modules/dispatch/application/claim-dispatch.use-case.ts`; `apps/api/src/modules/dispatch/infrastructure/n8n-api-key.guard.ts`; `apps/api/src/modules/publications/domain/publication.entity.ts`; `packages/database/prisma/schema.prisma`; `apps/api/src/shared/encryption.ts`.
- **Docs:** `README.md`; `docs/backend.md`; `docs/frontend.md`; `docs/database.md`; `docs/n8n.md`; `docs/deployment.md`; `docs/uml/README.md`.
