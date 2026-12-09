import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listarCategoriasActivas, listarLaboratoriosActivos } from '../api/catalogos.api';
import { listarRecursos } from '../api/recursos.api';
import {
  obtenerReporteInventario,
  obtenerReportePrestamos,
  obtenerReporteVencidos,
} from '../api/reportes.api';
import { AuthContext } from '../contexts/AuthContext';
import { AppRoutes } from '../routes/AppRoutes';
import type { PerfilUsuario } from '../types/api';
import { crearPerfil, proveedorSesion } from './fabricas';

vi.mock('../api/recursos.api', () => ({
  listarRecursos: vi.fn(),
  obtenerRecurso: vi.fn(),
  crearRecurso: vi.fn(),
  actualizarRecurso: vi.fn(),
  darDeBajaRecurso: vi.fn(),
}));
vi.mock('../api/catalogos.api', () => ({
  listarLaboratoriosActivos: vi.fn(),
  listarCategoriasActivas: vi.fn(),
}));
vi.mock('../api/reportes.api', () => ({
  obtenerReporteInventario: vi.fn(),
  obtenerReportePrestamos: vi.fn(),
  obtenerReporteVencidos: vi.fn(),
  descargarReporteCsv: vi.fn(),
}));

const META = { total: 0, truncado: false, generadoEn: '2026-12-09T10:00:00.000Z', laboratorios: null };

function renderizar(usuario: PerfilUsuario, ruta: string) {
  return render(
    <AuthContext.Provider value={proveedorSesion(usuario)}>
      <MemoryRouter initialEntries={[ruta]}>
        <AppRoutes />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function menu() {
  return within(screen.getByRole('navigation', { name: 'Principal' }));
}

beforeEach(() => {
  vi.mocked(listarRecursos).mockReset().mockResolvedValue({ data: [], meta: { pagina: 1, porPagina: 10, total: 0 } });
  vi.mocked(listarLaboratoriosActivos).mockReset().mockResolvedValue([]);
  vi.mocked(listarCategoriasActivas).mockReset().mockResolvedValue([]);
  vi.mocked(obtenerReporteInventario).mockReset().mockResolvedValue({
    data: [],
    meta: { ...META, porEstado: { DISPONIBLE: 0, PRESTADO: 0, EN_REPARACION: 0, PERDIDO: 0, DADO_DE_BAJA: 0 } },
  });
  vi.mocked(obtenerReportePrestamos).mockReset();
  vi.mocked(obtenerReporteVencidos).mockReset();
});

describe('menú e inicio de la Parte 10', () => {
  it('el Encargado ve "Inventario" y "Reportes" en el menú y en el inicio', () => {
    renderizar(crearPerfil({ roles: ['ENCARGADO_LAB'], laboratorios: [1] }), '/inicio');

    expect(menu().getByRole('link', { name: 'Inventario' })).toHaveAttribute('href', '/encargado/recursos');
    expect(menu().getByRole('link', { name: 'Reportes' })).toHaveAttribute('href', '/reportes');
    expect(screen.getByRole('link', { name: /Inventario del laboratorio/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Consulta y exporta/ })).toHaveAttribute('href', '/reportes');
  });

  it('el Auditor ve "Reportes" pero no "Inventario"', () => {
    renderizar(crearPerfil({ roles: ['AUDITOR'] }), '/inicio');

    expect(menu().getByRole('link', { name: 'Reportes' })).toBeInTheDocument();
    expect(menu().queryByRole('link', { name: 'Inventario' })).not.toBeInTheDocument();
  });

  it('el Administrador ve ambos enlaces', () => {
    renderizar(crearPerfil({ roles: ['ADMINISTRADOR'] }), '/inicio');

    expect(menu().getByRole('link', { name: 'Inventario' })).toBeInTheDocument();
    expect(menu().getByRole('link', { name: 'Reportes' })).toBeInTheDocument();
  });

  it('un Estudiante no ve ninguno de los dos', () => {
    renderizar(crearPerfil({ roles: ['ESTUDIANTE'] }), '/inicio');

    expect(menu().queryByRole('link', { name: 'Inventario' })).not.toBeInTheDocument();
    expect(menu().queryByRole('link', { name: 'Reportes' })).not.toBeInTheDocument();
  });
});

describe('protección de las rutas de la Parte 10', () => {
  it('/reportes redirige a "no autorizado" para un Estudiante', () => {
    renderizar(crearPerfil({ roles: ['ESTUDIANTE'] }), '/reportes');

    expect(screen.getByRole('heading', { name: 'No tienes acceso a esta página' })).toBeInTheDocument();
    expect(obtenerReporteInventario).not.toHaveBeenCalled();
  });

  it('/reportes redirige a "no autorizado" para el Soporte técnico', () => {
    renderizar(crearPerfil({ roles: ['SOPORTE_TECNICO'] }), '/reportes');

    expect(screen.getByRole('heading', { name: 'No tienes acceso a esta página' })).toBeInTheDocument();
  });

  it('/encargado/recursos redirige a "no autorizado" para el Auditor (solo lee)', () => {
    renderizar(crearPerfil({ roles: ['AUDITOR'] }), '/encargado/recursos');

    expect(screen.getByRole('heading', { name: 'No tienes acceso a esta página' })).toBeInTheDocument();
    expect(listarRecursos).not.toHaveBeenCalled();
  });

  it('/encargado/recursos redirige a "no autorizado" para un Docente', () => {
    renderizar(crearPerfil({ roles: ['DOCENTE'] }), '/encargado/recursos');

    expect(screen.getByRole('heading', { name: 'No tienes acceso a esta página' })).toBeInTheDocument();
  });

  it('el Auditor entra en /reportes', async () => {
    renderizar(crearPerfil({ roles: ['AUDITOR'] }), '/reportes');

    expect(await screen.findByRole('heading', { name: 'Reportes', level: 1 })).toBeInTheDocument();
    expect(obtenerReporteInventario).toHaveBeenCalledTimes(1);
  });

  it('el Encargado entra en /encargado/recursos', async () => {
    renderizar(crearPerfil({ roles: ['ENCARGADO_LAB'], laboratorios: [1] }), '/encargado/recursos');

    expect(await screen.findByRole('heading', { name: 'Inventario del laboratorio', level: 1 })).toBeInTheDocument();
    expect(listarRecursos).toHaveBeenCalledWith(expect.objectContaining({ laboratorioId: 1 }));
  });

  it('el Administrador entra en las dos rutas', async () => {
    const { unmount } = renderizar(crearPerfil({ roles: ['ADMINISTRADOR'] }), '/reportes');
    expect(await screen.findByRole('heading', { name: 'Reportes', level: 1 })).toBeInTheDocument();
    unmount();

    renderizar(crearPerfil({ roles: ['ADMINISTRADOR'] }), '/encargado/recursos');
    expect(await screen.findByRole('heading', { name: 'Inventario del laboratorio', level: 1 })).toBeInTheDocument();
  });
});
