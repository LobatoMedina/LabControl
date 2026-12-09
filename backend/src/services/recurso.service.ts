/**
 * UniHelp — Servicio de recursos del inventario (Tarea D4.02).
 *
 * Reglas (matriz_actores.md):
 * - Consultar (catálogo): cualquier usuario autenticado. Por defecto no se listan los recursos
 *   DADO_DE_BAJA.
 * - Crear, editar y dar de baja: ENCARGADO_LAB solo en los laboratorios de su JWT y ADMINISTRADOR
 *   en todos (Conflicto 2). (Parte 6, W15) Además se comprueba EN LA BD que el Encargado sigue
 *   asignado y activo (`asegurarGestionLaboratorio`, laboratorio.service.ts). El AUDITOR y el
 *   SOPORTE_TECNICO solo leen (`checkRole` en recurso.routes.ts).
 * - Auditoría (F6.03): alta, edición y baja se registran en la misma transacción.
 * - Solo se crean recursos en laboratorios y categorías ACTIVOS.
 * - `codigoInterno` y `numeroSerie` son únicos (409).
 * - El `estado` no se edita con PUT: PRESTADO/DISPONIBLE los gestionan los préstamos (Parte 5) y
 *   DADO_DE_BAJA la baja lógica.
 * - Baja lógica (nunca borrado físico): `estado = DADO_DE_BAJA` + `fechaBaja` (CHECK
 *   `recursos_baja_chk`) + `motivoBaja`. Conflicto 4: no se puede dar de baja un recurso con un
 *   DetallePrestamo ACTIVO (409 `RECURSO_CON_PRESTAMO_ACTIVO`). Tampoco si tiene solicitudes
 *   PENDIENTES (409 `RECURSO_CON_SOLICITUD_PENDIENTE`): primero hay que rechazarlas.
 * - Un recurso dado de baja no se edita (409), y uno con préstamo en curso (PENDIENTE o ACTIVO) no
 *   cambia de laboratorio, porque un préstamo pertenece a un solo laboratorio (decisión 3).
 */
import type { EstadoDetallePrestamo, Prisma } from '@prisma/client';
import { prisma } from '../../prisma/prisma';
import type { ActualizarRecursoDto, CrearRecursoDto, ListarRecursosDto } from '../dto/recurso.dto';
import { ErrorConflicto, ErrorNoEncontrado } from '../errors/app.error';
import type { UsuarioAutenticado } from '../types/auth.types';
import { camposEnviados, registrarAuditoria } from './auditoria.service';
import { asegurarCategoriaActiva } from './categoria.service';
import { asegurarGestionLaboratorio, asegurarLaboratorioActivo } from './laboratorio.service';

/** Columnas que devuelve la API de un recurso, con su laboratorio y su categoría. */
export const SELECT_RECURSO = {
  id: true,
  codigoInterno: true,
  nombre: true,
  descripcion: true,
  numeroSerie: true,
  marca: true,
  modelo: true,
  imagenUrl: true,
  estado: true,
  laboratorioId: true,
  categoriaId: true,
  fechaAdquisicion: true,
  fechaBaja: true,
  motivoBaja: true,
  createdAt: true,
  updatedAt: true,
  laboratorio: { select: { id: true, codigo: true, nombre: true } },
  categoria: { select: { id: true, nombre: true } },
} satisfies Prisma.RecursoSelect;

export type RecursoApi = Prisma.RecursoGetPayload<{ select: typeof SELECT_RECURSO }>;

/** Estados de un detalle de préstamo que mantienen "ocupado" un recurso. */
const ESTADOS_DETALLE_EN_CURSO = [
  'PENDIENTE',
  'ACTIVO',
] as const satisfies readonly EstadoDetallePrestamo[];

type ClienteDetalles = Pick<Prisma.TransactionClient, 'detallePrestamo'>;

/**
 * Conflicto 2 + W15: 403 `LABORATORIO_FUERA_DE_ALCANCE` si el laboratorio no está en el JWT (sin
 * consultar la BD) y 403 `ENCARGADO_NO_VIGENTE` si la asignación ya no está vigente en la BD o la
 * cuenta no está ACTIVA. El ADMINISTRADOR pasa siempre.
 */
async function asegurarAlcance(usuario: UsuarioAutenticado, laboratorioId: number): Promise<void> {
  await asegurarGestionLaboratorio(usuario, laboratorioId, 'recursos');
}

async function buscarRecurso(id: number): Promise<RecursoApi> {
  const recurso = await prisma.recurso.findUnique({ where: { id }, select: SELECT_RECURSO });
  if (!recurso) {
    throw new ErrorNoEncontrado('RECURSO_NO_ENCONTRADO', 'El recurso no existe.');
  }
  return recurso;
}

/** Detalles de préstamo PENDIENTES o ACTIVOS del recurso (para la baja y el cambio de laboratorio). */
async function buscarDetallesEnCurso(
  cliente: ClienteDetalles,
  recursoId: number,
): Promise<{ prestamoId: number; estado: EstadoDetallePrestamo }[]> {
  return cliente.detallePrestamo.findMany({
    where: { recursoId, estado: { in: [...ESTADOS_DETALLE_EN_CURSO] } },
    select: { prestamoId: true, estado: true },
  });
}

/** 409 si otro recurso ya usa el código interno o el número de serie. */
async function asegurarIdentificadoresLibres(
  datos: { codigoInterno?: string; numeroSerie?: string | null },
  excluirId?: number,
): Promise<void> {
  const condiciones: Prisma.RecursoWhereInput[] = [];
  if (datos.codigoInterno) condiciones.push({ codigoInterno: datos.codigoInterno });
  if (datos.numeroSerie) condiciones.push({ numeroSerie: datos.numeroSerie });
  if (condiciones.length === 0) return;

  const existente = await prisma.recurso.findFirst({
    where: {
      OR: condiciones,
      ...(excluirId === undefined ? {} : { id: { not: excluirId } }),
    },
    select: { codigoInterno: true, numeroSerie: true },
  });
  if (!existente) return;
  if (datos.codigoInterno && existente.codigoInterno === datos.codigoInterno) {
    throw new ErrorConflicto(
      'RECURSO_CODIGO_DUPLICADO',
      'Ya existe un recurso con ese código interno.',
    );
  }
  throw new ErrorConflicto(
    'RECURSO_SERIE_DUPLICADA',
    'Ya existe un recurso con ese número de serie.',
  );
}

/**
 * GET /api/recursos — catálogo paginado con filtros por laboratorio, categoría, estado y texto
 * (código interno, nombre, número de serie, marca o modelo). Ordenado por código interno.
 */
export async function listarRecursos(
  filtros: ListarRecursosDto,
): Promise<{ recursos: RecursoApi[]; total: number }> {
  const { pagina, porPagina, laboratorioId, categoriaId, estado, busqueda, incluirBajas } = filtros;
  const where: Prisma.RecursoWhereInput = {};
  if (laboratorioId !== undefined) where.laboratorioId = laboratorioId;
  if (categoriaId !== undefined) where.categoriaId = categoriaId;
  if (estado) where.estado = estado;
  else if (!incluirBajas) where.estado = { not: 'DADO_DE_BAJA' };
  if (busqueda) {
    where.OR = [
      { codigoInterno: { contains: busqueda, mode: 'insensitive' } },
      { nombre: { contains: busqueda, mode: 'insensitive' } },
      { numeroSerie: { contains: busqueda, mode: 'insensitive' } },
      { marca: { contains: busqueda, mode: 'insensitive' } },
      { modelo: { contains: busqueda, mode: 'insensitive' } },
    ];
  }

  const [recursos, total] = await Promise.all([
    prisma.recurso.findMany({
      where,
      select: SELECT_RECURSO,
      orderBy: { codigoInterno: 'asc' },
      skip: (pagina - 1) * porPagina,
      take: porPagina,
    }),
    prisma.recurso.count({ where }),
  ]);
  return { recursos, total };
}

/** GET /api/recursos/:id */
export async function obtenerRecurso(id: number): Promise<RecursoApi> {
  return buscarRecurso(id);
}

/** POST /api/recursos */
export async function crearRecurso(
  usuario: UsuarioAutenticado,
  datos: CrearRecursoDto,
): Promise<RecursoApi> {
  // Primero el alcance (el JWT, sin consultar la BD: un Encargado de otro laboratorio recibe 403)
  // y después W15 (asignación vigente en la BD).
  await asegurarAlcance(usuario, datos.laboratorioId);
  await asegurarLaboratorioActivo(datos.laboratorioId);
  await asegurarCategoriaActiva(datos.categoriaId);
  await asegurarIdentificadoresLibres({
    codigoInterno: datos.codigoInterno,
    numeroSerie: datos.numeroSerie,
  });

  return prisma.$transaction(async (tx) => {
    const recurso = await tx.recurso.create({
      data: {
        codigoInterno: datos.codigoInterno,
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        numeroSerie: datos.numeroSerie,
        marca: datos.marca,
        modelo: datos.modelo,
        imagenUrl: datos.imagenUrl,
        estado: datos.estado,
        laboratorioId: datos.laboratorioId,
        categoriaId: datos.categoriaId,
        fechaAdquisicion: datos.fechaAdquisicion,
      },
      select: SELECT_RECURSO,
    });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      accion: 'RECURSO_CREADO',
      entidad: 'RECURSO',
      entidadId: recurso.id,
      detalles: {
        codigoInterno: recurso.codigoInterno,
        laboratorioId: recurso.laboratorioId,
        categoriaId: recurso.categoriaId,
        estado: recurso.estado,
      },
    });
    return recurso;
  });
}

/** PUT /api/recursos/:id */
export async function actualizarRecurso(
  usuario: UsuarioAutenticado,
  id: number,
  datos: ActualizarRecursoDto,
): Promise<RecursoApi> {
  const actual = await buscarRecurso(id);
  await asegurarAlcance(usuario, actual.laboratorioId);
  if (actual.estado === 'DADO_DE_BAJA') {
    throw new ErrorConflicto('RECURSO_DADO_DE_BAJA', 'Un recurso dado de baja no se puede editar.');
  }

  const nuevoLaboratorioId = datos.laboratorioId;
  const cambiaLaboratorio =
    nuevoLaboratorioId !== undefined && nuevoLaboratorioId !== actual.laboratorioId;
  if (nuevoLaboratorioId !== undefined && cambiaLaboratorio) {
    // También hace falta alcance (y asignación vigente) sobre el laboratorio de destino.
    await asegurarAlcance(usuario, nuevoLaboratorioId);
    await asegurarLaboratorioActivo(nuevoLaboratorioId);
    const enCurso = await buscarDetallesEnCurso(prisma, id);
    if (enCurso.length > 0 || actual.estado === 'PRESTADO') {
      throw new ErrorConflicto(
        'RECURSO_CON_PRESTAMO_EN_CURSO',
        'No se puede cambiar de laboratorio un recurso con préstamos pendientes o activos.',
        { prestamos: enCurso.map(({ prestamoId }) => prestamoId) },
      );
    }
  }
  if (datos.categoriaId !== undefined && datos.categoriaId !== actual.categoriaId) {
    await asegurarCategoriaActiva(datos.categoriaId);
  }
  await asegurarIdentificadoresLibres(
    { codigoInterno: datos.codigoInterno, numeroSerie: datos.numeroSerie },
    id,
  );

  return prisma.$transaction(async (tx) => {
    const recurso = await tx.recurso.update({
      where: { id },
      data: {
        codigoInterno: datos.codigoInterno,
        nombre: datos.nombre,
        descripcion: datos.descripcion,
        numeroSerie: datos.numeroSerie,
        marca: datos.marca,
        modelo: datos.modelo,
        imagenUrl: datos.imagenUrl,
        laboratorioId: datos.laboratorioId,
        categoriaId: datos.categoriaId,
        fechaAdquisicion: datos.fechaAdquisicion,
      },
      select: SELECT_RECURSO,
    });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      accion: 'RECURSO_ACTUALIZADO',
      entidad: 'RECURSO',
      entidadId: id,
      detalles: cambiaLaboratorio
        ? {
            campos: camposEnviados(datos),
            laboratorioAnterior: actual.laboratorioId,
            laboratorioNuevo: nuevoLaboratorioId ?? null,
          }
        : { campos: camposEnviados(datos) },
    });
    return recurso;
  });
}

/**
 * PATCH /api/recursos/:id/baja — `{ motivo }`. Baja lógica (Conflicto 4). La comprobación de
 * préstamos y la actualización van en la misma transacción.
 */
export async function darDeBajaRecurso(
  usuario: UsuarioAutenticado,
  id: number,
  motivo: string,
): Promise<RecursoApi> {
  const actual = await buscarRecurso(id);
  await asegurarAlcance(usuario, actual.laboratorioId);
  if (actual.estado === 'DADO_DE_BAJA') {
    throw new ErrorConflicto('RECURSO_YA_DADO_DE_BAJA', 'El recurso ya está dado de baja.');
  }

  return prisma.$transaction(async (tx) => {
    const enCurso = await buscarDetallesEnCurso(tx, id);
    const activos = enCurso.filter(({ estado }) => estado === 'ACTIVO');
    if (activos.length > 0 || actual.estado === 'PRESTADO') {
      throw new ErrorConflicto(
        'RECURSO_CON_PRESTAMO_ACTIVO',
        'No se puede dar de baja un recurso con un préstamo activo. Registre antes su devolución.',
        { prestamos: activos.map(({ prestamoId }) => prestamoId) },
      );
    }
    if (enCurso.length > 0) {
      throw new ErrorConflicto(
        'RECURSO_CON_SOLICITUD_PENDIENTE',
        'El recurso tiene solicitudes de préstamo pendientes. Recháselas antes de darlo de baja.',
        { prestamos: enCurso.map(({ prestamoId }) => prestamoId) },
      );
    }

    const recurso = await tx.recurso.update({
      where: { id },
      data: { estado: 'DADO_DE_BAJA', fechaBaja: new Date(), motivoBaja: motivo },
      select: SELECT_RECURSO,
    });
    await registrarAuditoria(tx, {
      usuarioId: usuario.id,
      accion: 'RECURSO_DADO_DE_BAJA',
      entidad: 'RECURSO',
      entidadId: id,
      detalles: {
        codigoInterno: actual.codigoInterno,
        laboratorioId: actual.laboratorioId,
        estadoAnterior: actual.estado,
        motivo,
      },
    });
    return recurso;
  });
}
