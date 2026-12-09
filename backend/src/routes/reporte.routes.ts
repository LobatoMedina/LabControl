import { Router } from 'express';
import { ROLES } from '../constants/roles.constants';
import * as reporteController from '../controllers/reporte.controller';
import { autenticar } from '../middleware/auth.middleware';
import { checkRole } from '../middleware/role.middleware';

// /api/reportes — reportes de inventario, préstamos y vencidos en JSON o CSV (Tarea F6.01).
// - ADMINISTRADOR y AUDITOR: todos los laboratorios (matriz §2.4 REPORTE_LEER_GLOBAL, §2.5
//   REPORTE_AUDITORIA y §3 "Inventario y Reportes: R (global)").
// - ENCARGADO_LAB: solo sus laboratorios (§2.3 REPORTE_LEER); el servicio aplica el alcance.
// - Estudiante, Docente y Soporte Técnico → 403 (el plan reserva los reportes a Administradores y
//   Encargados; la matriz da al Auditor lectura global).
export const reporteRouter = Router();

reporteRouter.use(autenticar, checkRole(ROLES.ENCARGADO_LAB, ROLES.AUDITOR));

reporteRouter.get('/inventario', reporteController.reporteInventario);
reporteRouter.get('/prestamos', reporteController.reportePrestamos);
reporteRouter.get('/vencidos', reporteController.reporteVencidos);
