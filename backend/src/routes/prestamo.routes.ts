import { Router } from 'express';
import { ROLES, ROLES_SOLICITANTES } from '../constants/roles.constants';
import * as prestamoController from '../controllers/prestamo.controller';
import { autenticar } from '../middleware/auth.middleware';
import { checkRole, checkRoleEstricto } from '../middleware/role.middleware';

// /api/prestamos — todas las rutas requieren sesión (Tareas E5.01 y E5.02).
// - Solicitar: solo ESTUDIANTE o DOCENTE (checkRoleEstricto: el ADMINISTRADOR NO pasa).
// - Consultar: Estudiante y Docente (los suyos), Encargado (su laboratorio y los suyos), AUDITOR y
//   ADMINISTRADOR (todos). El servicio aplica el alcance. SOPORTE_TECNICO no accede (matriz §3).
// - Aprobar y rechazar: ENCARGADO_LAB (su laboratorio, comprobado en la BD) y ADMINISTRADOR.
// La devolución y la mora están en devolucion.routes.ts (mismo prefijo).
export const prestamoRouter = Router();

prestamoRouter.use(autenticar);

const consultaPrestamos = checkRole(
  ROLES.ESTUDIANTE,
  ROLES.DOCENTE,
  ROLES.ENCARGADO_LAB,
  ROLES.AUDITOR,
);
const revisaPrestamos = checkRole(ROLES.ENCARGADO_LAB);

prestamoRouter.post('/', checkRoleEstricto(...ROLES_SOLICITANTES), prestamoController.crearPrestamo);
prestamoRouter.get('/', consultaPrestamos, prestamoController.listarPrestamos);
prestamoRouter.get('/:id', consultaPrestamos, prestamoController.obtenerPrestamo);
prestamoRouter.put('/:id/aprobar', revisaPrestamos, prestamoController.aprobarPrestamo);
prestamoRouter.put('/:id/rechazar', revisaPrestamos, prestamoController.rechazarPrestamo);
