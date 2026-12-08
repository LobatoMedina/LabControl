import { Router } from 'express';
import { ROLES } from '../constants/roles.constants';
import * as laboratorioController from '../controllers/laboratorio.controller';
import { autenticar } from '../middleware/auth.middleware';
import { checkRole } from '../middleware/role.middleware';

// /api/laboratorios — todas las rutas requieren sesión (Tarea D4.01).
// Leer laboratorios: cualquier rol autenticado (el catálogo filtra por laboratorio).
// Crear, editar, desactivar y asignar encargados: solo ADMINISTRADOR (matriz_actores.md §2.4).
export const laboratorioRouter = Router();

laboratorioRouter.use(autenticar);

const soloAdministrador = checkRole(ROLES.ADMINISTRADOR);

laboratorioRouter.get('/', laboratorioController.listarLaboratorios);
laboratorioRouter.get('/:id', laboratorioController.obtenerLaboratorio);
laboratorioRouter.post('/', soloAdministrador, laboratorioController.crearLaboratorio);
laboratorioRouter.put('/:id', soloAdministrador, laboratorioController.actualizarLaboratorio);
laboratorioRouter.delete('/:id', soloAdministrador, laboratorioController.desactivarLaboratorio);

// Encargados (Conflictos 2 y 8). Ver: ADMINISTRADOR, AUDITOR y el Encargado de ese laboratorio
// (el alcance lo comprueba el servicio). Gestionar: solo ADMINISTRADOR.
laboratorioRouter.get(
  '/:laboratorioId/encargados',
  checkRole(ROLES.ENCARGADO_LAB, ROLES.AUDITOR),
  laboratorioController.listarEncargados,
);
laboratorioRouter.post(
  '/:laboratorioId/encargados',
  soloAdministrador,
  laboratorioController.asignarEncargado,
);
laboratorioRouter.put(
  '/:laboratorioId/encargados/:usuarioId',
  soloAdministrador,
  laboratorioController.sustituirEncargado,
);
laboratorioRouter.delete(
  '/:laboratorioId/encargados/:usuarioId',
  soloAdministrador,
  laboratorioController.desasignarEncargado,
);
