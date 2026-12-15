# Diagramas UML del Capítulo IV

Diagramas fuente en PlantUML para las ilustraciones 3 a 11 del Capítulo IV.
La fuente de verdad es el código de `apps/api/src/modules` y
`packages/database/prisma/schema.prisma`.

## Archivos

| Archivo | Ilustración del documento | Contenido |
|---|---|---|
| `01_arquitectura_componentes.puml` | Ilustración 3 | Componentes, módulos y servicios externos |
| `02_casos_uso.puml` | Ilustración 4 | Actores y CU01–CU09 (numeración propia del resumen; ver nota de numeración abajo) |
| `02b_casos_uso_procesos.puml` | Anexo de Ilustración 4 | Casos de uso agrupados por procesos, actores y relaciones `include`/`extend` |
| `02c_casos_uso_marketing.puml` | Anexo de Ilustración 4 | Vista por actor MARKETING (P2 + envío a revisión + consulta) |
| `02d_casos_uso_admin.puml` | Anexo de Ilustración 4 | Vista por actor ADMIN (hereda MARKETING + configuración, aprobación y reintento) |
| `02e_casos_uso_sistemas.puml` | Anexo de Ilustración 4 | Vista por actor sistemas: n8n/IA/Redes (P4 + frontera con P5) |
| `03_clases_dominio.puml` | Ilustración 5 | Entidades, enums y puertos del dominio |
| `03b_puertos_adaptadores.puml` | Anexo de Ilustración 5 | Puertos con métodos y adaptadores reales |
| `03c_clases_generacion_analitica.puml` | Anexo de Ilustración 5 | Generación y analítica (vista complementaria) |
| `03d_der_postgresql.puml` | Anexo de Ilustración 5 | DER físico PostgreSQL: 15 tablas, 12 enums y FKs con `onDelete` (fuente: `schema.prisma`) |
| `04_secuencia_generacion.puml` | Ilustración 6 | Generación de texto → media → DRAFT |
| `05_secuencia_aprobacion.puml` | Ilustración 7 | Aprobación/rechazo Human-in-the-loop |
| `06_secuencia_despacho.puml` | Ilustración 8 | Claim atómico, publicación y reporte |
| `07_estados_publication.puml` | Ilustración 9 | Máquina de estados de `Publication` |
| `08_paquetes_monorepo.puml` | Ilustración 10 | Monorepo, módulos y capas |
| `08b_paquetes_modulo.puml` | Anexo de Ilustración 10 | Detalle de un módulo Clean Architecture |
| `09_despliegue.puml` | Ilustración 11 | Topología multi-cloud: Cloudflare Worker, Render, Supabase, R2 y n8n en Oracle Cloud Always Free (decidido y desplegado) (fuente: `docs/deployment.md`) |
| `_style.puml` | — | Fragmento de estilo compartido (`!include` de todos los diagramas); no es un diagrama y se excluye del render |

> **Numeración de casos de uso:** `02_casos_uso.puml` usa CU01–CU09 como
> resumen (actores y frontera); `02b`–`02e` usan CU01–CU21 agrupados por
> procesos (P1–P5) y por actor. Son numeraciones distintas a propósito: un
> mismo código no significa lo mismo en ambos niveles, así que al citar un
> CU hay que indicar de qué diagrama sale.

## Render

Con JBang (instalado por SDKMAN) y Java 21:

```bash
# desde la raíz de Postly
# --java 21 es necesario para 02b (layout ELK)
# PLANTUML_LIMIT_SIZE es obligatorio para los PNG: sin él, PlantUML recorta
# el lienzo a 4096 px y los diagramas densos (03, 03b, 03c, 06, 08) salen
# cortados a la derecha/abajo a 300 dpi. 16384 basta, salvo 03b (32768).
# _style.puml es un include compartido (sin diagrama): se excluye del render.
for f in docs/uml/*.puml; do
  [ "$f" = "docs/uml/_style.puml" ] && continue
  PLANTUML_LIMIT_SIZE=16384 jbang --java 21 net.sourceforge.plantuml:plantuml:1.2026.9 -charset UTF-8 -tsvg "$f"
  PLANTUML_LIMIT_SIZE=16384 jbang --java 21 net.sourceforge.plantuml:plantuml:1.2026.9 -charset UTF-8 -tpng -Sdpi=300 "$f"
done
```

Si se requiere más resolución para el expediente:

```bash
for f in docs/uml/*.puml; do
  [ "$f" = "docs/uml/_style.puml" ] && continue
  PLANTUML_LIMIT_SIZE=8192 jbang --java 21 net.sourceforge.plantuml:plantuml:1.2026.9 -charset UTF-8 -tpng -Sdpi=300 "$f"
done
```

## Criterio de modelado

> Los diagramas `02b`, `02d`, `03`, `04`, `05`, `06`, `08` y `08b` son densos. Para el
> expediente conviene insertarlos en página completa o en una sección horizontal.
> `03b`, `03c` y `08b` son anexos de defensa; no necesitan ocupar una página del
> cuerpo si el texto ya explica el flujo.

- **Clases:** `03` muestra el núcleo del dominio con atributos y las funciones de
  dominio (ver «Operaciones» más abajo); `03b` mapea los puertos y adaptadores
  reales; `03c` cubre generación/analítica. No se dibujan DTOs, controladores ni
  tipos generados por Prisma.
- **Secuencias:** un flujo por caso de uso; los objetos son los participantes
  reales del backend (`Controller → UseCase → Port → Adapter`).
- **Casos de uso por procesos:** `02b` agrupa los CU en P1–P5. Cada paquete
  tiene un CU de proceso que incluye sus acciones; las relaciones `include`/
  `extend` muestran las dependencias y la leyenda explica la continuidad
  P2 → P3 → P4 → P5 → P2 sin flechas de secuencia entre CU.
- **Paquetes:** 1:1 con las carpetas del monorepo; cada módulo de `apps/api`
  replica `domain → application → infrastructure → presentation`.
- **Estilo:** paleta neutra (blanco/negro), sin iconos de PlantUML, sin
  footbox en secuencias, para aproximarse visualmente a Enterprise Architect
  y StarUML. La notación es UML 2.5; la herramienta de origen es PlantUML.
- **UserRole:** en TypeScript es un alias `'ADMIN' | 'MARKETING'`; en UML se
  representa como enumeración con esos dos valores.
- **Estados:** derivado de `PublicationStatus` y de las transiciones
  implementadas en `publication.entity.ts`, `ApprovePublicationUseCase`,
  `RejectPublicationUseCase`, `RetryPublicationUseCase` y `ReportTargetUseCase`.
- **Despliegue:** topología de ejecución multi-cloud según `docs/deployment.md`
  (Cloudflare Worker + Render + Supabase + R2 + n8n en Oracle Cloud Always
  Free, decisión cerrada y desplegado); no estructura de código. La
  arquitectura (`01`) es la vista lógica. Ojo: n8n no se conecta a R2 en
  ninguna de las dos vistas; publica la `mediaUrl` pública que ya almacenó
  el API.

### Operaciones (métodos) en el diagrama de clases

Las operaciones de `03_clases_dominio.puml` son las **funciones de dominio reales**
(`export function`) definidas en las carpetas `domain/` de `apps/api/src/modules`.
No se inventan métodos ni se incluyen casos de uso, controladores, adaptadores,
repositorios Prisma ni DTOs.

Una entidad solo muestra métodos si su dominio tiene funciones exportadas; si no
las tiene, se deja sin operaciones (por eso `Brand`, `AuthSession`,
`PromptTemplate`, `TargetMetric`, etc. no llevan métodos).

| Entidad | Métodos | Fuente |
|---|---|---|
| `Publication` | `canTransition` · `isOwner` · `isAdmin` · `resolveTerminalStatus` · `composeCaption` | `publication.entity.ts` · `caption.ts` |
| `PublicationTarget` | `isRetryablePlatform` · `isReelPlatform` · `defaultTargetFormat` · `isTargetFormatValid` | `target.entity.ts` |
| `TargetFailure` | `classifyTargetFailure` · `resolveTargetFailure` · `staleDispatchFailure` | `target-failure.ts` |
| `User` | `toSafeUser` | `user.entity.ts` |
| `BrandAiSettings` | `toSafeBrandAiSettings` · `emptyBrandAiSettings` | `brand-ai-settings.entity.ts` |
| `LinkedInOrganizationAsset` | `isLinkedInPublishingRole` · `toLinkedInOrganizationUrn` · `toLinkedInOrganizationId` | `linkedin-oauth.constants.ts` |

Los puertos y adaptadores se modelan aparte en `03b_puertos_adaptadores.puml`.

## Nota sobre Clean Architecture

Clean Architecture no es un diagrama: es una regla de dependencias. En estos
diagramas se refleja en el diagrama de paquetes/componentes y en la dirección
de las dependencias (`presentation → application → domain`,
`infrastructure → domain`). El diagrama de clases no es un espejo de todo el
código: es una vista del dominio y de sus contratos.
