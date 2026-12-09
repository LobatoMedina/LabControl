import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listarCategoriasActivas, listarLaboratoriosActivos } from '../api/catalogos.api';
import { listarRecursos } from '../api/recursos.api';
import { AuthContext } from '../contexts/AuthContext';
import { SolicitudProvider } from '../contexts/SolicitudContext';
import { CatalogoPage } from '../pages/CatalogoPage';
import type { PerfilUsuario } from '../types/api';
import {
  crearCategoria,
  crearLaboratorio,
  crearPerfil,
  crearRecurso,
  errorApi,
  proveedorSesion,
} from './fabricas';

vi.mock('../api/recursos.api', () => ({ listarRecursos: vi.fn(), obtenerRecurso: vi.fn() }));
vi.mock('../api/catalogos.api', () => ({
  listarLaboratoriosActivos: vi.fn(),
  listarCategoriasActivas: vi.fn(),
}));

const meta = { pagina: 1, porPagina: 12, total: 2 };
const laptop = crearRecurso();
const osciloscopio = crearRecurso({
  id: 2,
  codigoInterno: 'ELEC-OSC-001',
  nombre: 'Osciloscopio',
  laboratorioId: 2,
  categoriaId: 2,
  estado: 'PRESTADO',
  laboratorio: { id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' },
  categoria: { id: 2, nombre: 'Medición' },
});

function renderizar(usuario: PerfilUsuario = crearPerfil()) {
  return render(
    <AuthContext.Provider value={proveedorSesion(usuario)}>
      <MemoryRouter>
        <SolicitudProvider>
          <CatalogoPage />
        </SolicitudProvider>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('CatalogoPage', () => {
  beforeEach(() => {
    vi.mocked(listarRecursos).mockReset();
    vi.mocked(listarRecursos).mockResolvedValue({ data: [laptop, osciloscopio], meta });
    vi.mocked(listarLaboratoriosActivos).mockResolvedValue([
      crearLaboratorio(),
      crearLaboratorio({ id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' }),
    ]);
    vi.mocked(listarCategoriasActivas).mockResolvedValue([
      crearCategoria(),
      crearCategoria({ id: 2, nombre: 'Medición' }),
    ]);
  });

  it('carga el catálogo con nombre, categoría, laboratorio y estado de cada recurso', async () => {
    renderizar();

    const tarjeta = within(await screen.findByRole('article', { name: 'Laptop Dell' }));
    expect(tarjeta.getByText('Portátiles')).toBeInTheDocument();
    expect(tarjeta.getByText('Computación')).toBeInTheDocument();
    expect(tarjeta.getByText('Disponible')).toBeInTheDocument();

    const otra = within(screen.getByRole('article', { name: 'Osciloscopio' }));
    expect(otra.getByText('Prestado')).toBeInTheDocument();
    expect(listarRecursos).toHaveBeenCalledWith(expect.objectContaining({ pagina: 1, porPagina: 12 }));
  });

  it('filtra por laboratorio al aplicar los filtros', async () => {
    renderizar();
    await screen.findByRole('article', { name: 'Laptop Dell' });
    await screen.findByRole('option', { name: 'Electrónica' });

    fireEvent.change(screen.getByLabelText('Laboratorio'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(listarRecursos).toHaveBeenLastCalledWith(
      expect.objectContaining({ laboratorioId: 2, pagina: 1 }),
    );
  });

  it('filtra por categoría', async () => {
    renderizar();
    await screen.findByRole('option', { name: 'Medición' });

    fireEvent.change(screen.getByLabelText('Categoría'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(listarRecursos).toHaveBeenLastCalledWith(expect.objectContaining({ categoriaId: 2 }));
  });

  it('filtra por "solo disponibles"', async () => {
    renderizar();
    await screen.findByRole('article', { name: 'Laptop Dell' });

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'DISPONIBLE' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(listarRecursos).toHaveBeenLastCalledWith(
      expect.objectContaining({ estado: 'DISPONIBLE' }),
    );
  });

  it('"Limpiar" vuelve a pedir el catálogo sin filtros', async () => {
    renderizar();
    await screen.findByRole('option', { name: 'Electrónica' });
    fireEvent.change(screen.getByLabelText('Laboratorio'), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar' }));

    const llamadas = vi.mocked(listarRecursos).mock.calls;
    expect(llamadas[llamadas.length - 1][0].laboratorioId).toBeUndefined();
    expect(screen.getByLabelText('Laboratorio')).toHaveValue('');
  });

  it('muestra un estado vacío cuando no hay recursos', async () => {
    vi.mocked(listarRecursos).mockResolvedValue({
      data: [],
      meta: { pagina: 1, porPagina: 12, total: 0 },
    });
    renderizar();

    expect(await screen.findByText('No hay recursos que coincidan con los filtros.')).toBeInTheDocument();
  });

  it('muestra el error de la API y permite reintentar', async () => {
    vi.mocked(listarRecursos).mockRejectedValueOnce(errorApi(500, 'Falló el servidor.'));
    renderizar();

    expect(await screen.findByRole('alert')).toHaveTextContent('Falló el servidor.');

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('article', { name: 'Laptop Dell' })).toBeInTheDocument();
  });

  it('un Estudiante agrega un recurso disponible a la solicitud y puede quitarlo', async () => {
    renderizar();

    fireEvent.click(await screen.findByRole('button', { name: 'Solicitar Laptop Dell' }));

    const barra = screen.getByRole('complementary', { name: 'Solicitud en curso' });
    expect(barra).toHaveTextContent('1 recurso');
    expect(within(barra).getByRole('link', { name: 'Revisar solicitud' })).toHaveAttribute(
      'href',
      '/prestamos/solicitar',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Quitar Laptop Dell de la solicitud' }));
    expect(screen.queryByRole('complementary', { name: 'Solicitud en curso' })).not.toBeInTheDocument();
  });

  it('un recurso que no está disponible no se puede solicitar', async () => {
    renderizar();

    const tarjeta = within(await screen.findByRole('article', { name: 'Osciloscopio' }));
    expect(tarjeta.getByRole('button', { name: 'No disponible' })).toBeDisabled();
  });

  it('avisa si se intenta mezclar recursos de dos laboratorios', async () => {
    vi.mocked(listarRecursos).mockResolvedValue({
      data: [laptop, crearRecurso({ id: 3, nombre: 'Multímetro', laboratorioId: 2, laboratorio: { id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' } })],
      meta,
    });
    renderizar();

    fireEvent.click(await screen.findByRole('button', { name: 'Solicitar Laptop Dell' }));
    fireEvent.click(screen.getByRole('button', { name: 'Solicitar Multímetro' }));

    expect(screen.getByRole('status')).toHaveTextContent('un mismo laboratorio');
    expect(screen.getByRole('complementary', { name: 'Solicitud en curso' })).toHaveTextContent('1 recurso');
  });

  it('un Encargado ve el catálogo, pero sin botones para solicitar', async () => {
    renderizar(crearPerfil({ id: 5, roles: ['ENCARGADO_LAB'], laboratorios: [1] }));

    await screen.findByRole('article', { name: 'Laptop Dell' });
    expect(screen.queryByRole('button', { name: /Solicitar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'No disponible' })).not.toBeInTheDocument();
  });

  it('un Administrador tampoco puede solicitar (checkRoleEstricto)', async () => {
    renderizar(crearPerfil({ id: 9, roles: ['ADMINISTRADOR'] }));

    await screen.findByRole('article', { name: 'Laptop Dell' });
    expect(screen.queryByRole('button', { name: /Solicitar/ })).not.toBeInTheDocument();
  });
});
