import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { manejarErrores, rutaNoEncontrada } from './middleware/error.middleware';
import { apiRouter } from './routes';

/**
 * Crea la aplicación Express de UniHelp SIN llamar a listen().
 * La usan server.ts (arranque) y los tests con Supertest.
 */
export function crearApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(
    cors({
      origin: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map((o) => o.trim()),
    }),
  );
  app.use(express.json());

  app.use('/api', apiRouter);

  // Siempre al final: 404 para rutas inexistentes y traducción de errores a
  // { error: { codigo, mensaje, detalles? } } (Parte 3).
  app.use(rutaNoEncontrada);
  app.use(manejarErrores);

  return app;
}

export const app = crearApp();
