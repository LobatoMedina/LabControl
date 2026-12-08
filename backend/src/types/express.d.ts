import type { UsuarioAutenticado } from './auth.types';

// Amplía la Request de Express con el usuario que deja el middleware `autenticar`
// (src/middleware/auth.middleware.ts). Solo existe en las rutas protegidas.
declare global {
  namespace Express {
    interface Request {
      usuario?: UsuarioAutenticado;
    }
  }
}

export {};
