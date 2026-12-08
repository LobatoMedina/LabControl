import { Router } from 'express';
import * as authController from '../controllers/auth.controller';

// /api/auth — rutas públicas (Tarea C3.01).
export const authRouter = Router();

authRouter.post('/register', authController.registrar);
authRouter.post('/login', authController.iniciarSesion);
