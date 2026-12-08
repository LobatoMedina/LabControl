import { Router } from 'express';
import { authRouter } from './auth.routes';
import { categoriaRouter } from './categoria.routes';
import { laboratorioRouter } from './laboratorio.routes';
import { recursoRouter } from './recurso.routes';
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
