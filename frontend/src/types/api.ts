/** Tipos que reflejan las respuestas de la API (backend/src/services/user.service.ts y CONVENCIONES §3.1). */

export type RolCodigo =
  | 'ESTUDIANTE'
  | 'DOCENTE'
  | 'ENCARGADO_LAB'
  | 'ADMINISTRADOR'
  | 'AUDITOR'
  | 'SOPORTE_TECNICO';

export type EstadoUsuario = 'ACTIVO' | 'INACTIVO' | 'BLOQUEADO';

/** Perfil público de un usuario. Las fechas llegan como texto ISO (JSON). */
export interface PerfilUsuario {
  id: number;
  nombre: string;
  apellido: string;
  correo: string;
  telefono: string | null;
  codigoInstitucional: string | null;
  estado: EstadoUsuario;
  motivoBloqueo: string | null;
  ultimoAcceso: string | null;
  createdAt: string;
  updatedAt: string;
  roles: RolCodigo[];
  /** IDs de laboratorios a su cargo (solo si tiene el rol ENCARGADO_LAB). */
  laboratorios: number[];
}

export interface Paginacion {
  pagina: number;
  porPagina: number;
  total: number;
}

export interface RespuestaDato<T> {
  data: T;
}

export interface RespuestaLista<T> {
  data: T[];
  meta: Paginacion;
}

/** Error de la API: `{ error: { codigo, mensaje, detalles? } }`. */
export interface ErrorApi {
  error: {
    codigo: string;
    mensaje: string;
    detalles?: unknown;
  };
}

/** Detalle de un error VALIDACION_ERROR (400): un mensaje por campo. */
export interface DetalleValidacion {
  campo: string;
  mensaje: string;
}
