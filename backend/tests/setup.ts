/**
 * Configuración común de los tests (setupFiles de vitest.config.ts y vitest.integracion.config.ts).
 * Se ejecuta antes de cada archivo de test: fija variables de entorno de PRUEBA para que
 * src/config/env.ts valide sin necesitar un .env real.
 */
process.env.JWT_SECRET = 'secreto-solo-para-tests-unihelp-0123456789';
process.env.JWT_EXPIRES_IN = '1h';
