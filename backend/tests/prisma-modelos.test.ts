/**
 * B2.02 — "Verificar que el cliente Prisma exporta los modelos correctos".
 * Usa el cliente REAL generado (`npx prisma generate`), pero no abre conexión con PostgreSQL.
 */
import { EstadoPrestamo, Prisma, RolCodigo } from '@prisma/client';
import { describe, expect, it } from 'vitest';

const MODELOS_ESPERADOS = [
  'Auditoria',
  'Categoria',
  'ConfiguracionSistema',
  'DetallePrestamo',
  'Incidencia',
  'Laboratorio',
  'LaboratorioEncargado',
  'Mora',
  'Prestamo',
  'Recurso',
  'Rol',
  'Usuario',
  'UsuarioRol',
];

describe('cliente Prisma generado', () => {
  it('exporta los 13 modelos del esquema B2.01', () => {
    expect(Object.values(Prisma.ModelName).sort()).toEqual(MODELOS_ESPERADOS);
  });

  it('expone los enums de dominio con sus valores', () => {
    expect(Object.values(RolCodigo)).toEqual([
      'ESTUDIANTE',
      'DOCENTE',
      'ENCARGADO_LAB',
      'ADMINISTRADOR',
      'AUDITOR',
      'SOPORTE_TECNICO',
    ]);
    expect(Object.values(EstadoPrestamo)).toEqual([
      'PENDIENTE',
      'ACTIVO',
      'VENCIDO',
      'COMPLETADO',
      'RECHAZADO',
      'CANCELADO',
    ]);
  });
});
