import { Router } from 'express';
import { ROLES } from '../constants/roles.constants';
import * as recursoController from '../controllers/recurso.controller';
import { autenticar } from '../middleware/auth.middleware';
import { checkRole } from '../middleware/role.middleware';

// /api/recursos — todas las rutas requieren sesión (Tarea D4.02).
// Consultar (catálogo): cualquier rol autenticado.
// Gestionar: ENCARGADO_LAB (solo en sus laboratorios; lo comprueba el servicio, Conflicto 2) y
// ADMINISTRADOR (pasa cualquier checkRole). AUDITOR y SOPORTE_TECNICO solo leen.
export const recursoRouter = Router();

recursoRouter.use(autenticar);

const gestionaInventario = checkRole(ROLES.ENCARGADO_LAB);

recursoRouter.get('/', recursoController.listarRecursos);
recursoRouter.get('/:id', recursoController.obtenerRecurso);
recursoRouter.post('/', gestionaInventario, recursoController.crearRecurso);
recursoRouter.put('/:id', gestionaInventario, recursoController.actualizarRecurso);
recursoRouter.patch('/:id/baja', gestionaInventario, recursoController.darDeBajaRecurso);
