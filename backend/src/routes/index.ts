import { Router } from 'express';
import { auditoriaRouter } from './auditoria.routes';
import { authRouter } from './auth.routes';
import { categoriaRouter } from './categoria.routes';
import { devolucionRouter } from './devolucion.routes';
import { laboratorioRouter } from './laboratorio.routes';
import { prestamoRouter } from './prestamo.routes';
import { recursoRouter } from './recurso.routes';
import { reporteRouter } from './reporte.routes';
import { saludRouter } from './salud.routes';
import { usuarioRouter } from './user.routes';

// Router raíz de la API. app.ts lo monta en /api.
// Cada parte añade aquí sus routers: apiRouter.use('/prestamos', prestamoRouter), etc.
export const apiRouter = Router();

apiRouter.use('/salud', saludRouter);
apiRouter.use('/auth', authRouter); // C3.01
apiRouter.use('/usuarios', usuarioRouter); // C3.03
apiRouter.use('/categorias', categoriaRouter); // D4.01
apiRouter.use('/laboratorios', laboratorioRouter); // D4.01 (incluye encargados)
apiRouter.use('/recursos', recursoRouter); // D4.02
// E5.03: /prestamos/:id/devolucion y /prestamos/:id/mora (cada ruta se autentica por sí misma).
apiRouter.use('/prestamos', devolucionRouter);
apiRouter.use('/prestamos', prestamoRouter); // E5.01 y E5.02
apiRouter.use('/reportes', reporteRouter); // F6.01
apiRouter.use('/auditoria', auditoriaRouter); // F6.03 (solo lectura)
