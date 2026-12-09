import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import { vi } from 'vitest';
import type { AuthContextValue } from '../contexts/AuthContext';
import type { Categoria, Laboratorio, PerfilUsuario, Prestamo, Recurso } from '../types/api';

/** Perfil de prueba. Por defecto es un Estudiante activo llamado Ana Pérez. */
export function crearPerfil(sobrescribir: Partial<PerfilUsuario> = {}): PerfilUsuario {
  return {
    id: 1,
    nombre: 'Ana',
    apellido: 'Pérez',
    correo: 'ana@unihelp.edu',
    telefono: null,
    codigoInstitucional: 'EST-001',
    estado: 'ACTIVO',
    motivoBloqueo: null,
    ultimoAcceso: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    roles: ['ESTUDIANTE'],
    laboratorios: [],
    ...sobrescribir,
  };
}

/** Valor de AuthContext con funciones espía, para renderizar componentes sin AuthProvider real. */
export function proveedorSesion(
  usuario: PerfilUsuario | null,
  cargando = false,
): AuthContextValue & {
  iniciarSesion: ReturnType<typeof vi.fn>;
  cerrarSesion: ReturnType<typeof vi.fn>;
  actualizarUsuario: ReturnType<typeof vi.fn>;
} {
  return {
    usuario,
    cargando,
    iniciarSesion: vi.fn(),
    cerrarSesion: vi.fn(),
    actualizarUsuario: vi.fn(),
  };
}

/** Laboratorio de prueba: Computación (id 1). */
export function crearLaboratorio(sobrescribir: Partial<Laboratorio> = {}): Laboratorio {
  return {
    id: 1,
    codigo: 'LAB-COMP',
    nombre: 'Computación',
    ubicacion: null,
    descripcion: null,
    activo: true,
    ...sobrescribir,
  };
}

/** Categoría de prueba: Portátiles (id 1). */
export function crearCategoria(sobrescribir: Partial<Categoria> = {}): Categoria {
  return { id: 1, nombre: 'Portátiles', descripcion: null, activo: true, ...sobrescribir };
}

/** Recurso de prueba: "Laptop Dell", disponible, del laboratorio Computación. */
export function crearRecurso(sobrescribir: Partial<Recurso> = {}): Recurso {
  return {
    id: 1,
    codigoInterno: 'COMP-LAP-001',
    nombre: 'Laptop Dell',
    descripcion: null,
    numeroSerie: null,
    marca: null,
    modelo: null,
    imagenUrl: null,
    estado: 'DISPONIBLE',
    laboratorioId: 1,
    categoriaId: 1,
    fechaAdquisicion: null,
    fechaBaja: null,
    motivoBaja: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    laboratorio: { id: 1, codigo: 'LAB-COMP', nombre: 'Computación' },
    categoria: { id: 1, nombre: 'Portátiles' },
    ...sobrescribir,
  };
}

/** Préstamo de prueba: PENDIENTE, solicitado por Ana Pérez con un solo recurso. */
export function armarPrestamo(sobrescribir: Partial<Prestamo> = {}): Prestamo {
  return {
    id: 1,
    solicitanteId: 1,
    rolSolicitante: 'ESTUDIANTE',
    laboratorioId: 1,
    estado: 'PENDIENTE',
    proposito: null,
    fechaSolicitud: '2026-12-01T10:00:00.000Z',
    fechaDevolucionEsperada: '2026-12-04T10:00:00.000Z',
    revisadoPorId: null,
    fechaRevision: null,
    motivoRechazo: null,
    fechaDevolucionReal: null,
    recibidoPorId: null,
    observaciones: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    solicitante: { id: 1, nombre: 'Ana', apellido: 'Pérez', correo: 'ana@unihelp.edu' },
    revisadoPor: null,
    recibidoPor: null,
    laboratorio: { id: 1, codigo: 'LAB-COMP', nombre: 'Computación' },
    detalles: [
      {
        id: 10,
        recursoId: 1,
        estado: 'PENDIENTE',
        condicionDevolucion: null,
        fechaDevolucion: null,
        observacionesDevolucion: null,
        recurso: { id: 1, codigoInterno: 'COMP-LAP-001', nombre: 'Laptop Dell', estado: 'DISPONIBLE' },
      },
    ],
    mora: null,
    ...sobrescribir,
  };
}

/** Error de Axios con el cuerpo `{ error: { codigo, mensaje, detalles } }` de la API. */
export function errorApi(
  status: number,
  mensaje: string,
  codigo = 'ERROR',
  detalles?: unknown,
): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  const respuesta = {
    status,
    statusText: '',
    headers: {},
    config,
    data: { error: { codigo, mensaje, detalles } },
  } as AxiosResponse;
  return new AxiosError(mensaje, codigo, config, undefined, respuesta);
}
