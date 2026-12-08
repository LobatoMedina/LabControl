import { Router } from 'express';

// GET /api/salud — comprobación de que la API está en marcha (healthcheck de Docker y tests).
// No consulta la base de datos: solo indica que el proceso de Express responde.
export const saludRouter = Router();

saludRouter.get('/', (_req, res) => {
  res.json({ data: { estado: 'ok' } });
});
