import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listarLaboratoriosActivos } from '../api/catalogos.api';
import {
  descargarReporteCsv,
  obtenerReporteInventario,
  obtenerReportePrestamos,
  obtenerReporteVencidos,
} from '../api/reportes.api';
import { AuthContext } from '../contexts/AuthContext';
import { ReportesPage } from '../pages/ReportesPage';
import type {
  PerfilUsuario,
  PrestamoVencido,
  ReporteInventario,
  ReportePrestamos,
  ReporteVencidos,
} from '../types/api';
import { guardarArchivo } from '../utils/descarga';
import { armarPrestamo, crearLaboratorio, crearPerfil, crearRecurso, errorApi, proveedorSesion } from './fabricas';

vi.mock('../api/reportes.api', () => ({
  obtenerReporteInventario: vi.fn(),
  obtenerReportePrestamos: vi.fn(),
  obtenerReporteVencidos: vi.fn(),
  descargarReporteCsv: vi.fn(),
}));
vi.mock('../api/catalogos.api', () => ({
  listarLaboratoriosActivos: vi.fn(),
  listarCategoriasActivas: vi.fn(),
}));
vi.mock('../utils/descarga', () => ({ guardarArchivo: vi.fn() }));

const META = { total: 1, truncado: false, generadoEn: '2026-12-09T10:00:00.000Z', laboratorios: [1] };

const inventario: ReporteInventario = {
  data: [crearRecurso()],
  meta: {
    ...META,
    porEstado: { DISPONIBLE: 1, PRESTADO: 0, EN_REPARACION: 0, PERDIDO: 0, DADO_DE_BAJA: 0 },
  },
};

const prestamos: ReportePrestamos = {
  data: [armarPrestamo({ id: 31, estado: 'ACTIVO' })],
  meta: {
    ...META,
    porEstado: { PENDIENTE: 0, ACTIVO: 1, VENCIDO: 0, COMPLETADO: 0, RECHAZADO: 0, CANCELADO: 0 },
  },
};

const prestamoVencido: PrestamoVencido = {
  ...armarPrestamo({ id: 44, estado: 'VENCIDO' }),
  diasRetraso: 6,
  moraEstimada: { diasRetraso: 6, diasCobrables: 5, montoPorDia: 5, montoTotal: 25 },
};

const vencidos: ReporteVencidos = {
  data: [prestamoVencido],
  meta: { ...META, montoMoraEstimadaTotal: 25 },
};

const encargadoLab1 = crearPerfil({ id: 20, roles: ['ENCARGADO_LAB'], laboratorios: [1] });
const auditor = crearPerfil({ id: 30, roles: ['AUDITOR'] });

function renderizar(usuario: PerfilUsuario = encargadoLab1) {
  return render(
    <AuthContext.Provider value={proveedorSesion(usuario)}>
      <MemoryRouter>
        <ReportesPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function opciones(selector: HTMLElement): string[] {
  return within(selector)
    .getAllByRole('option')
    .map((opcion) => opcion.textContent ?? '');
}

beforeEach(() => {
  vi.mocked(obtenerReporteInventario).mockReset().mockResolvedValue(inventario);
  vi.mocked(obtenerReportePrestamos).mockReset().mockResolvedValue(prestamos);
  vi.mocked(obtenerReporteVencidos).mockReset().mockResolvedValue(vencidos);
  vi.mocked(descargarReporteCsv).mockReset();
  vi.mocked(guardarArchivo).mockReset();
  vi.mocked(listarLaboratoriosActivos).mockResolvedValue([
    crearLaboratorio(),
    crearLaboratorio({ id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' }),
  ]);
});

describe('ReportesPage — inventario', () => {
  it('genera el reporte de inventario al abrir y muestra el resumen por estado', async () => {
    renderizar();

    expect(await screen.findByText('Laptop Dell')).toBeInTheDocument();
    expect(obtenerReporteInventario).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('list', { name: 'Filas por estado' })).toHaveTextContent('Disponible: 1');
    expect(screen.getByText(/1 fila/)).toBeInTheDocument();
  });

  it('el Encargado solo puede filtrar por sus laboratorios', async () => {
    renderizar();
    await screen.findByText('Laptop Dell');

    const filtro = screen.getByLabelText('Laboratorio');
    await waitFor(() => expect(opciones(filtro)).toEqual(['Todos mis laboratorios', 'Computación']));
  });

  it('el Auditor ve todos los laboratorios', async () => {
    renderizar(auditor);
    await screen.findByText('Laptop Dell');

    const filtro = screen.getByLabelText('Laboratorio');
    await waitFor(() =>
      expect(opciones(filtro)).toEqual(['Todos los laboratorios', 'Computación', 'Electrónica']),
    );
  });

  it('aplica los filtros al pulsar "Generar reporte"', async () => {
    renderizar(auditor);
    await screen.findByText('Laptop Dell');
    await waitFor(() => expect(opciones(screen.getByLabelText('Laboratorio'))).toHaveLength(3));

    fireEvent.change(screen.getByLabelText('Laboratorio'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'PRESTADO' } });
    fireEvent.click(screen.getByLabelText('Incluir los recursos dados de baja'));
    fireEvent.click(screen.getByRole('button', { name: 'Generar reporte' }));

    await waitFor(() => expect(obtenerReporteInventario).toHaveBeenCalledTimes(2));
    expect(obtenerReporteInventario).toHaveBeenLastCalledWith({
      laboratorioId: 2,
      estado: 'PRESTADO',
      incluirBajas: true,
    });
  });

  it('avisa cuando el reporte se truncó por exceder el máximo de filas', async () => {
    vi.mocked(obtenerReporteInventario).mockResolvedValue({
      ...inventario,
      meta: { ...inventario.meta, truncado: true },
    });
    renderizar();

    expect(await screen.findByText(/solo incluye las primeras/)).toBeInTheDocument();
  });

  it('muestra "No hay datos" si el reporte viene vacío', async () => {
    vi.mocked(obtenerReporteInventario).mockResolvedValue({
      data: [],
      meta: { ...inventario.meta, total: 0 },
    });
    renderizar();

    expect(await screen.findByText('No hay datos para los filtros elegidos.')).toBeInTheDocument();
  });
});

describe('ReportesPage — préstamos', () => {
  it('cambia de pestaña y pide el reporte de préstamos', async () => {
    renderizar();
    await screen.findByText('Laptop Dell');

    fireEvent.click(screen.getByRole('tab', { name: 'Préstamos' }));

    expect(await screen.findByText('#31')).toBeInTheDocument();
    expect(obtenerReportePrestamos).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('tab', { name: 'Préstamos' })).toHaveAttribute('aria-selected', 'true');
  });

  it('filtra por fecha y estado, y envía el rango tal cual', async () => {
    renderizar();
    await screen.findByText('Laptop Dell');
    fireEvent.click(screen.getByRole('tab', { name: 'Préstamos' }));
    await screen.findByText('#31');

    fireEvent.change(screen.getByLabelText('Solicitados desde'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('Solicitados hasta'), { target: { value: '2026-12-09' } });
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'ACTIVO' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generar reporte' }));

    await waitFor(() => expect(obtenerReportePrestamos).toHaveBeenCalledTimes(2));
    expect(obtenerReportePrestamos).toHaveBeenLastCalledWith({
      laboratorioId: undefined,
      estado: 'ACTIVO',
      desde: '2026-12-01',
      hasta: '2026-12-09',
    });
  });

  it('rechaza un rango de fechas incoherente sin consultar al servidor', async () => {
    renderizar();
    await screen.findByText('Laptop Dell');
    fireEvent.click(screen.getByRole('tab', { name: 'Préstamos' }));
    await screen.findByText('#31');

    fireEvent.change(screen.getByLabelText('Solicitados desde'), { target: { value: '2026-12-10' } });
    fireEvent.change(screen.getByLabelText('Solicitados hasta'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Generar reporte' }));

    expect(await screen.findByText('La fecha inicial no puede ser posterior a la final.')).toBeInTheDocument();
    expect(obtenerReportePrestamos).toHaveBeenCalledTimes(1);
  });
});

describe('ReportesPage — vencidos y morosos', () => {
  it('lista los préstamos vencidos con los días de retraso y la mora estimada', async () => {
    renderizar();
    await screen.findByText('Laptop Dell');

    fireEvent.click(screen.getByRole('tab', { name: 'Vencidos y morosos' }));

    expect(await screen.findByText('#44')).toBeInTheDocument();
    expect(obtenerReporteVencidos).toHaveBeenCalledTimes(1);
    const tabla = screen.getByRole('table', { name: 'Reporte de préstamos vencidos y morosos' });
    expect(within(tabla).getByText('6')).toBeInTheDocument();
    expect(screen.getByText(/Mora estimada total/)).toHaveTextContent('25');
    // El filtro de estado no aplica a los vencidos.
    expect(screen.queryByLabelText('Estado')).not.toBeInTheDocument();
  });
});

describe('ReportesPage — exportación', () => {
  it('descarga el CSV con los mismos filtros del reporte que se está viendo', async () => {
    const archivo = { contenido: new Blob(['a;b']), nombre: 'inventario-2026-12-09.csv' };
    vi.mocked(descargarReporteCsv).mockResolvedValue(archivo);
    renderizar();
    await screen.findByText('Laptop Dell');

    fireEvent.click(screen.getByRole('button', { name: 'Descargar CSV' }));

    await waitFor(() => expect(guardarArchivo).toHaveBeenCalledWith(archivo.contenido, archivo.nombre));
    expect(descargarReporteCsv).toHaveBeenCalledWith(
      'inventario',
      { laboratorioId: undefined, estado: undefined, incluirBajas: undefined },
      'puntoycoma',
    );
  });

  it('permite elegir la coma como separador', async () => {
    vi.mocked(descargarReporteCsv).mockResolvedValue({ contenido: new Blob(['a,b']), nombre: 'x.csv' });
    renderizar();
    await screen.findByText('Laptop Dell');

    fireEvent.change(screen.getByLabelText('Separador del CSV'), { target: { value: 'coma' } });
    fireEvent.click(screen.getByRole('button', { name: 'Descargar CSV' }));

    await waitFor(() => expect(descargarReporteCsv).toHaveBeenCalledTimes(1));
    expect(vi.mocked(descargarReporteCsv).mock.calls[0][2]).toBe('coma');
  });

  it('exporta el reporte de vencidos cuando esa es la pestaña activa', async () => {
    vi.mocked(descargarReporteCsv).mockResolvedValue({ contenido: new Blob(['x']), nombre: 'vencidos.csv' });
    renderizar();
    await screen.findByText('Laptop Dell');
    fireEvent.click(screen.getByRole('tab', { name: 'Vencidos y morosos' }));
    await screen.findByText('#44');

    fireEvent.click(screen.getByRole('button', { name: 'Descargar CSV' }));

    await waitFor(() => expect(descargarReporteCsv).toHaveBeenCalledTimes(1));
    expect(vi.mocked(descargarReporteCsv).mock.calls[0][0]).toBe('vencidos');
  });

  it('muestra el error si la descarga falla (por ejemplo, 403)', async () => {
    vi.mocked(descargarReporteCsv).mockRejectedValue(
      errorApi(403, 'No tienes permiso para exportar este reporte.', 'ROL_NO_AUTORIZADO'),
    );
    renderizar();
    await screen.findByText('Laptop Dell');

    fireEvent.click(screen.getByRole('button', { name: 'Descargar CSV' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para exportar este reporte.');
    expect(guardarArchivo).not.toHaveBeenCalled();
  });
});

describe('ReportesPage — errores', () => {
  it('muestra el error de generación y permite reintentar', async () => {
    vi.mocked(obtenerReporteInventario).mockRejectedValueOnce(
      errorApi(403, 'No puedes ver ese laboratorio.', 'LABORATORIO_FUERA_DE_ALCANCE'),
    );
    renderizar();

    expect(await screen.findByText('No puedes ver ese laboratorio.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Laptop Dell')).toBeInTheDocument();
    expect(obtenerReporteInventario).toHaveBeenCalledTimes(2);
  });

  it('el reporte funciona aunque falle la carga de laboratorios del filtro', async () => {
    vi.mocked(listarLaboratoriosActivos).mockRejectedValue(errorApi(500, 'Fallo.', 'ERROR_INTERNO'));
    renderizar();

    expect(await screen.findByText('Laptop Dell')).toBeInTheDocument();
    expect(opciones(screen.getByLabelText('Laboratorio'))).toEqual(['Todos mis laboratorios']);
  });
});
