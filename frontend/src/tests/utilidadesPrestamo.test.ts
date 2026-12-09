import { describe, expect, it } from 'vitest';
import {
  aIsoConZona,
  aValorDatetimeLocal,
  formatearFechaHora,
  formatearImporte,
} from '../utils/fechas';
import {
  puedeSolicitar,
  rolesSolicitantesDe,
  tieneRolEstricto,
  tieneAlgunRol,
} from '../utils/roles';
import { crearPerfil } from './fabricas';

describe('utilidades de fechas', () => {
  it('aIsoConZona convierte la hora local a ISO 8601 con zona (lo que exige el backend)', () => {
    const iso = aIsoConZona('2031-03-10T10:00');

    expect(iso).toBe(new Date(2031, 2, 10, 10, 0).toISOString());
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });

  it('aIsoConZona devuelve null con valores vacíos o inválidos', () => {
    expect(aIsoConZona('')).toBeNull();
    expect(aIsoConZona('no es una fecha')).toBeNull();
  });

  it('aValorDatetimeLocal y aIsoConZona son inversas', () => {
    const fecha = new Date(2031, 0, 5, 7, 8);

    expect(aValorDatetimeLocal(fecha)).toBe('2031-01-05T07:08');
    expect(aIsoConZona(aValorDatetimeLocal(fecha))).toBe(fecha.toISOString());
  });

  it('formatearFechaHora devuelve el texto original si la fecha no es válida', () => {
    expect(formatearFechaHora('mañana')).toBe('mañana');
    expect(formatearFechaHora('2026-12-04T10:00:00.000Z')).toContain('2026');
  });

  it('formatearImporte acepta el texto Decimal de la API y usa dos decimales', () => {
    expect(formatearImporte('15.00')).toBe('15,00');
    expect(formatearImporte(7.5)).toBe('7,50');
    expect(formatearImporte('abc')).toBe('abc');
  });
});

describe('roles solicitantes', () => {
  it('Estudiante y Docente pueden solicitar; el Administrador y el Encargado no', () => {
    expect(puedeSolicitar(crearPerfil({ roles: ['ESTUDIANTE'] }))).toBe(true);
    expect(puedeSolicitar(crearPerfil({ roles: ['DOCENTE'] }))).toBe(true);
    expect(puedeSolicitar(crearPerfil({ roles: ['ADMINISTRADOR'] }))).toBe(false);
    expect(puedeSolicitar(crearPerfil({ roles: ['ENCARGADO_LAB'] }))).toBe(false);
    expect(puedeSolicitar(null)).toBe(false);
  });

  it('rolesSolicitantesDe devuelve los dos roles con doble rol y los ordena', () => {
    const perfil = crearPerfil({ roles: ['DOCENTE', 'ENCARGADO_LAB', 'ESTUDIANTE'] });

    expect(rolesSolicitantesDe(perfil)).toEqual(['ESTUDIANTE', 'DOCENTE']);
    expect(rolesSolicitantesDe(null)).toEqual([]);
  });

  it('tieneRolEstricto no deja pasar al Administrador, a diferencia de tieneAlgunRol', () => {
    const admin = crearPerfil({ roles: ['ADMINISTRADOR'] });

    expect(tieneAlgunRol(admin, ['ESTUDIANTE'])).toBe(true);
    expect(tieneRolEstricto(admin, ['ESTUDIANTE'])).toBe(false);
    expect(tieneRolEstricto(crearPerfil({ roles: ['ESTUDIANTE'] }), ['ESTUDIANTE'])).toBe(true);
    expect(tieneRolEstricto(null, ['ESTUDIANTE'])).toBe(false);
  });
});
