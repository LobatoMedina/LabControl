/**
 * UniHelp — Prueba de conexión a PostgreSQL desde un script de Node.js (Tarea B2.02).
 *
 *   npm run prisma:probar
 *   docker compose exec backend npm run prisma:probar
 *
 * Ejecuta `SELECT 1` con el cliente singleton y muestra cuántos registros hay en las tablas de
 * catálogo que crea la migración inicial. Termina con código 1 si no hay conexión.
 */
import { prisma, verificarConexion } from './prisma';

async function main(): Promise<void> {
  await verificarConexion();
  const [roles, configuraciones] = await Promise.all([
    prisma.rol.count(),
    prisma.configuracionSistema.count(),
  ]);
  console.log('[prisma] SELECT 1 correcto. Conexión con PostgreSQL verificada.');
  console.log(`[prisma] Roles: ${roles} (se esperan 6) · Configuración: ${configuraciones} (se espera 1)`);
}

main()
  .catch((error: unknown) => {
    console.error('[prisma] Error de conexión (revisa DATABASE_URL):', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
