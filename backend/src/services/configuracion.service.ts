/**
 * UniHelp — Lectura de los parámetros de préstamo de `configuracion_sistema` (Parte 5).
 *
 * La tabla tiene una única fila (id = 1, la inserta la migración inicial). Aquí solo se LEE: la
 * edición de parámetros por el ADMINISTRADOR (matriz §2.4, `SISTEMA_CONFIGURAR`) no está en el plan.
 * Si la fila no existe (BD sin migrar del todo), se usan los mismos valores por defecto que el
 * esquema, para no bloquear los préstamos.
 */
import { prisma } from '../../prisma/prisma';

/** Parámetros que usan la solicitud (E5.01) y la devolución con mora (E5.03). */
export interface ConfiguracionPrestamos {
  diasMaxPrestamoEstudiante: number;
  diasMaxPrestamoDocente: number;
  maxRecursosPorPrestamo: number;
  diasGracia: number;
  /** Importe por día de retraso (columna DECIMAL(10,2) convertida a número). */
  montoMoraPorDia: number;
}

/** Mismos valores por defecto que `ConfiguracionSistema` en schema.prisma. */
export const CONFIGURACION_POR_DEFECTO: Readonly<ConfiguracionPrestamos> = {
  diasMaxPrestamoEstudiante: 3,
  diasMaxPrestamoDocente: 7,
  maxRecursosPorPrestamo: 5,
  diasGracia: 0,
  montoMoraPorDia: 1,
};

export async function obtenerConfiguracion(): Promise<ConfiguracionPrestamos> {
  const fila = await prisma.configuracionSistema.findUnique({
    where: { id: 1 },
    select: {
      diasMaxPrestamoEstudiante: true,
      diasMaxPrestamoDocente: true,
      maxRecursosPorPrestamo: true,
      diasGracia: true,
      montoMoraPorDia: true,
    },
  });
  if (!fila) return { ...CONFIGURACION_POR_DEFECTO };
  return {
    diasMaxPrestamoEstudiante: fila.diasMaxPrestamoEstudiante,
    diasMaxPrestamoDocente: fila.diasMaxPrestamoDocente,
    maxRecursosPorPrestamo: fila.maxRecursosPorPrestamo,
    diasGracia: fila.diasGracia,
    // Prisma.Decimal → número (los importes tienen 2 decimales; se redondean a céntimos al usarlos).
    montoMoraPorDia: Number(fila.montoMoraPorDia),
  };
}
