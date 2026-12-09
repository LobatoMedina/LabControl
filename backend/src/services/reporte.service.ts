/**
 * UniHelp — Reportes de inventario, préstamos y vencidos (Tarea F6.01).
 *
 * Permisos (PLAN_DESARROLLO.md F6.01 y matriz_actores.md):
 * - ADMINISTRADOR (§2.4 `REPORTE_LEER_GLOBAL`) y AUDITOR (§2.5 `REPORTE_AUDITORIA`; §3 "Inventario y
 *   Reportes: R (global)"): todos los laboratorios.
 * - ENCARGADO_LAB (§2.3 `REPORTE_LEER`): solo los laboratorios a su cargo, según su JWT (como el
 *   resto de LECTURAS; W15 solo se aplica a las escrituras). Sin `laboratorioId` se limita a sus
 *   laboratorios; con un `laboratorioId` ajeno → 403 `LABORATORIO_FUERA_DE_ALCANCE`.
 * - El resto de roles no accede (`checkRole` en reporte.routes.ts).
 *
 * Los reportes NO se paginan (son para exportar): devuelven todas las filas hasta
 * `MAX_FILAS_REPORTE`; si hay más, `meta.truncado = true` y hay que acotar los filtros.
 * Salida: `{ data, meta }` en JSON o CSV (utils/csv.util.ts) con las columnas definidas aquí.
 */
import type { EstadoPrestamo, EstadoRecurso, Prisma } from '@prisma/client';
import { prisma } from '../../prisma/prisma';
import { ROLES } from '../constants/roles.constants';
import { ESTADOS_PRESTAMO } from '../dto/prestamo.dto';
import { ESTADOS_RECURSO } from '../dto/recurso.dto';
import type {
  ReporteInventarioDto,
  ReportePrestamosDto,
  ReporteVencidosDto,
} from '../dto/reporte.dto';
import { ErrorProhibido } from '../errors/app.error';
import type { UsuarioAutenticado } from '../types/auth.types';
import { generarCsv, type ColumnaCsv, type SeparadorCsv } from '../utils/csv.util';
import { diaIso, filtroRangoFechas } from '../utils/fechas.util';
import { tieneAlcanceLaboratorio, tieneAlgunRol } from '../utils/rbac.util';
import { obtenerConfiguracion } from './configuracion.service';
import { calcularMora, marcarPrestamosVencidos, type CalculoMora } from './mora.service';
import { SELECT_PRESTAMO, type PrestamoApi } from './prestamo.service';
import { SELECT_RECURSO, type RecursoApi } from './recurso.service';

/** Máximo de filas de un reporte (protege la memoria del servidor). */
export const MAX_FILAS_REPORTE = 5000;

/** Metadatos comunes de los reportes. */
export interface MetaReporte {
  total: number;
  /** `true` si había más de `MAX_FILAS_REPORTE` filas y solo se devuelven las primeras. */
  truncado: boolean;
  generadoEn: Date;
  /** Laboratorios incluidos: `null` = todos (ADMINISTRADOR/AUDITOR sin filtro). */
  laboratorios: number[] | null;
}

export interface ReporteInventario {
  filas: RecursoApi[];
  meta: MetaReporte & { porEstado: Record<EstadoRecurso, number> };
}

export interface ReportePrestamos {
  filas: PrestamoApi[];
  meta: MetaReporte & { porEstado: Record<EstadoPrestamo, number> };
}

/** Préstamo vencido con el retraso y la mora que tendría si se devolviera ahora (Conflicto 5). */
export type PrestamoVencidoApi = PrestamoApi & { diasRetraso: number; moraEstimada: CalculoMora };

export interface ReporteVencidos {
  filas: PrestamoVencidoApi[];
  meta: MetaReporte & { montoMoraEstimadaTotal: number };
}

// ---------------------------------------------------------------------------------------------
// Alcance
// ---------------------------------------------------------------------------------------------

export interface AlcanceReporte {
  /** Filtro de Prisma para `laboratorioId` (`undefined` = sin filtro). */
  filtro: number | { in: number[] } | undefined;
  laboratorios: number[] | null;
}

/** Laboratorios que puede ver el usuario en un reporte (ver la cabecera del archivo). */
export function resolverAlcanceReporte(
  usuario: UsuarioAutenticado,
  laboratorioId: number | undefined,
): AlcanceReporte {
  // ADMINISTRADOR (pasa cualquier tieneAlgunRol) y AUDITOR: alcance global.
  if (tieneAlgunRol(usuario, [ROLES.AUDITOR])) {
    return laboratorioId === undefined
      ? { filtro: undefined, laboratorios: null }
      : { filtro: laboratorioId, laboratorios: [laboratorioId] };
  }
  if (laboratorioId !== undefined) {
    if (!tieneAlcanceLaboratorio(usuario, laboratorioId)) {
      throw new ErrorProhibido(
        'LABORATORIO_FUERA_DE_ALCANCE',
        'Solo puede generar reportes de los laboratorios a su cargo.',
      );
    }
    return { filtro: laboratorioId, laboratorios: [laboratorioId] };
  }
  const propios = usuario.roles.includes(ROLES.ENCARGADO_LAB) ? [...usuario.laboratorios] : [];
  return { filtro: { in: propios }, laboratorios: propios };
}

function recortar<T>(filas: T[]): { filas: T[]; truncado: boolean } {
  const truncado = filas.length > MAX_FILAS_REPORTE;
  return { filas: truncado ? filas.slice(0, MAX_FILAS_REPORTE) : filas, truncado };
}

function contarPor<K extends string>(
  claves: readonly K[],
  valores: readonly K[],
): Record<K, number> {
  const conteo = Object.fromEntries(claves.map((clave) => [clave, 0])) as Record<K, number>;
  for (const valor of valores) conteo[valor] += 1;
  return conteo;
}

// ---------------------------------------------------------------------------------------------
// GET /api/reportes/inventario
// ---------------------------------------------------------------------------------------------

export async function reporteInventario(
  usuario: UsuarioAutenticado,
  filtros: ReporteInventarioDto,
): Promise<ReporteInventario> {
  const alcance = resolverAlcanceReporte(usuario, filtros.laboratorioId);
  const where: Prisma.RecursoWhereInput = {};
  if (alcance.filtro !== undefined) where.laboratorioId = alcance.filtro;
  if (filtros.categoriaId !== undefined) where.categoriaId = filtros.categoriaId;
  if (filtros.estado) where.estado = filtros.estado;
  else if (!filtros.incluirBajas) where.estado = { not: 'DADO_DE_BAJA' };

  const generadoEn = new Date();
  const { filas, truncado } = recortar(
    await prisma.recurso.findMany({
      where,
      select: SELECT_RECURSO,
      orderBy: [{ laboratorio: { codigo: 'asc' } }, { codigoInterno: 'asc' }],
      take: MAX_FILAS_REPORTE + 1,
    }),
  );
  return {
    filas,
    meta: {
      total: filas.length,
      truncado,
      generadoEn,
      laboratorios: alcance.laboratorios,
      porEstado: contarPor(
        ESTADOS_RECURSO,
        filas.map(({ estado }) => estado),
      ),
    },
  };
}

export const COLUMNAS_INVENTARIO: readonly ColumnaCsv<RecursoApi>[] = [
  { encabezado: 'id', valor: (r) => r.id },
  { encabezado: 'codigo_interno', valor: (r) => r.codigoInterno },
  { encabezado: 'nombre', valor: (r) => r.nombre },
  { encabezado: 'categoria', valor: (r) => r.categoria.nombre },
  { encabezado: 'laboratorio_codigo', valor: (r) => r.laboratorio.codigo },
  { encabezado: 'laboratorio', valor: (r) => r.laboratorio.nombre },
  { encabezado: 'estado', valor: (r) => r.estado },
  { encabezado: 'marca', valor: (r) => r.marca },
  { encabezado: 'modelo', valor: (r) => r.modelo },
  { encabezado: 'numero_serie', valor: (r) => r.numeroSerie },
  {
    encabezado: 'fecha_adquisicion',
    valor: (r) => (r.fechaAdquisicion ? diaIso(r.fechaAdquisicion) : null),
  },
  { encabezado: 'fecha_baja', valor: (r) => r.fechaBaja },
  { encabezado: 'motivo_baja', valor: (r) => r.motivoBaja },
];

// ---------------------------------------------------------------------------------------------
// GET /api/reportes/prestamos (activos e historial)
// ---------------------------------------------------------------------------------------------

export async function reportePrestamos(
  usuario: UsuarioAutenticado,
  filtros: ReportePrestamosDto,
): Promise<ReportePrestamos> {
  const alcance = resolverAlcanceReporte(usuario, filtros.laboratorioId);
  const generadoEn = new Date();
  // Conflicto 5: antes de consultar, los ACTIVOS fuera de plazo pasan a VENCIDO.
  await marcarPrestamosVencidos(generadoEn);

  const where: Prisma.PrestamoWhereInput = {};
  if (alcance.filtro !== undefined) where.laboratorioId = alcance.filtro;
  if (filtros.estado) where.estado = filtros.estado;
  const fechaSolicitud = filtroRangoFechas(filtros.desde, filtros.hasta);
  if (fechaSolicitud) where.fechaSolicitud = fechaSolicitud;

  const { filas, truncado } = recortar(
    await prisma.prestamo.findMany({
      where,
      select: SELECT_PRESTAMO,
      orderBy: [{ fechaSolicitud: 'desc' }, { id: 'desc' }],
      take: MAX_FILAS_REPORTE + 1,
    }),
  );
  return {
    filas,
    meta: {
      total: filas.length,
      truncado,
      generadoEn,
      laboratorios: alcance.laboratorios,
      porEstado: contarPor(
        ESTADOS_PRESTAMO,
        filas.map(({ estado }) => estado),
      ),
    },
  };
}

const nombreCompleto = (persona: { nombre: string; apellido: string } | null): string | null =>
  persona ? `${persona.nombre} ${persona.apellido}` : null;

const codigosRecursos = (prestamo: PrestamoApi): string =>
  prestamo.detalles.map(({ recurso }) => recurso.codigoInterno).join(' | ');

export const COLUMNAS_PRESTAMOS: readonly ColumnaCsv<PrestamoApi>[] = [
  { encabezado: 'id', valor: (p) => p.id },
  { encabezado: 'estado', valor: (p) => p.estado },
  { encabezado: 'laboratorio_codigo', valor: (p) => p.laboratorio.codigo },
  { encabezado: 'solicitante', valor: (p) => nombreCompleto(p.solicitante) },
  { encabezado: 'correo_solicitante', valor: (p) => p.solicitante.correo },
  { encabezado: 'rol_solicitante', valor: (p) => p.rolSolicitante },
  { encabezado: 'recursos', valor: codigosRecursos },
  { encabezado: 'fecha_solicitud', valor: (p) => p.fechaSolicitud },
  { encabezado: 'fecha_devolucion_esperada', valor: (p) => p.fechaDevolucionEsperada },
  { encabezado: 'fecha_devolucion_real', valor: (p) => p.fechaDevolucionReal },
  { encabezado: 'revisado_por', valor: (p) => nombreCompleto(p.revisadoPor) },
  { encabezado: 'motivo_rechazo', valor: (p) => p.motivoRechazo },
  { encabezado: 'recibido_por', valor: (p) => nombreCompleto(p.recibidoPor) },
  { encabezado: 'mora_estado', valor: (p) => p.mora?.estado ?? null },
  { encabezado: 'mora_monto_total', valor: (p) => (p.mora ? String(p.mora.montoTotal) : null) },
];

// ---------------------------------------------------------------------------------------------
// GET /api/reportes/vencidos
// ---------------------------------------------------------------------------------------------

/**
 * Préstamos VENCIDOS y ACTIVOS con la fecha ya pasada (no depende del job de vencimientos), con
 * los días de retraso y la mora estimada a la hora del reporte. Los más atrasados primero.
 */
export async function reporteVencidos(
  usuario: UsuarioAutenticado,
  filtros: ReporteVencidosDto,
): Promise<ReporteVencidos> {
  const alcance = resolverAlcanceReporte(usuario, filtros.laboratorioId);
  const generadoEn = new Date();

  const where: Prisma.PrestamoWhereInput = {
    OR: [
      { estado: 'VENCIDO' },
      { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: generadoEn } },
    ],
  };
  if (alcance.filtro !== undefined) where.laboratorioId = alcance.filtro;
  const fechaEsperada = filtroRangoFechas(filtros.desde, filtros.hasta);
  if (fechaEsperada) where.fechaDevolucionEsperada = fechaEsperada;

  const [prestamos, configuracion] = await Promise.all([
    prisma.prestamo.findMany({
      where,
      select: SELECT_PRESTAMO,
      orderBy: [{ fechaDevolucionEsperada: 'asc' }, { id: 'asc' }],
      take: MAX_FILAS_REPORTE + 1,
    }),
    obtenerConfiguracion(),
  ]);
  const { filas: recortadas, truncado } = recortar(prestamos);
  const filas = recortadas.map((prestamo) => {
    const moraEstimada = calcularMora(prestamo.fechaDevolucionEsperada, generadoEn, configuracion);
    return { ...prestamo, diasRetraso: moraEstimada.diasRetraso, moraEstimada };
  });
  // Suma en céntimos (como calcularMora) para no acumular errores de coma flotante.
  const centimos = filas.reduce(
    (suma, { moraEstimada }) => suma + Math.round(moraEstimada.montoTotal * 100),
    0,
  );
  return {
    filas,
    meta: {
      total: filas.length,
      truncado,
      generadoEn,
      laboratorios: alcance.laboratorios,
      montoMoraEstimadaTotal: centimos / 100,
    },
  };
}

export const COLUMNAS_VENCIDOS: readonly ColumnaCsv<PrestamoVencidoApi>[] = [
  { encabezado: 'id', valor: (p) => p.id },
  { encabezado: 'estado', valor: (p) => p.estado },
  { encabezado: 'laboratorio_codigo', valor: (p) => p.laboratorio.codigo },
  { encabezado: 'solicitante', valor: (p) => nombreCompleto(p.solicitante) },
  { encabezado: 'correo_solicitante', valor: (p) => p.solicitante.correo },
  { encabezado: 'recursos', valor: codigosRecursos },
  { encabezado: 'fecha_devolucion_esperada', valor: (p) => p.fechaDevolucionEsperada },
  { encabezado: 'dias_retraso', valor: (p) => p.diasRetraso },
  { encabezado: 'dias_cobrables', valor: (p) => p.moraEstimada.diasCobrables },
  { encabezado: 'mora_estimada', valor: (p) => p.moraEstimada.montoTotal },
];

// ---------------------------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------------------------

export function inventarioCsv(filas: readonly RecursoApi[], separador: SeparadorCsv): string {
  return generarCsv(COLUMNAS_INVENTARIO, filas, separador);
}

export function prestamosCsv(filas: readonly PrestamoApi[], separador: SeparadorCsv): string {
  return generarCsv(COLUMNAS_PRESTAMOS, filas, separador);
}

export function vencidosCsv(filas: readonly PrestamoVencidoApi[], separador: SeparadorCsv): string {
  return generarCsv(COLUMNAS_VENCIDOS, filas, separador);
}

/** Nombre del archivo descargado: `unihelp-<reporte>-AAAA-MM-DD.csv`. */
export function nombreArchivoReporte(reporte: string, fecha: Date): string {
  return `unihelp-${reporte}-${diaIso(fecha)}.csv`;
}
