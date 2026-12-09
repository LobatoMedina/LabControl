import { Router } from 'express';
import { ROLES } from '../constants/roles.constants';
import * as auditoriaController from '../controllers/auditoria.controller';
import { autenticar } from '../middleware/auth.middleware';
import { checkRole } from '../middleware/role.middleware';

// /api/auditoria — bitácora de auditoría de SOLO LECTURA (Tarea F6.03).
// - Leer: AUDITOR y ADMINISTRADOR (matriz_actores.md §2.4 "Ver bitácoras" y §2.5 "Lectura de
//   logs (no escritura ni eliminación)"; §3 "Auditoría y Bitácoras"). El resto de roles → 403.
// - Escribir: NADIE (Conflicto 7). Las rutas de escritura existen solo para responder 403
//   `AUDITORIA_INMUTABLE` y dejar constancia del intento; los registros los crean los servicios.
export const auditoriaRouter = Router();

auditoriaRouter.use(autenticar, checkRole(ROLES.AUDITOR));

auditoriaRouter.get('/', auditoriaController.listarAuditoria);

auditoriaRouter.post('/', auditoriaController.rechazarModificacion);
auditoriaRouter.delete('/', auditoriaController.rechazarModificacion);
auditoriaRouter.put('/:id', auditoriaController.rechazarModificacion);
auditoriaRouter.patch('/:id', auditoriaController.rechazarModificacion);
auditoriaRouter.delete('/:id', auditoriaController.rechazarModificacion);
