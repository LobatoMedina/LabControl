/**
 * UniHelp — Acciones y entidades de la bitácora de auditoría (Tarea F6.03).
 *
 * `auditoria.accion` y `auditoria.entidad` son VarChar(60) en schema.prisma: aquí se fija la
 * lista cerrada de valores que escribe la API, para que el Auditor pueda filtrar por ellos
 * (`GET /api/auditoria?accion=...&entidad=...`) y para que un error tipográfico no pase el `tsc`.
 */

/** Acciones que se registran (W14 del HANDOFF y PLAN_DESARROLLO.md F6.03). */
export const ACCIONES_AUDITORIA = [
  // Autenticación y usuarios (Parte 3)
  'LOGIN_EXITOSO',
  'LOGIN_FALLIDO',
  'USUARIO_REGISTRADO',
  'USUARIO_CREADO',
  'USUARIO_ACTUALIZADO',
  'PERFIL_ACTUALIZADO',
  'USUARIO_ROLES_CAMBIADOS',
  'USUARIO_ESTADO_CAMBIADO',
  // Inventario (Parte 4)
  'CATEGORIA_CREADA',
  'CATEGORIA_ACTUALIZADA',
  'CATEGORIA_DESACTIVADA',
  'LABORATORIO_CREADO',
  'LABORATORIO_ACTUALIZADO',
  'LABORATORIO_DESACTIVADO',
  'ENCARGADO_ASIGNADO',
  'ENCARGADO_DESASIGNADO',
  'ENCARGADO_SUSTITUIDO',
  'RECURSO_CREADO',
  'RECURSO_ACTUALIZADO',
  'RECURSO_DADO_DE_BAJA',
  'RECURSO_ESTADO_CAMBIADO',
  // Préstamos, devoluciones y mora (Parte 5)
  'PRESTAMO_CREADO',
  'PRESTAMO_APROBADO',
  'PRESTAMO_RECHAZADO',
  'PRESTAMO_DEVUELTO',
  'PRESTAMOS_VENCIDOS_MARCADOS',
  'INCIDENCIA_ABIERTA',
  'MORA_GENERADA',
  'MORA_RESUELTA',
  // Notificaciones por correo (F6.02): también evitan enviar dos veces el mismo aviso.
  'NOTIFICACION_RECORDATORIO_ENVIADA',
  'NOTIFICACION_VENCIMIENTO_ENVIADA',
  // Intentos de modificar la propia bitácora (Conflicto 7)
  'AUDITORIA_MODIFICACION_DENEGADA',
] as const;

export type AccionAuditoria = (typeof ACCIONES_AUDITORIA)[number];

/** Tipo de registro al que se refiere `auditoria.entidad_id`. */
export const ENTIDADES_AUDITORIA = [
  'USUARIO',
  'CATEGORIA',
  'LABORATORIO',
  'LABORATORIO_ENCARGADO',
  'RECURSO',
  'PRESTAMO',
  'INCIDENCIA',
  'MORA',
  'AUDITORIA',
] as const;

export type EntidadAuditoria = (typeof ENTIDADES_AUDITORIA)[number];
