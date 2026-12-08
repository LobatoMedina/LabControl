-- =============================================================================
-- UniHelp — Migración inicial (Tarea B2.01)
-- Parte 1: DDL equivalente al generado por `prisma migrate dev --name init`
--          a partir de prisma/schema.prisma.
-- Parte 2: SQL personalizado (reglas de negocio no expresables en Prisma)
--          y datos iniciales de catálogo.
-- =============================================================================

-- CreateEnum
CREATE TYPE "RolCodigo" AS ENUM ('ESTUDIANTE', 'DOCENTE', 'ENCARGADO_LAB', 'ADMINISTRADOR', 'AUDITOR', 'SOPORTE_TECNICO');

-- CreateEnum
CREATE TYPE "EstadoUsuario" AS ENUM ('ACTIVO', 'INACTIVO', 'BLOQUEADO');

-- CreateEnum
CREATE TYPE "EstadoRecurso" AS ENUM ('DISPONIBLE', 'PRESTADO', 'EN_REPARACION', 'PERDIDO', 'DADO_DE_BAJA');

-- CreateEnum
CREATE TYPE "EstadoPrestamo" AS ENUM ('PENDIENTE', 'ACTIVO', 'VENCIDO', 'COMPLETADO', 'RECHAZADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "EstadoDetallePrestamo" AS ENUM ('PENDIENTE', 'ACTIVO', 'DEVUELTO', 'RECHAZADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "CondicionRecurso" AS ENUM ('BUENO', 'DANADO', 'PERDIDO');

-- CreateEnum
CREATE TYPE "EstadoMora" AS ENUM ('PENDIENTE', 'PAGADA', 'CONDONADA');

-- CreateEnum
CREATE TYPE "TipoIncidencia" AS ENUM ('DANO', 'PERDIDA', 'MANTENIMIENTO');

-- CreateEnum
CREATE TYPE "EstadoIncidencia" AS ENUM ('ABIERTA', 'EN_PROCESO', 'CERRADA');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "apellido" VARCHAR(100) NOT NULL,
    "correo" VARCHAR(150) NOT NULL,
    "contrasena_hash" VARCHAR(255) NOT NULL,
    "telefono" VARCHAR(20),
    "codigo_institucional" VARCHAR(30),
    "estado" "EstadoUsuario" NOT NULL DEFAULT 'ACTIVO',
    "motivo_bloqueo" VARCHAR(255),
    "ultimo_acceso" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" SERIAL NOT NULL,
    "codigo" "RolCodigo" NOT NULL,
    "nombre" VARCHAR(60) NOT NULL,
    "descripcion" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuarios_roles" (
    "usuario_id" INTEGER NOT NULL,
    "rol_id" INTEGER NOT NULL,
    "fecha_asignacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_roles_pkey" PRIMARY KEY ("usuario_id","rol_id")
);

-- CreateTable
CREATE TABLE "laboratorios" (
    "id" SERIAL NOT NULL,
    "codigo" VARCHAR(20) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "ubicacion" VARCHAR(200),
    "descripcion" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "laboratorios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "laboratorios_encargados" (
    "id" SERIAL NOT NULL,
    "laboratorio_id" INTEGER NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "fecha_asignacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_fin" TIMESTAMP(3),

    CONSTRAINT "laboratorios_encargados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(80) NOT NULL,
    "descripcion" VARCHAR(255),
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recursos" (
    "id" SERIAL NOT NULL,
    "codigo_interno" VARCHAR(30) NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "descripcion" TEXT,
    "numero_serie" VARCHAR(100),
    "marca" VARCHAR(80),
    "modelo" VARCHAR(80),
    "imagen_url" VARCHAR(500),
    "estado" "EstadoRecurso" NOT NULL DEFAULT 'DISPONIBLE',
    "laboratorio_id" INTEGER NOT NULL,
    "categoria_id" INTEGER NOT NULL,
    "fecha_adquisicion" DATE,
    "fecha_baja" TIMESTAMP(3),
    "motivo_baja" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "recursos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prestamos" (
    "id" SERIAL NOT NULL,
    "solicitante_id" INTEGER NOT NULL,
    "rol_solicitante" "RolCodigo" NOT NULL,
    "laboratorio_id" INTEGER NOT NULL,
    "estado" "EstadoPrestamo" NOT NULL DEFAULT 'PENDIENTE',
    "proposito" VARCHAR(255),
    "fecha_solicitud" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_devolucion_esperada" TIMESTAMP(3) NOT NULL,
    "revisado_por_id" INTEGER,
    "fecha_revision" TIMESTAMP(3),
    "motivo_rechazo" VARCHAR(500),
    "fecha_devolucion_real" TIMESTAMP(3),
    "recibido_por_id" INTEGER,
    "observaciones" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "prestamos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "detalles_prestamo" (
    "id" SERIAL NOT NULL,
    "prestamo_id" INTEGER NOT NULL,
    "recurso_id" INTEGER NOT NULL,
    "estado" "EstadoDetallePrestamo" NOT NULL DEFAULT 'PENDIENTE',
    "condicion_devolucion" "CondicionRecurso",
    "fecha_devolucion" TIMESTAMP(3),
    "observaciones_devolucion" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "detalles_prestamo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "moras" (
    "id" SERIAL NOT NULL,
    "prestamo_id" INTEGER NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "dias_retraso" INTEGER NOT NULL,
    "monto_por_dia" DECIMAL(10,2) NOT NULL,
    "monto_total" DECIMAL(10,2) NOT NULL,
    "estado" "EstadoMora" NOT NULL DEFAULT 'PENDIENTE',
    "fecha_generacion" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_resolucion" TIMESTAMP(3),
    "observaciones" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "moras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidencias" (
    "id" SERIAL NOT NULL,
    "recurso_id" INTEGER NOT NULL,
    "detalle_prestamo_id" INTEGER,
    "tipo" "TipoIncidencia" NOT NULL,
    "estado" "EstadoIncidencia" NOT NULL DEFAULT 'ABIERTA',
    "descripcion" TEXT NOT NULL,
    "diagnostico" TEXT,
    "reportado_por_id" INTEGER NOT NULL,
    "responsable_id" INTEGER,
    "fecha_reporte" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fecha_cierre" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "incidencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER,
    "accion" VARCHAR(60) NOT NULL,
    "entidad" VARCHAR(60) NOT NULL,
    "entidad_id" VARCHAR(60),
    "detalles" JSONB,
    "ip" VARCHAR(45),
    "user_agent" VARCHAR(255),
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracion_sistema" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "dias_max_prestamo_estudiante" INTEGER NOT NULL DEFAULT 3,
    "dias_max_prestamo_docente" INTEGER NOT NULL DEFAULT 7,
    "max_recursos_por_prestamo" INTEGER NOT NULL DEFAULT 5,
    "dias_gracia" INTEGER NOT NULL DEFAULT 0,
    "monto_mora_por_dia" DECIMAL(10,2) NOT NULL DEFAULT 1.00,
    "horas_recordatorio_devolucion" INTEGER NOT NULL DEFAULT 24,
    "notificaciones_activas" BOOLEAN NOT NULL DEFAULT true,
    "actualizado_por_id" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracion_sistema_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_correo_key" ON "usuarios"("correo");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_codigo_institucional_key" ON "usuarios"("codigo_institucional");

-- CreateIndex
CREATE INDEX "usuarios_estado_idx" ON "usuarios"("estado");

-- CreateIndex
CREATE UNIQUE INDEX "roles_codigo_key" ON "roles"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "roles_nombre_key" ON "roles"("nombre");

-- CreateIndex
CREATE INDEX "usuarios_roles_rol_id_idx" ON "usuarios_roles"("rol_id");

-- CreateIndex
CREATE UNIQUE INDEX "laboratorios_codigo_key" ON "laboratorios"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "laboratorios_nombre_key" ON "laboratorios"("nombre");

-- CreateIndex
CREATE INDEX "laboratorios_encargados_laboratorio_id_idx" ON "laboratorios_encargados"("laboratorio_id");

-- CreateIndex
CREATE INDEX "laboratorios_encargados_usuario_id_idx" ON "laboratorios_encargados"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "categorias_nombre_key" ON "categorias"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "recursos_codigo_interno_key" ON "recursos"("codigo_interno");

-- CreateIndex
CREATE UNIQUE INDEX "recursos_numero_serie_key" ON "recursos"("numero_serie");

-- CreateIndex
CREATE INDEX "recursos_laboratorio_id_idx" ON "recursos"("laboratorio_id");

-- CreateIndex
CREATE INDEX "recursos_categoria_id_idx" ON "recursos"("categoria_id");

-- CreateIndex
CREATE INDEX "recursos_estado_idx" ON "recursos"("estado");

-- CreateIndex
CREATE INDEX "prestamos_solicitante_id_idx" ON "prestamos"("solicitante_id");

-- CreateIndex
CREATE INDEX "prestamos_laboratorio_id_estado_idx" ON "prestamos"("laboratorio_id", "estado");

-- CreateIndex
CREATE INDEX "prestamos_estado_fecha_devolucion_esperada_idx" ON "prestamos"("estado", "fecha_devolucion_esperada");

-- CreateIndex
CREATE INDEX "detalles_prestamo_recurso_id_estado_idx" ON "detalles_prestamo"("recurso_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "detalles_prestamo_prestamo_id_recurso_id_key" ON "detalles_prestamo"("prestamo_id", "recurso_id");

-- CreateIndex
CREATE UNIQUE INDEX "moras_prestamo_id_key" ON "moras"("prestamo_id");

-- CreateIndex
CREATE INDEX "moras_usuario_id_estado_idx" ON "moras"("usuario_id", "estado");

-- CreateIndex
CREATE INDEX "incidencias_recurso_id_idx" ON "incidencias"("recurso_id");

-- CreateIndex
CREATE INDEX "incidencias_estado_idx" ON "incidencias"("estado");

-- CreateIndex
CREATE INDEX "auditoria_usuario_id_idx" ON "auditoria"("usuario_id");

-- CreateIndex
CREATE INDEX "auditoria_entidad_entidad_id_idx" ON "auditoria"("entidad", "entidad_id");

-- CreateIndex
CREATE INDEX "auditoria_fecha_idx" ON "auditoria"("fecha");

-- AddForeignKey
ALTER TABLE "usuarios_roles" ADD CONSTRAINT "usuarios_roles_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usuarios_roles" ADD CONSTRAINT "usuarios_roles_rol_id_fkey" FOREIGN KEY ("rol_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratorios_encargados" ADD CONSTRAINT "laboratorios_encargados_laboratorio_id_fkey" FOREIGN KEY ("laboratorio_id") REFERENCES "laboratorios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "laboratorios_encargados" ADD CONSTRAINT "laboratorios_encargados_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recursos" ADD CONSTRAINT "recursos_laboratorio_id_fkey" FOREIGN KEY ("laboratorio_id") REFERENCES "laboratorios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recursos" ADD CONSTRAINT "recursos_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_solicitante_id_fkey" FOREIGN KEY ("solicitante_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_revisado_por_id_fkey" FOREIGN KEY ("revisado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_recibido_por_id_fkey" FOREIGN KEY ("recibido_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_laboratorio_id_fkey" FOREIGN KEY ("laboratorio_id") REFERENCES "laboratorios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detalles_prestamo" ADD CONSTRAINT "detalles_prestamo_prestamo_id_fkey" FOREIGN KEY ("prestamo_id") REFERENCES "prestamos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "detalles_prestamo" ADD CONSTRAINT "detalles_prestamo_recurso_id_fkey" FOREIGN KEY ("recurso_id") REFERENCES "recursos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moras" ADD CONSTRAINT "moras_prestamo_id_fkey" FOREIGN KEY ("prestamo_id") REFERENCES "prestamos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "moras" ADD CONSTRAINT "moras_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_recurso_id_fkey" FOREIGN KEY ("recurso_id") REFERENCES "recursos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_detalle_prestamo_id_fkey" FOREIGN KEY ("detalle_prestamo_id") REFERENCES "detalles_prestamo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_reportado_por_id_fkey" FOREIGN KEY ("reportado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_responsable_id_fkey" FOREIGN KEY ("responsable_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "configuracion_sistema" ADD CONSTRAINT "configuracion_sistema_actualizado_por_id_fkey" FOREIGN KEY ("actualizado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- =============================================================================
-- Parte 2: SQL personalizado (no representable en schema.prisma)
-- Prisma Migrate no gestiona índices parciales ni restricciones CHECK; se
-- documentan aquí y en la cabecera de schema.prisma.
-- =============================================================================

-- Índice parcial: un recurso no puede estar en dos préstamos ACTIVOS a la vez
-- (integridad transaccional crítica — PROPUESTA_STACK.MD §5.4).
CREATE UNIQUE INDEX "detalles_prestamo_recurso_activo_key"
    ON "detalles_prestamo"("recurso_id")
    WHERE "estado" = 'ACTIVO';

-- Índice parcial: una sola asignación vigente por laboratorio y encargado.
CREATE UNIQUE INDEX "laboratorios_encargados_vigente_key"
    ON "laboratorios_encargados"("laboratorio_id", "usuario_id")
    WHERE "fecha_fin" IS NULL;

-- Conflicto 1: segregación de funciones (el revisor no puede ser el solicitante).
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_revisor_distinto_solicitante_chk"
    CHECK ("revisado_por_id" IS NULL OR "revisado_por_id" <> "solicitante_id");

-- Solo Estudiantes y Docentes solicitan préstamos (matriz_actores.md §3).
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_rol_solicitante_chk"
    CHECK ("rol_solicitante" IN ('ESTUDIANTE', 'DOCENTE'));

-- La fecha de devolución esperada debe ser posterior a la solicitud.
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_fecha_devolucion_esperada_chk"
    CHECK ("fecha_devolucion_esperada" > "fecha_solicitud");

-- Un préstamo rechazado debe registrar motivo (matriz_actores.md §2.3).
ALTER TABLE "prestamos" ADD CONSTRAINT "prestamos_motivo_rechazo_chk"
    CHECK ("estado" <> 'RECHAZADO' OR length(btrim(coalesce("motivo_rechazo", ''))) > 0);

-- Un detalle devuelto debe registrar condición y fecha de devolución (E5.03).
ALTER TABLE "detalles_prestamo" ADD CONSTRAINT "detalles_prestamo_devolucion_chk"
    CHECK ("estado" <> 'DEVUELTO' OR ("condicion_devolucion" IS NOT NULL AND "fecha_devolucion" IS NOT NULL));

-- Un recurso dado de baja debe registrar la fecha de baja.
ALTER TABLE "recursos" ADD CONSTRAINT "recursos_baja_chk"
    CHECK ("estado" <> 'DADO_DE_BAJA' OR "fecha_baja" IS NOT NULL);

-- La asignación de un encargado no puede terminar antes de empezar.
ALTER TABLE "laboratorios_encargados" ADD CONSTRAINT "laboratorios_encargados_fechas_chk"
    CHECK ("fecha_fin" IS NULL OR "fecha_fin" >= "fecha_asignacion");

-- Una incidencia cerrada debe tener fecha de cierre.
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_cierre_chk"
    CHECK ("estado" <> 'CERRADA' OR "fecha_cierre" IS NOT NULL);

-- Valores de mora coherentes.
ALTER TABLE "moras" ADD CONSTRAINT "moras_valores_chk"
    CHECK ("dias_retraso" > 0 AND "monto_por_dia" >= 0 AND "monto_total" >= 0);

-- Configuración: fila única (id = 1) y parámetros válidos.
ALTER TABLE "configuracion_sistema" ADD CONSTRAINT "configuracion_sistema_valores_chk"
    CHECK (
        "id" = 1
        AND "dias_max_prestamo_estudiante" > 0
        AND "dias_max_prestamo_docente" > 0
        AND "max_recursos_por_prestamo" > 0
        AND "dias_gracia" >= 0
        AND "monto_mora_por_dia" >= 0
        AND "horas_recordatorio_devolucion" > 0
    );

-- =============================================================================
-- Datos iniciales de catálogo
-- =============================================================================

-- Roles del sistema (matriz_actores.md §1).
INSERT INTO "roles" ("codigo", "nombre", "descripcion", "updated_at") VALUES
    ('ESTUDIANTE',      'Estudiante',                  'Solicita préstamos de recursos para actividades académicas.', CURRENT_TIMESTAMP),
    ('DOCENTE',         'Docente / Investigador',      'Solicita recursos para clases, investigaciones o proyectos.', CURRENT_TIMESTAMP),
    ('ENCARGADO_LAB',   'Encargado de Laboratorio',    'Gestiona recursos de su laboratorio, aprueba préstamos y recibe devoluciones.', CURRENT_TIMESTAMP),
    ('ADMINISTRADOR',   'Administrador del Sistema',   'Configuración global, usuarios, roles y laboratorios.', CURRENT_TIMESTAMP),
    ('AUDITOR',         'Auditor / Comité de Bienes',  'Acceso de solo lectura a inventario, préstamos, reportes y bitácoras.', CURRENT_TIMESTAMP),
    ('SOPORTE_TECNICO', 'Soporte Técnico',             'Diagnostica recursos dañados y gestiona incidencias de reparación.', CURRENT_TIMESTAMP);

-- Configuración por defecto del sistema (fila única).
INSERT INTO "configuracion_sistema" ("id", "updated_at") VALUES (1, CURRENT_TIMESTAMP);
