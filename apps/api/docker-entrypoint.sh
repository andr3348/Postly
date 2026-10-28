#!/bin/sh
set -eu

# Render free no permite pre-deploy commands. Con esta bandera, el contenedor
# aplica las migraciones pendientes antes de arrancar. Es idempotente; en
# producción conviene moverlo a CI o al pre-deploy de un plan pago.
if [ "${RUN_MIGRATIONS_ON_START:-false}" = "true" ]; then
  echo "[entrypoint] Aplicando migraciones de Prisma..."
  node node_modules/prisma/build/index.js migrate deploy \
    --config=prisma.runtime.config.mjs
fi

exec node dist/main.js
