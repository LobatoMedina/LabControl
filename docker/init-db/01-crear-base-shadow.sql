-- =============================================================================
-- UniHelp — Inicialización de PostgreSQL (Tarea A1.02)
--
-- La imagen oficial postgres ejecuta los archivos de /docker-entrypoint-initdb.d
-- SOLO cuando el volumen de datos está vacío (primer arranque). Se conecta como
-- POSTGRES_USER a la base POSTGRES_DB, que la imagen ya ha creado.
--
-- Crea la base "sombra" que usan `prisma migrate diff --shadow-database-url` y
-- `prisma migrate dev` (variable SHADOW_DATABASE_URL). Las tablas de la aplicación
-- NO se crean aquí: las crea Prisma con `prisma migrate deploy`.
--
-- Si el volumen ya existía antes de añadir este script:
--   docker compose exec db psql -U unihelp -d unihelp -c "CREATE DATABASE unihelp_shadow;"
-- =============================================================================

-- Idempotente: \gexec solo ejecuta el CREATE si la base no existe.
SELECT 'CREATE DATABASE unihelp_shadow'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'unihelp_shadow')\gexec
