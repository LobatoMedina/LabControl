/**
 * UniHelp — Servicio de categorías de recursos (Tarea D4.01).
 *
 * Reglas:
 * - Leer: cualquier usuario autenticado. Crear, editar y desactivar: solo ADMINISTRADOR (lo
 *   garantiza `checkRole` en categoria.routes.ts).
 * - Sin borrado físico (schema.prisma: los registros de negocio usan baja lógica): DELETE
 *   desactiva (`activo = false`). Una categoría inactiva sigue clasificando sus recursos, pero no
 *   admite recursos nuevos (`asegurarCategoriaActiva`, que usa recurso.service).
 * - El nombre es único sin distinguir mayúsculas (409 `CATEGORIA_DUPLICADA`).
 * - Auditoría (F6.03): alta, edición y desactivación se registran en la misma transacción.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../../prisma/prisma';
import type {
  ActualizarCategoriaDto,
  CrearCategoriaDto,
  ListarCategoriasDto,
} from '../dto/categoria.dto';
import { ErrorConflicto, ErrorNoEncontrado } from '../errors/app.error';
import { camposEnviados, registrarAuditoria } from './auditoria.service';

/** Columnas que devuelve la API de una categoría. */
export const SELECT_CATEGORIA = {
  id: true,
  nombre: true,
  descripcion: true,
  activo: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.CategoriaSelect;

export type CategoriaApi = Prisma.CategoriaGetPayload<{ select: typeof SELECT_CATEGORIA }>;

/** 409 si otra categoría ya usa ese nombre (sin distinguir mayúsculas). */
async function asegurarNombreLibre(nombre: string, excluirId?: number): Promise<void> {
  const existente = await prisma.categoria.findFirst({
    where: {
      nombre: { equals: nombre, mode: 'insensitive' },
      ...(excluirId === undefined ? {} : { id: { not: excluirId } }),
    },
    select: { id: true },
  });
  if (existente) {
    throw new ErrorConflicto('CATEGORIA_DUPLICADA', 'Ya existe una categoría con ese nombre.');
  }
}

/** GET /api/categorias/:id — 404 si no existe. */
export async function obtenerCategoria(id: number): Promise<CategoriaApi> {
  const categoria = await prisma.categoria.findUnique({ where: { id }, select: SELECT_CATEGORIA });
  if (!categoria) {
    throw new ErrorNoEncontrado('CATEGORIA_NO_ENCONTRADA', 'La categoría no existe.');
  }
  return categoria;
}

/** Para dar de alta o reclasificar recursos: la categoría debe existir (404) y estar activa (409). */
export async function asegurarCategoriaActiva(id: number): Promise<CategoriaApi> {
  const categoria = await obtenerCategoria(id);
  if (!categoria.activo) {
    throw new ErrorConflicto(
      'CATEGORIA_INACTIVA',
      'La categoría está desactivada y no admite recursos nuevos.',
    );
  }
  return categoria;
}

/** GET /api/categorias — lista paginada, ordenada por nombre. */
export async function listarCategorias(
  filtros: ListarCategoriasDto,
): Promise<{ categorias: CategoriaApi[]; total: number }> {
  const { pagina, porPagina, activo, busqueda } = filtros;
  const where: Prisma.CategoriaWhereInput = {};
  if (activo !== undefined) where.activo = activo;
  if (busqueda) where.nombre = { contains: busqueda, mode: 'insensitive' };

  const [categorias, total] = await Promise.all([
    prisma.categoria.findMany({
      where,
      select: SELECT_CATEGORIA,
      orderBy: { nombre: 'asc' },
      skip: (pagina - 1) * porPagina,
      take: porPagina,
    }),
    prisma.categoria.count({ where }),
  ]);
  return { categorias, total };
}

/** POST /api/categorias — se crea activa. `actorId` = ADMINISTRADOR (auditoría F6.03). */
export async function crearCategoria(
  datos: CrearCategoriaDto,
  actorId: number,
): Promise<CategoriaApi> {
  await asegurarNombreLibre(datos.nombre);
  return prisma.$transaction(async (tx) => {
    const categoria = await tx.categoria.create({
      data: { nombre: datos.nombre, descripcion: datos.descripcion },
      select: SELECT_CATEGORIA,
    });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'CATEGORIA_CREADA',
      entidad: 'CATEGORIA',
      entidadId: categoria.id,
      detalles: { nombre: categoria.nombre },
    });
    return categoria;
  });
}

/** PUT /api/categorias/:id */
export async function actualizarCategoria(
  id: number,
  datos: ActualizarCategoriaDto,
  actorId: number,
): Promise<CategoriaApi> {
  const anterior = await obtenerCategoria(id);
  if (datos.nombre !== undefined) await asegurarNombreLibre(datos.nombre, id);

  return prisma.$transaction(async (tx) => {
    const categoria = await tx.categoria.update({
      where: { id },
      data: { nombre: datos.nombre, descripcion: datos.descripcion, activo: datos.activo },
      select: SELECT_CATEGORIA,
    });
    const seDesactiva = anterior.activo && !categoria.activo;
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: seDesactiva ? 'CATEGORIA_DESACTIVADA' : 'CATEGORIA_ACTUALIZADA',
      entidad: 'CATEGORIA',
      entidadId: id,
      detalles: { campos: camposEnviados(datos), activo: categoria.activo },
    });
    return categoria;
  });
}

/** DELETE /api/categorias/:id — baja lógica (`activo = false`). Idempotente. */
export async function desactivarCategoria(id: number, actorId: number): Promise<CategoriaApi> {
  const anterior = await obtenerCategoria(id);
  return prisma.$transaction(async (tx) => {
    const categoria = await tx.categoria.update({
      where: { id },
      data: { activo: false },
      select: SELECT_CATEGORIA,
    });
    await registrarAuditoria(tx, {
      usuarioId: actorId,
      accion: 'CATEGORIA_DESACTIVADA',
      entidad: 'CATEGORIA',
      entidadId: id,
      detalles: { yaEstabaInactiva: !anterior.activo },
    });
    return categoria;
  });
}
