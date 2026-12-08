/**
 * Datos de prueba para los tests de la API: filas de usuario con la forma de `SELECT_PERFIL` y
 * tokens JWT firmados con el JWT_SECRET de tests/setup.ts.
 */
import type {
  CondicionRecurso,
  EstadoDetallePrestamo,
  EstadoMora,
  EstadoPrestamo,
  EstadoRecurso,
  EstadoUsuario,
  RolCodigo,
} from '@prisma/client';
import { firmarToken } from '../../src/utils/jwt.util';

export interface UsuarioPrueba {
  id: number;
  roles: RolCodigo[];
  laboratorios: number[];
}

const usuario = (id: number, roles: RolCodigo[], laboratorios: number[] = []): UsuarioPrueba => ({
  id,
  roles,
  laboratorios,
});

/** Mismos perfiles que el seed de desarrollo (laboratorio 1 = LAB-COMP, 2 = LAB-ELEC). */
export const USUARIOS = {
  estudiante: usuario(1, ['ESTUDIANTE']),
  docente: usuario(2, ['DOCENTE']),
  encargadoComputacion: usuario(3, ['ENCARGADO_LAB'], [1]),
  encargadoElectronica: usuario(4, ['ENCARGADO_LAB'], [2]),
  administrador: usuario(5, ['ADMINISTRADOR']),
  auditor: usuario(6, ['AUDITOR']),
  soporte: usuario(7, ['SOPORTE_TECNICO']),
  dobleRol: usuario(8, ['ESTUDIANTE', 'DOCENTE']),
};

/** Valor de la cabecera Authorization para un usuario de prueba. */
export function bearer(u: UsuarioPrueba): string {
  return `Bearer ${firmarToken({ sub: u.id, roles: u.roles, laboratorios: u.laboratorios })}`;
}

export interface OpcionesFila {
  id?: number;
  nombre?: string;
  apellido?: string;
  correo?: string;
  telefono?: string | null;
  codigoInstitucional?: string | null;
  estado?: EstadoUsuario;
  motivoBloqueo?: string | null;
  roles?: RolCodigo[];
  laboratorios?: number[];
  contrasenaHash?: string;
}

/** Fila de `usuarios` tal como la devuelve Prisma con `select: SELECT_PERFIL`. */
export function filaUsuario(opciones: OpcionesFila = {}) {
  const fecha = new Date('2026-12-01T10:00:00.000Z');
  return {
    id: opciones.id ?? 1,
    nombre: opciones.nombre ?? 'Ana',
    apellido: opciones.apellido ?? 'Torres',
    correo: opciones.correo ?? 'estudiante@unihelp.edu',
    telefono: opciones.telefono ?? null,
    codigoInstitucional: opciones.codigoInstitucional ?? null,
    estado: opciones.estado ?? 'ACTIVO',
    motivoBloqueo: opciones.motivoBloqueo ?? null,
    ultimoAcceso: null,
    createdAt: fecha,
    updatedAt: fecha,
    roles: (opciones.roles ?? ['ESTUDIANTE']).map((codigo) => ({ rol: { codigo } })),
    laboratoriosAsignados: (opciones.laboratorios ?? []).map((laboratorioId) => ({ laboratorioId })),
    ...(opciones.contrasenaHash === undefined ? {} : { contrasenaHash: opciones.contrasenaHash }),
  };
}

// ---------------------------------------------------------------------------------------------
// Parte 4 — inventario (mismas formas que SELECT_CATEGORIA, SELECT_LABORATORIO,
// SELECT_ASIGNACION y SELECT_RECURSO). Laboratorio 1 = LAB-COMP, 2 = LAB-ELEC (como el seed).
// ---------------------------------------------------------------------------------------------

const FECHA_FILA = new Date('2026-12-01T10:00:00.000Z');

const LABORATORIOS_PRUEBA: Record<number, { codigo: string; nombre: string }> = {
  1: { codigo: 'LAB-COMP', nombre: 'Laboratorio de Computación' },
  2: { codigo: 'LAB-ELEC', nombre: 'Laboratorio de Electrónica' },
};

function datosLaboratorio(id: number): { codigo: string; nombre: string } {
  return LABORATORIOS_PRUEBA[id] ?? { codigo: `LAB-${id}`, nombre: `Laboratorio ${id}` };
}

export interface FilaCategoria {
  id: number;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function filaCategoria(opciones: Partial<FilaCategoria> = {}): FilaCategoria {
  return {
    id: 1,
    nombre: 'Computadoras portátiles',
    descripcion: null,
    activo: true,
    createdAt: FECHA_FILA,
    updatedAt: FECHA_FILA,
    ...opciones,
  };
}

export interface FilaLaboratorio {
  id: number;
  codigo: string;
  nombre: string;
  ubicacion: string | null;
  descripcion: string | null;
  activo: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function filaLaboratorio(opciones: Partial<FilaLaboratorio> = {}): FilaLaboratorio {
  const id = opciones.id ?? 1;
  return {
    id,
    ...datosLaboratorio(id),
    ubicacion: null,
    descripcion: null,
    activo: true,
    createdAt: FECHA_FILA,
    updatedAt: FECHA_FILA,
    ...opciones,
  };
}

export interface FilaAsignacion {
  id: number;
  laboratorioId: number;
  usuarioId: number;
  fechaAsignacion: Date;
  fechaFin: Date | null;
  usuario: { id: number; nombre: string; apellido: string; correo: string };
}

export function filaAsignacion(opciones: Partial<FilaAsignacion> = {}): FilaAsignacion {
  const usuarioId = opciones.usuarioId ?? 3;
  return {
    id: 1,
    laboratorioId: 1,
    fechaAsignacion: FECHA_FILA,
    fechaFin: null,
    usuario: {
      id: usuarioId,
      nombre: 'Laura',
      apellido: 'Gómez',
      correo: `encargado${usuarioId}@unihelp.edu`,
    },
    ...opciones,
    usuarioId,
  };
}

export interface FilaRecurso {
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
  fechaAdquisicion: Date | null;
  fechaBaja: Date | null;
  motivoBaja: string | null;
  createdAt: Date;
  updatedAt: Date;
  laboratorio: { id: number; codigo: string; nombre: string };
  categoria: { id: number; nombre: string };
}

export function filaRecurso(opciones: Partial<FilaRecurso> = {}): FilaRecurso {
  const laboratorioId = opciones.laboratorioId ?? 1;
  const categoriaId = opciones.categoriaId ?? 1;
  return {
    id: 1,
    codigoInterno: 'COMP-LAP-001',
    nombre: 'Laptop Dell Latitude 5440',
    descripcion: null,
    numeroSerie: 'DL5440-0001',
    marca: 'Dell',
    modelo: 'Latitude 5440',
    imagenUrl: null,
    estado: 'DISPONIBLE',
    fechaAdquisicion: null,
    fechaBaja: null,
    motivoBaja: null,
    createdAt: FECHA_FILA,
    updatedAt: FECHA_FILA,
    laboratorio: { id: laboratorioId, ...datosLaboratorio(laboratorioId) },
    categoria: { id: categoriaId, nombre: 'Computadoras portátiles' },
    ...opciones,
    laboratorioId,
    categoriaId,
  };
}

// ---------------------------------------------------------------------------------------------
// Parte 5 — préstamos (misma forma que SELECT_PRESTAMO y SELECT_MORA).
// ---------------------------------------------------------------------------------------------

/** Fecha esperada por defecto: muy en el futuro, para que la aprobación no la considere vencida. */
export const FECHA_FUTURA = new Date('2099-12-31T18:00:00.000Z');

export interface FilaMora {
  id: number;
  prestamoId: number;
  usuarioId: number;
  diasRetraso: number;
  montoPorDia: string;
  montoTotal: string;
  estado: EstadoMora;
  fechaGeneracion: Date;
  fechaResolucion: Date | null;
  observaciones: string | null;
}

export function filaMora(opciones: Partial<FilaMora> = {}): FilaMora {
  return {
    id: 1,
    prestamoId: 1,
    usuarioId: 1,
    diasRetraso: 2,
    montoPorDia: '1',
    montoTotal: '2',
    estado: 'PENDIENTE',
    fechaGeneracion: FECHA_FILA,
    fechaResolucion: null,
    observaciones: null,
    ...opciones,
  };
}

export interface FilaDetallePrestamo {
  id: number;
  recursoId: number;
  estado: EstadoDetallePrestamo;
  condicionDevolucion: CondicionRecurso | null;
  fechaDevolucion: Date | null;
  observacionesDevolucion: string | null;
  recurso: { id: number; codigoInterno: string; nombre: string; estado: EstadoRecurso };
}

export interface FilaPrestamo {
  id: number;
  solicitanteId: number;
  rolSolicitante: RolCodigo;
  laboratorioId: number;
  estado: EstadoPrestamo;
  proposito: string | null;
  fechaSolicitud: Date;
  fechaDevolucionEsperada: Date;
  revisadoPorId: number | null;
  fechaRevision: Date | null;
  motivoRechazo: string | null;
  fechaDevolucionReal: Date | null;
  recibidoPorId: number | null;
  observaciones: string | null;
  createdAt: Date;
  updatedAt: Date;
  solicitante: { id: number; nombre: string; apellido: string; correo: string };
  revisadoPor: { id: number; nombre: string; apellido: string; correo: string } | null;
  recibidoPor: { id: number; nombre: string; apellido: string; correo: string } | null;
  laboratorio: { id: number; codigo: string; nombre: string };
  detalles: FilaDetallePrestamo[];
  mora: FilaMora | null;
}

/** Estado de los detalles según el estado del préstamo. */
const ESTADO_DETALLE: Record<EstadoPrestamo, EstadoDetallePrestamo> = {
  PENDIENTE: 'PENDIENTE',
  ACTIVO: 'ACTIVO',
  VENCIDO: 'ACTIVO',
  COMPLETADO: 'DEVUELTO',
  RECHAZADO: 'RECHAZADO',
  CANCELADO: 'CANCELADO',
};

const ESTADO_RECURSO_EN_PRESTAMO: Record<EstadoPrestamo, EstadoRecurso> = {
  PENDIENTE: 'DISPONIBLE',
  ACTIVO: 'PRESTADO',
  VENCIDO: 'PRESTADO',
  COMPLETADO: 'DISPONIBLE',
  RECHAZADO: 'DISPONIBLE',
  CANCELADO: 'DISPONIBLE',
};

/**
 * Préstamo con la forma de `SELECT_PRESTAMO`. `recursos` (IDs) genera un detalle por recurso, con
 * id `<id del préstamo> * 10 + n` y el estado coherente con el del préstamo.
 */
export function filaPrestamo(
  opciones: Partial<FilaPrestamo> & { recursos?: number[] } = {},
): FilaPrestamo {
  const { recursos = [1], ...resto } = opciones;
  const id = resto.id ?? 1;
  const estado = resto.estado ?? 'PENDIENTE';
  const solicitanteId = resto.solicitanteId ?? 1;
  const laboratorioId = resto.laboratorioId ?? 1;
  return {
    id,
    solicitanteId,
    rolSolicitante: 'ESTUDIANTE',
    laboratorioId,
    estado,
    proposito: null,
    fechaSolicitud: FECHA_FILA,
    fechaDevolucionEsperada: FECHA_FUTURA,
    revisadoPorId: null,
    fechaRevision: null,
    motivoRechazo: null,
    fechaDevolucionReal: null,
    recibidoPorId: null,
    observaciones: null,
    createdAt: FECHA_FILA,
    updatedAt: FECHA_FILA,
    solicitante: {
      id: solicitanteId,
      nombre: 'Ana',
      apellido: 'Torres',
      correo: `usuario${solicitanteId}@unihelp.edu`,
    },
    revisadoPor: null,
    recibidoPor: null,
    laboratorio: { id: laboratorioId, ...datosLaboratorio(laboratorioId) },
    detalles: recursos.map((recursoId, indice) => ({
      id: id * 10 + indice + 1,
      recursoId,
      estado: ESTADO_DETALLE[estado],
      condicionDevolucion: null,
      fechaDevolucion: null,
      observacionesDevolucion: null,
      recurso: {
        id: recursoId,
        codigoInterno: `COMP-LAP-00${recursoId}`,
        nombre: 'Laptop Dell Latitude 5440',
        estado: ESTADO_RECURSO_EN_PRESTAMO[estado],
      },
    })),
    mora: null,
    ...resto,
  };
}
