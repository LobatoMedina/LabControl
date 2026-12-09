/**
 * UniHelp — Variables de entorno de la API, validadas con zod (Tarea C3.01).
 *
 * La lectura es PEREZOSA: `obtenerEnv()` valida `process.env` la primera vez que se llama y guarda
 * el resultado. Así, importar `src/app.ts` (por ejemplo, en tests/salud.test.ts) no exige tener
 * definidas las variables; solo las necesita quien firma o verifica un JWT. `server.ts` llama a
 * `obtenerEnv()` al arrancar para fallar pronto si falta algo.
 *
 * En los tests, `tests/setup.ts` (setupFiles de Vitest) fija un JWT_SECRET de prueba.
 */
import { z } from 'zod';

/** Formatos de duración que acepta jsonwebtoken: segundos ("3600") o "30m", "8h", "1d"... */
const FORMATO_DURACION = /^\d+(ms|s|m|h|d|w|y)?$/;

const esquemaEnv = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PUERTO: z.coerce.number().int().positive().default(3000),
  JWT_SECRET: z
    .string({ required_error: 'JWT_SECRET es obligatoria.' })
    .min(16, 'JWT_SECRET debe tener al menos 16 caracteres (se recomiendan 32 o más).'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(FORMATO_DURACION, 'JWT_EXPIRES_IN debe ser una duración como "8h", "30m" o "3600".')
    .default('8h'),
});

export type Env = z.infer<typeof esquemaEnv>;

/**
 * Valida un conjunto de variables (por defecto `process.env`) y devuelve la configuración tipada.
 * Las variables vacías (`JWT_EXPIRES_IN=`) se tratan como no definidas para aplicar el valor por
 * defecto. Lanza un Error con la lista de problemas si algo no es válido.
 */
export function cargarEnv(fuente: NodeJS.ProcessEnv = process.env): Env {
  const definidas = Object.fromEntries(Object.entries(fuente).filter(([, valor]) => valor !== ''));
  const resultado = esquemaEnv.safeParse(definidas);
  if (!resultado.success) {
    const problemas = resultado.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Variables de entorno inválidas: ${problemas}`);
  }
  return resultado.data;
}

let envEnCache: Env | undefined;

/** Configuración validada de `process.env` (se calcula una sola vez). */
export function obtenerEnv(): Env {
  envEnCache ??= cargarEnv();
  return envEnCache;
}

/** Olvida la configuración en caché (solo para tests que cambian variables con vi.stubEnv). */
export function reiniciarEnv(): void {
  envEnCache = undefined;
  smtpEnCache = undefined;
}

// ---------------------------------------------------------------------------------------------
// (Parte 6, F6.02) Correo SMTP. Esquema APARTE para que las notificaciones no dependan de
// JWT_SECRET y para no cambiar `Env` (tests/env.test.ts). Todas las variables son opcionales y
// tienen los mismos valores por defecto que .env.example (Mailpit en localhost:1025).
// ---------------------------------------------------------------------------------------------

const esquemaSmtp = z.object({
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('UniHelp <no-responder@unihelp.local>'),
  /** Zona horaria IANA con la que los correos muestran las fechas (además, en UTC). */
  ZONA_HORARIA: z
    .string()
    .default('America/Guayaquil')
    .refine(esZonaHorariaValida, 'ZONA_HORARIA debe ser una zona IANA, p. ej. America/Guayaquil.'),
});

function esZonaHorariaValida(zona: string): boolean {
  try {
    new Intl.DateTimeFormat('es', { timeZone: zona });
    return true;
  } catch {
    return false;
  }
}

export type ConfigSmtp = z.infer<typeof esquemaSmtp>;

/** Valida las variables SMTP_* (las vacías cuentan como no definidas). Lanza si son inválidas. */
export function cargarConfigSmtp(fuente: NodeJS.ProcessEnv = process.env): ConfigSmtp {
  const definidas = Object.fromEntries(Object.entries(fuente).filter(([, valor]) => valor !== ''));
  const resultado = esquemaSmtp.safeParse(definidas);
  if (!resultado.success) {
    const problemas = resultado.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Variables SMTP inválidas: ${problemas}`);
  }
  return resultado.data;
}

let smtpEnCache: ConfigSmtp | undefined;

/** Configuración SMTP validada de `process.env` (se calcula una sola vez). */
export function obtenerConfigSmtp(): ConfigSmtp {
  smtpEnCache ??= cargarConfigSmtp();
  return smtpEnCache;
}
