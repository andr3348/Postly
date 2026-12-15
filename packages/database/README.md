# Base de datos — `@postly/database`

Cliente Prisma 7.10.0 + PostgreSQL 17. Es el **único dueño de
`DATABASE_URL`** (su propio `.env`); el API nunca lee esa variable. El
esquema completo (15 modelos, 12 enums) está descrito en
[`docs/database.md`](../../docs/database.md) y la fuente de verdad es
`prisma/schema.prisma`.

## Puesta en marcha (PostgreSQL local)

```bash
cp packages/database/.env.example packages/database/.env
# DATABASE_URL local: postgresql://postly:postly@localhost:5433/postly
# (la levanta `docker compose up -d` en la raíz del monorepo)
# SEED_ADMIN_*/SEED_MARKETING_PASSWORD: el seed RECHAZA los valores de
# ejemplo del .env.example — define claves reales antes de sembrarlo.
pnpm --filter database run build                       # prisma generate + tsc
pnpm --filter database exec prisma migrate deploy      # migraciones
pnpm --filter database exec prisma db seed             # ⚠️ destructivo: borra y repuebla todo
```

## Notas Prisma 7

- `datasource db` ya no lleva `url = env(...)`: la conexión vive en el adapter
  explícito (`PrismaPg`) que `src/index.ts` construye y exporta como singleton
  `prisma`. El api consume ese cliente; nunca depende de `pg` directamente.
- El generator `prisma-client` emite tipos `.ts` **y** las entradas runtime
  `.js`/`.d.ts` que `src/index.ts` y el seed importan
  (`./generated/prisma/client.js`). No borres esos archivos: si quedan viejos,
  regenera con `pnpm --filter database run generate` (o `build`).
- El seed usa `tsx` (`prisma.seed` en `package.json`), no `ts-node`.

## Scripts

| Script | Qué hace |
| --- | --- |
| `build` | `prisma generate` + `tsc` |
| `generate` | regenera el cliente tras editar `schema.prisma` |
| `migrate` | `prisma migrate dev` (nueva migración) |
| `seed` | siembra de datos demo (`prisma db seed`; ⚠️ destructivo, exige `SEED_*` reales) |
| `push` / `reset` | prototipado sin migración / reset total local (⚠️ borra datos) |
| `studio` | inspector visual de Prisma |
| `check-types` | `tsc --noEmit` |
