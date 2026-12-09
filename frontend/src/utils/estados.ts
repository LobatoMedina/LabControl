import type {
  CondicionDevolucion,
  EstadoDetallePrestamo,
  EstadoMora,
  EstadoPrestamo,
  EstadoRecurso,
} from '../types/api';

/** Color de una `Insignia`. Nunca es el único indicador: siempre va acompañado del texto. */
export type TonoInsignia = 'neutro' | 'exito' | 'aviso' | 'error' | 'primario';

export const ETIQUETAS_ESTADO_RECURSO: Record<EstadoRecurso, string> = {
  DISPONIBLE: 'Disponible',
  PRESTADO: 'Prestado',
  EN_REPARACION: 'En reparación',
  PERDIDO: 'Perdido',
  DADO_DE_BAJA: 'Dado de baja',
};

export const TONO_ESTADO_RECURSO: Record<EstadoRecurso, TonoInsignia> = {
  DISPONIBLE: 'exito',
  PRESTADO: 'aviso',
  EN_REPARACION: 'aviso',
  PERDIDO: 'error',
  DADO_DE_BAJA: 'neutro',
};

export const ETIQUETAS_ESTADO_PRESTAMO: Record<EstadoPrestamo, string> = {
  PENDIENTE: 'Pendiente',
  ACTIVO: 'Activo',
  VENCIDO: 'Vencido',
  COMPLETADO: 'Completado',
  RECHAZADO: 'Rechazado',
  CANCELADO: 'Cancelado',
};

export const TONO_ESTADO_PRESTAMO: Record<EstadoPrestamo, TonoInsignia> = {
  PENDIENTE: 'aviso',
  ACTIVO: 'primario',
  VENCIDO: 'error',
  COMPLETADO: 'exito',
  RECHAZADO: 'neutro',
  CANCELADO: 'neutro',
};

export const ETIQUETAS_ESTADO_DETALLE: Record<EstadoDetallePrestamo, string> = {
  PENDIENTE: 'Pendiente',
  ACTIVO: 'En préstamo',
  DEVUELTO: 'Devuelto',
  RECHAZADO: 'Rechazado',
  CANCELADO: 'Cancelado',
};

export const ETIQUETAS_CONDICION: Record<CondicionDevolucion, string> = {
  BUENO: 'En buen estado',
  DANADO: 'Dañado',
  PERDIDO: 'Perdido',
};

export const ETIQUETAS_ESTADO_MORA: Record<EstadoMora, string> = {
  PENDIENTE: 'Pendiente de pago',
  PAGADA: 'Pagada',
  CONDONADA: 'Condonada',
};
