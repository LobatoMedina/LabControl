-- =============================================================================
-- UniHelp — F6.03: bitácora de auditoría INMUTABLE (solo inserción).
--
-- matriz_actores.md, Conflicto 7: el Administrador tiene acceso total, pero NO debe poder
-- modificar ni borrar los registros de auditoría. La API no expone escrituras sobre `auditoria`
-- (solo GET), pero esta migración lo garantiza también en la base de datos, para cualquier
-- cliente (Prisma, psql, otra aplicación) que use el rol de la aplicación.
--
-- Decisión 5 del HANDOFF: se hace con una migración NUEVA; la inicial (20261208000000_init) no
-- se modifica. Prisma no representa triggers ni funciones en schema.prisma, así que
-- `prisma migrate diff --from-migrations ... --to-schema-datamodel ...` sigue sin diferencias.
--
-- Qué bloquea:
--   - UPDATE y DELETE fila a fila (BEFORE ... FOR EACH ROW).
--   - TRUNCATE (BEFORE ... FOR EACH STATEMENT), que no dispara los triggers de DELETE.
-- Limitación conocida: un superusuario de PostgreSQL puede desactivar el trigger
-- (ALTER TABLE ... DISABLE TRIGGER) o borrar la función; en producción la aplicación debe
-- conectarse con un rol sin esos privilegios (K11.03).
-- =============================================================================

CREATE OR REPLACE FUNCTION "auditoria_inmutable"() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'La bitacora de auditoria es inmutable: no se permite % sobre "auditoria".', TG_OP
    USING ERRCODE = 'insufficient_privilege',
          HINT = 'Solo se permiten inserciones (matriz_actores.md, Conflicto 7).';
  RETURN NULL;
END;
$$;

CREATE TRIGGER "auditoria_bloquear_update_delete"
  BEFORE UPDATE OR DELETE ON "auditoria"
  FOR EACH ROW
  EXECUTE FUNCTION "auditoria_inmutable"();

CREATE TRIGGER "auditoria_bloquear_truncate"
  BEFORE TRUNCATE ON "auditoria"
  FOR EACH STATEMENT
  EXECUTE FUNCTION "auditoria_inmutable"();
