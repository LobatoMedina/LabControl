import { Router } from 'express';
import { ROLES } from '../constants/roles.constants';
import * as devolucionController from '../controllers/devolucion.controller';
import { autenticar } from '../middleware/auth.middleware';
import { checkRole } from '../middleware/role.middleware';

// /api/prestamos/:id/devolucion y /api/prestamos/:id/mora (Tarea E5.03).
// Se monta en routes/index.ts con el prefijo /prestamos, ANTES de prestamoRouter. Por eso cada
// ruta lleva su propio `autenticar` (no `router.use`), para no autenticar dos veces el resto de
// /api/prestamos.
// - Registrar devolución: ENCARGADO_LAB (su laboratorio, comprobado en la BD) y ADMINISTRADOR.
// - Resolver una mora (PAGADA o CONDONADA): solo ADMINISTRADOR.
export const devolucionRouter = Router();

devolucionRouter.post(
  '/:id/devolucion',
  autenticar,
  checkRole(ROLES.ENCARGADO_LAB),
  devolucionController.registrarDevolucion,
);
devolucionRouter.patch(
  '/:id/mora',
  autenticar,
  checkRole(ROLES.ADMINISTRADOR),
  devolucionController.resolverMora,
);
