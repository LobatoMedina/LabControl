import { describe, expect, it } from 'vitest';
import {
  VALORES_RECURSO_VACIOS,
  cambiosDeEdicion,
  datosDeAlta,
  validarRecurso,
  valoresDeRecurso,
  type ValoresRecurso,
} from '../utils/recursoForm';
import { FILTROS_REPORTE_VACIOS, filtrosDeReporte, validarRangoFechas } from '../utils/reportes';
import { crearRecurso } from './fabricas';

const VALIDOS: ValoresRecurso = {
  ...VALORES_RECURSO_VACIOS,
  codigoInterno: 'comp-mon-001',
  nombre: 'Monitor',
  laboratorioId: '1',
  categoriaId: '2',
};

describe('validarRecurso', () => {
  it('no marca errores con los campos obligatorios', () => {
    expect(validarRecurso(VALIDOS)).toEqual({});
  });

  it('exige código, nombre, laboratorio y categoría', () => {
    expect(Object.keys(validarRecurso(VALORES_RECURSO_VACIOS)).sort()).toEqual([
      'categoriaId',
      'codigoInterno',
      'laboratorioId',
      'nombre',
    ]);
  });

  it('limita la longitud del código y del nombre como el backend', () => {
    const errores = validarRecurso({ ...VALIDOS, codigoInterno: 'A'.repeat(31), nombre: 'N'.repeat(151) });

    expect(errores.codigoInterno).toMatch(/30/);
    expect(errores.nombre).toMatch(/150/);
  });

  it('rechaza una URL de imagen inválida y una fecha de adquisición futura', () => {
    const errores = validarRecurso({ ...VALIDOS, imagenUrl: 'no es una url', fechaAdquisicion: '2999-01-01' });

    expect(errores.imagenUrl).toBeDefined();
    expect(errores.fechaAdquisicion).toMatch(/futura/);
  });
});

describe('datosDeAlta', () => {
  it('pone el código en mayúsculas, convierte los ids y omite los opcionales vacíos', () => {
    expect(datosDeAlta({ ...VALIDOS, nombre: '  Monitor  ' })).toEqual({
      codigoInterno: 'COMP-MON-001',
      nombre: 'Monitor',
      estado: 'DISPONIBLE',
      laboratorioId: 1,
      categoriaId: 2,
    });
  });

  it('incluye los opcionales que se rellenaron', () => {
    const datos = datosDeAlta({ ...VALIDOS, marca: 'Dell', fechaAdquisicion: '2026-01-15', estado: 'EN_REPARACION' });

    expect(datos).toMatchObject({ marca: 'Dell', fechaAdquisicion: '2026-01-15', estado: 'EN_REPARACION' });
    expect(datos).not.toHaveProperty('modelo');
  });
});

describe('cambiosDeEdicion', () => {
  const original = crearRecurso({ marca: 'Dell', fechaAdquisicion: '2026-01-15T00:00:00.000Z' });

  it('devuelve un objeto vacío si no cambió nada', () => {
    expect(cambiosDeEdicion(original, valoresDeRecurso(original))).toEqual({});
  });

  it('envía solo los campos modificados', () => {
    const valores = { ...valoresDeRecurso(original), nombre: 'Laptop HP', categoriaId: '3' };

    expect(cambiosDeEdicion(original, valores)).toEqual({ nombre: 'Laptop HP', categoriaId: 3 });
  });

  it('envía null cuando se vacía un campo opcional', () => {
    const valores = { ...valoresDeRecurso(original), marca: '', fechaAdquisicion: '' };

    expect(cambiosDeEdicion(original, valores)).toEqual({ marca: null, fechaAdquisicion: null });
  });

  it('detecta el cambio de laboratorio', () => {
    expect(cambiosDeEdicion(original, { ...valoresDeRecurso(original), laboratorioId: '2' })).toEqual({
      laboratorioId: 2,
    });
  });
});

describe('validarRangoFechas', () => {
  it('acepta rangos coherentes, abiertos o de un solo día', () => {
    expect(validarRangoFechas('2026-12-01', '2026-12-09')).toBeNull();
    expect(validarRangoFechas('2026-12-01', '2026-12-01')).toBeNull();
    expect(validarRangoFechas('', '2026-12-09')).toBeNull();
    expect(validarRangoFechas('2026-12-01', '')).toBeNull();
  });

  it('rechaza una fecha inicial posterior a la final', () => {
    expect(validarRangoFechas('2026-12-10', '2026-12-01')).toMatch(/no puede ser posterior/);
  });
});

describe('filtrosDeReporte', () => {
  const valor = {
    ...FILTROS_REPORTE_VACIOS,
    laboratorioId: '2',
    estado: 'ACTIVO',
    desde: '2026-12-01',
    hasta: '2026-12-09',
    incluirBajas: true,
  };

  it('inventario usa laboratorio, estado y bajas; ignora las fechas', () => {
    expect(filtrosDeReporte('inventario', valor)).toEqual({
      laboratorioId: 2,
      estado: 'ACTIVO',
      incluirBajas: true,
    });
  });

  it('préstamos usa laboratorio, estado y fechas', () => {
    expect(filtrosDeReporte('prestamos', valor)).toEqual({
      laboratorioId: 2,
      estado: 'ACTIVO',
      desde: '2026-12-01',
      hasta: '2026-12-09',
    });
  });

  it('vencidos usa laboratorio y fechas; no envía estado', () => {
    expect(filtrosDeReporte('vencidos', valor)).toEqual({
      laboratorioId: 2,
      desde: '2026-12-01',
      hasta: '2026-12-09',
    });
  });

  it('los filtros vacíos no se envían', () => {
    expect(filtrosDeReporte('prestamos', FILTROS_REPORTE_VACIOS)).toEqual({
      laboratorioId: undefined,
      estado: undefined,
      desde: undefined,
      hasta: undefined,
    });
  });
});
