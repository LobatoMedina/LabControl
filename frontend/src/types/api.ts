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

// ---------------------------------------------------------------------------------------------
// Inventario (Parte 4: backend/src/services/{recurso,categoria,laboratorio}.service.ts)
// ---------------------------------------------------------------------------------------------

export type EstadoRecurso = 'DISPONIBLE' | 'PRESTADO' | 'EN_REPARACION' | 'PERDIDO' | 'DADO_DE_BAJA';

export interface Categoria {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

export interface Laboratorio {
  id: number;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  descripcion: string | null;
  activo: boolean;
}

/** Recurso del inventario tal como lo devuelve `GET /api/recursos` (SELECT_RECURSO). */
export interface Recurso {
  id: number;
  codigoInterno: string;
  nombre: string;
  descripcion: string | null;
  numeroSerie: string | null;
  marca: string | null;
  modelo: string | null;
  imagenUrl: string | null;
  estado: EstadoRecurso;
  laboratorioId: number;
  categoriaId: number;
  fechaAdquisicion: string | null;
  fechaBaja: string | null;
  motivoBaja: string | null;
  createdAt: string;
  updatedAt: string;
  laboratorio: { id: number; codigo: string; nombre: string };
  categoria: { id: number; nombre: string };
}

// ---------------------------------------------------------------------------------------------
// Préstamos (Parte 5: backend/src/services/prestamo.service.ts › SELECT_PRESTAMO)
// ---------------------------------------------------------------------------------------------

export type EstadoPrestamo =
  | 'PENDIENTE'
  | 'ACTIVO'
  | 'VENCIDO'
  | 'COMPLETADO'
  | 'RECHAZADO'
  | 'CANCELADO';

export type EstadoDetallePrestamo = 'PENDIENTE' | 'ACTIVO' | 'DEVUELTO' | 'RECHAZADO' | 'CANCELADO';

export type EstadoMora = 'PENDIENTE' | 'PAGADA' | 'CONDONADA';

export type CondicionDevolucion = 'BUENO' | 'DANADO' | 'PERDIDO';

/** Datos básicos de un usuario relacionado con un préstamo (nunca incluye la contraseña). */
export interface PersonaResumen {
  id: number;
  nombre: string;
  apellido: string;
  correo: string;
}

export interface DetallePrestamo {
  id: number;
  recursoId: number;
  estado: EstadoDetallePrestamo;
  condicionDevolucion: CondicionDevolucion | null;
  fechaDevolucion: string | null;
  observacionesDevolucion: string | null;
  recurso: { id: number; codigoInterno: string; nombre: string; estado: EstadoRecurso };
}

/** Mora de un préstamo. Los importes son `Decimal` en la BD y llegan como texto (`"15.00"`). */
export interface MoraPrestamo {
  id: number;
  prestamoId: number;
  usuarioId: number;
  diasRetraso: number;
  montoPorDia: string;
  montoTotal: string;
  estado: EstadoMora;
  fechaGeneracion: string;
  fechaResolucion: string | null;
  observaciones: string | null;
}

export interface Prestamo {
  id: number;
  solicitanteId: number;
  rolSolicitante: RolCodigo;
  laboratorioId: number;
  estado: EstadoPrestamo;
  proposito: string | null;
  fechaSolicitud: string;
  fechaDevolucionEsperada: string;
  revisadoPorId: number | null;
  fechaRevision: string | null;
  motivoRechazo: string | null;
  fechaDevolucionReal: string | null;
  recibidoPorId: number | null;
  observaciones: string | null;
  createdAt: string;
  updatedAt: string;
  solicitante: PersonaResumen;
  revisadoPor: PersonaResumen | null;
  recibidoPor: PersonaResumen | null;
  laboratorio: { id: number; codigo: string; nombre: string };
  detalles: DetallePrestamo[];
  mora: MoraPrestamo | null;
}
