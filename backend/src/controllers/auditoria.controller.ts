/**
 * UniHelp — Controlador de la bitácora de auditoría (Tarea F6.03).
 * Sin lógica de negocio: valida la entrada con el DTO y da formato `{ data, meta }`.
 */
import type { Request, Response } from 'express';
import { listarAuditoriaDto } from '../dto/auditoria.dto';
import { obtenerUsuarioAutenticado } from '../middleware/auth.middleware';
import * as auditoriaService from '../services/auditoria.service';

/** GET /api/auditoria?pagina&porPagina&usuarioId&accion&entidad&entidadId&desde&hasta */
export async function listarAuditoria(req: Request, res: Response): Promise<void> {
  const filtros = listarAuditoriaDto.parse(req.query);
  const { registros, total } = await auditoriaService.listarAuditoria(filtros);
  res.json({
    data: registros,
    meta: { pagina: filtros.pagina, porPagina: filtros.porPagina, total },
  });
}

/** POST / PUT / PATCH / DELETE sobre /api/auditoria → 403 `AUDITORIA_INMUTABLE` (y se registra). */
export async function rechazarModificacion(req: Request, _res: Response): Promise<void> {
  const usuario = obtenerUsuarioAutenticado(req);
  const registroId = typeof req.params.id === 'string' ? req.params.id : undefined;
  await auditoriaService.rechazarModificacion(usuario, req.method, registroId);
}
