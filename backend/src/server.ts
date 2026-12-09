import { verificarConexion } from '../prisma/prisma';
import { app } from './app';
import { obtenerEnv } from './config/env';
import { iniciarNotificaciones } from './jobs/notificaciones.job';
import { iniciarRevisionVencimientos } from './jobs/vencimientos.job';

/**
 * Arranca la API solo si las variables de entorno son válidas (C3.01: JWT_SECRET obligatorio) y
 * PostgreSQL responde (B2.02). Si algo falla, el proceso termina con código 1: en Docker el
 * contenedor se reinicia en lugar de quedar "Up" sin poder firmar tokens o sin base de datos.
 */
async function arrancar(): Promise<void> {
  let puerto: number;
  try {
    puerto = obtenerEnv().PUERTO;
  } catch (error: unknown) {
    console.error('[UniHelp] Configuración inválida (revisa .env):', error);
    process.exit(1);
  }

  try {
    await verificarConexion();
    console.log('[UniHelp] Conexión con PostgreSQL verificada.');
  } catch (error: unknown) {
    console.error('[UniHelp] No se pudo conectar con PostgreSQL (revisa DATABASE_URL):', error);
    process.exit(1);
  }

  app.listen(puerto, () => {
    console.log(`[UniHelp] API escuchando en http://localhost:${puerto}/api`);
  });

  // E5.03 (Conflicto 5): marca como VENCIDOS los préstamos fuera de plazo cada 15 minutos.
  iniciarRevisionVencimientos();
  // F6.02: recordatorios de devolución (24–48 h antes) y alertas de vencimiento por correo.
  // Un fallo del SMTP solo se registra en la consola: no detiene la API.
  iniciarNotificaciones();
}

void arrancar();
