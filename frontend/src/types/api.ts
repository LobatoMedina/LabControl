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

// ---------------------------------------------------------------------------------------------
// Gestión del Encargado (Parte 5: backend/src/services/{mora,devolucion}.service.ts)
// ---------------------------------------------------------------------------------------------

/** Retraso calculado por el sistema (Conflicto 5). A diferencia de `MoraPrestamo`, son números. */
export interface CalculoMora {
  diasRetraso: number;
  /** Días que se cobran, una vez descontados los días de gracia. */
  diasCobrables: number;
  montoPorDia: number;
  montoTotal: number;
}

/** `GET /api/prestamos/:id`: añade la mora estimada si el préstamo está ACTIVO o VENCIDO. */
export type PrestamoDetalle = Prestamo & { moraEstimada: CalculoMora | null };

export type TipoIncidencia = 'DANO' | 'PERDIDA';

/** Incidencia abierta al devolver un recurso dañado o perdido (SELECT_INCIDENCIA). */
export interface Incidencia {
  id: number;
  recursoId: number;
  detallePrestamoId: number | null;
  tipo: TipoIncidencia;
  estado: string;
  descripcion: string;
  reportadoPorId: number;
  fechaReporte: string;
}

/** Respuesta de `POST /api/prestamos/:id/devolucion`. */
export interface ResultadoDevolucion {
  prestamo: Prestamo;
  retraso: CalculoMora;
  /** Mora generada, o `null` si se devolvió a tiempo o dentro de los días de gracia. */
  mora: MoraPrestamo | null;
  incidencias: Incidencia[];
}

// ---------------------------------------------------------------------------------------------
// Reportes (Parte 6: backend/src/services/reporte.service.ts)
// ---------------------------------------------------------------------------------------------

/** Metadatos comunes de los reportes. Los reportes no se paginan: devuelven todas las filas. */
export interface MetaReporte {
  total: number;
  /** `true` si había más de 5000 filas y solo se devuelven las primeras: hay que acotar los filtros. */
  truncado: boolean;
  generadoEn: string;
  /** Laboratorios incluidos; `null` = todos (Administrador o Auditor sin filtro). */
  laboratorios: number[] | null;
}

export interface ReporteInventario {
  data: Recurso[];
  meta: MetaReporte & { porEstado: Record<EstadoRecurso, number> };
}

export interface ReportePrestamos {
  data: Prestamo[];
  meta: MetaReporte & { porEstado: Record<EstadoPrestamo, number> };
}

/** Préstamo vencido con el retraso y la mora que tendría si se devolviera en el momento del reporte. */
export type PrestamoVencido = Prestamo & { diasRetraso: number; moraEstimada: CalculoMora };

export interface ReporteVencidos {
  data: PrestamoVencido[];
  meta: MetaReporte & { montoMoraEstimadaTotal: number };
}
