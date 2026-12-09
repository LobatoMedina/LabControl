import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listarCategoriasActivas, listarLaboratoriosActivos } from '../api/catalogos.api';
import {
  actualizarRecurso as apiActualizarRecurso,
  crearRecurso as apiCrearRecurso,
  darDeBajaRecurso,
  listarRecursos,
} from '../api/recursos.api';
import { AuthContext } from '../contexts/AuthContext';
import { RecursosLabPage } from '../pages/RecursosLabPage';
import type { PerfilUsuario } from '../types/api';
import {
  crearCategoria,
  crearLaboratorio,
  crearPerfil,
  crearRecurso as fabricarRecurso,
  errorApi,
  proveedorSesion,
} from './fabricas';

vi.mock('../api/recursos.api', () => ({
  listarRecursos: vi.fn(),
  crearRecurso: vi.fn(),
  actualizarRecurso: vi.fn(),
  darDeBajaRecurso: vi.fn(),
}));
vi.mock('../api/catalogos.api', () => ({
  listarLaboratoriosActivos: vi.fn(),
  listarCategoriasActivas: vi.fn(),
}));

const laptop = fabricarRecurso();
const osciloscopio = fabricarRecurso({
  id: 2,
  codigoInterno: 'ELEC-OSC-001',
  nombre: 'Osciloscopio',
  laboratorioId: 2,
  categoriaId: 2,
  laboratorio: { id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' },
  categoria: { id: 2, nombre: 'Medición' },
});
const proyectorPrestado = fabricarRecurso({
  id: 3,
  codigoInterno: 'COMP-PRO-001',
  nombre: 'Proyector',
  estado: 'PRESTADO',
});

const encargadoLab1 = crearPerfil({ id: 20, roles: ['ENCARGADO_LAB'], laboratorios: [1] });
const administrador = crearPerfil({ id: 1, roles: ['ADMINISTRADOR'] });

function lista(...recursos: ReturnType<typeof fabricarRecurso>[]) {
  return { data: recursos, meta: { pagina: 1, porPagina: 10, total: recursos.length } };
}

function renderizar(usuario: PerfilUsuario = encargadoLab1) {
  return render(
    <AuthContext.Provider value={proveedorSesion(usuario)}>
      <MemoryRouter>
        <RecursosLabPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

/** Espera a que cargue el inventario y los catálogos (el botón "Nuevo recurso" depende de ellos). */
async function esperarCarga() {
  await screen.findByRole('table');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Nuevo recurso' })).toBeEnabled());
}

async function abrirAlta() {
  await esperarCarga();
  fireEvent.click(screen.getByRole('button', { name: 'Nuevo recurso' }));
  return screen.findByRole('dialog');
}

function opciones(selector: HTMLElement): string[] {
  return within(selector)
    .getAllByRole('option')
    .map((opcion) => opcion.textContent ?? '');
}

beforeEach(() => {
  vi.mocked(listarRecursos).mockReset();
  vi.mocked(apiCrearRecurso).mockReset();
  vi.mocked(apiActualizarRecurso).mockReset();
  vi.mocked(darDeBajaRecurso).mockReset();
  vi.mocked(listarRecursos).mockResolvedValue(lista(laptop, proyectorPrestado));
  vi.mocked(listarLaboratoriosActivos).mockResolvedValue([
    crearLaboratorio(),
    crearLaboratorio({ id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' }),
  ]);
  vi.mocked(listarCategoriasActivas).mockResolvedValue([
    crearCategoria(),
    crearCategoria({ id: 2, nombre: 'Medición' }),
  ]);
});

describe('RecursosLabPage — alcance del laboratorio', () => {
  it('el Encargado consulta solo su laboratorio y no se le ofrecen otros', async () => {
    renderizar();
    await esperarCarga();

    expect(listarRecursos).toHaveBeenCalledWith(expect.objectContaining({ laboratorioId: 1 }));
    const filtro = within(screen.getByRole('search')).getByLabelText('Laboratorio');
    expect(opciones(filtro)).toEqual(['Computación']);
  });

  it('descarta en el cliente los recursos de un laboratorio ajeno que llegaran del servidor', async () => {
    vi.mocked(listarRecursos).mockResolvedValue(lista(laptop, osciloscopio));
    renderizar();

    expect(await screen.findByText('Laptop Dell')).toBeInTheDocument();
    expect(screen.queryByText('Osciloscopio')).not.toBeInTheDocument();
  });

  it('el Administrador ve todos los laboratorios y no filtra por uno al empezar', async () => {
    vi.mocked(listarRecursos).mockResolvedValue(lista(laptop, osciloscopio));
    renderizar(administrador);
    await esperarCarga();

    expect(listarRecursos).toHaveBeenCalledWith(expect.objectContaining({ laboratorioId: undefined }));
    expect(screen.getByText('Osciloscopio')).toBeInTheDocument();
    await waitFor(() =>
      expect(opciones(within(screen.getByRole('search')).getByLabelText('Laboratorio'))).toEqual([
        'Todos',
        'Computación',
        'Electrónica',
      ]),
    );
  });

  it('un Encargado sin laboratorios asignados no consulta nada ni puede crear recursos', async () => {
    renderizar(crearPerfil({ roles: ['ENCARGADO_LAB'], laboratorios: [] }));

    expect(await screen.findByText(/No tienes laboratorios asignados/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nuevo recurso' })).toBeDisabled();
    expect(listarRecursos).not.toHaveBeenCalled();
  });
});

describe('RecursosLabPage — alta de recursos', () => {
  it('crea un recurso en su propio laboratorio con los campos obligatorios', async () => {
    vi.mocked(apiCrearRecurso).mockResolvedValue(fabricarRecurso({ id: 9, nombre: 'Monitor' }));
    renderizar();
    const dialogo = await abrirAlta();

    // El laboratorio solo tiene una opción real (la suya), así que ya viene elegido.
    const laboratorio = within(dialogo).getByLabelText('Laboratorio');
    expect(opciones(laboratorio)).toEqual(['Selecciona un laboratorio', 'Computación']);
    expect(laboratorio).toHaveValue('1');

    fireEvent.change(within(dialogo).getByLabelText('Código interno'), { target: { value: 'comp-mon-009' } });
    fireEvent.change(within(dialogo).getByLabelText('Nombre'), { target: { value: 'Monitor' } });
    fireEvent.change(within(dialogo).getByLabelText('Categoría'), { target: { value: '1' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Crear recurso' }));

    await waitFor(() => expect(apiCrearRecurso).toHaveBeenCalledTimes(1));
    expect(apiCrearRecurso).toHaveBeenCalledWith({
      codigoInterno: 'COMP-MON-009',
      nombre: 'Monitor',
      estado: 'DISPONIBLE',
      laboratorioId: 1,
      categoriaId: 1,
    });
    expect(await screen.findByText('Recurso «Monitor» creado.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // Se vuelve a pedir el inventario para mostrar el recurso nuevo.
    await waitFor(() => expect(listarRecursos).toHaveBeenCalledTimes(2));
  });

  it('no envía el formulario si faltan los campos obligatorios', async () => {
    renderizar();
    const dialogo = await abrirAlta();

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Crear recurso' }));

    expect(await within(dialogo).findByText('El código interno es obligatorio.')).toBeInTheDocument();
    expect(within(dialogo).getByText('El nombre es obligatorio.')).toBeInTheDocument();
    expect(within(dialogo).getByText('Elige la categoría.')).toBeInTheDocument();
    expect(apiCrearRecurso).not.toHaveBeenCalled();
  });

  it('rechaza un código con caracteres no permitidos', async () => {
    renderizar();
    const dialogo = await abrirAlta();

    fireEvent.change(within(dialogo).getByLabelText('Código interno'), { target: { value: 'COMP 001!' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Crear recurso' }));

    expect(
      await within(dialogo).findByText(/solo puede contener letras, números, punto y guiones/),
    ).toBeInTheDocument();
    expect(apiCrearRecurso).not.toHaveBeenCalled();
  });

  it('muestra el 403 del servidor si el recurso es de un laboratorio fuera de su alcance', async () => {
    vi.mocked(apiCrearRecurso).mockRejectedValue(
      errorApi(403, 'No puedes gestionar recursos de ese laboratorio.', 'LABORATORIO_FUERA_DE_ALCANCE'),
    );
    renderizar();
    const dialogo = await abrirAlta();

    fireEvent.change(within(dialogo).getByLabelText('Código interno'), { target: { value: 'ELEC-X-1' } });
    fireEvent.change(within(dialogo).getByLabelText('Nombre'), { target: { value: 'Prueba' } });
    fireEvent.change(within(dialogo).getByLabelText('Categoría'), { target: { value: '1' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Crear recurso' }));

    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(
      'No puedes gestionar recursos de ese laboratorio.',
    );
    // El diálogo sigue abierto para corregir.
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('coloca junto a su campo el error de validación del servidor (código duplicado)', async () => {
    vi.mocked(apiCrearRecurso).mockRejectedValue(
      errorApi(400, 'Datos inválidos.', 'VALIDACION_ERROR', [
        { campo: 'codigoInterno', mensaje: 'Ya existe un recurso con ese código.' },
      ]),
    );
    renderizar();
    const dialogo = await abrirAlta();

    fireEvent.change(within(dialogo).getByLabelText('Código interno'), { target: { value: 'COMP-LAP-001' } });
    fireEvent.change(within(dialogo).getByLabelText('Nombre'), { target: { value: 'Otro' } });
    fireEvent.change(within(dialogo).getByLabelText('Categoría'), { target: { value: '1' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Crear recurso' }));

    expect(await within(dialogo).findByText('Ya existe un recurso con ese código.')).toBeInTheDocument();
  });
});

describe('RecursosLabPage — edición', () => {
  it('envía solo los campos que cambiaron', async () => {
    vi.mocked(apiActualizarRecurso).mockResolvedValue({ ...laptop, nombre: 'Laptop Dell XPS' });
    renderizar();
    await esperarCarga();

    fireEvent.click(screen.getByRole('button', { name: 'Editar Laptop Dell' }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.change(within(dialogo).getByLabelText('Nombre'), { target: { value: 'Laptop Dell XPS' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Guardar cambios' }));

    await waitFor(() => expect(apiActualizarRecurso).toHaveBeenCalledTimes(1));
    expect(apiActualizarRecurso).toHaveBeenCalledWith(1, { nombre: 'Laptop Dell XPS' });
    expect(await screen.findByText('Recurso «Laptop Dell XPS» actualizado.')).toBeInTheDocument();
  });

  it('avisa y no llama al servidor si no hay cambios', async () => {
    renderizar();
    await esperarCarga();

    fireEvent.click(screen.getByRole('button', { name: 'Editar Laptop Dell' }));
    const dialogo = await screen.findByRole('dialog');
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Guardar cambios' }));

    expect(await within(dialogo).findByText('No hay cambios que guardar.')).toBeInTheDocument();
    expect(apiActualizarRecurso).not.toHaveBeenCalled();
  });
});

describe('RecursosLabPage — baja lógica', () => {
  async function abrirBaja() {
    await esperarCarga();
    fireEvent.click(screen.getByRole('button', { name: 'Dar de baja Laptop Dell' }));
    return screen.findByRole('dialog');
  }

  it('da de baja un recurso con el motivo escrito', async () => {
    vi.mocked(darDeBajaRecurso).mockResolvedValue({ ...laptop, estado: 'DADO_DE_BAJA' });
    renderizar();
    const dialogo = await abrirBaja();

    fireEvent.change(within(dialogo).getByLabelText('Motivo de la baja'), { target: { value: '  Obsoleto  ' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar baja' }));

    await waitFor(() => expect(darDeBajaRecurso).toHaveBeenCalledWith(1, 'Obsoleto'));
    expect(await screen.findByText('Recurso «Laptop Dell» dado de baja.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('exige el motivo y no llama al servidor sin él', async () => {
    renderizar();
    const dialogo = await abrirBaja();

    fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar baja' }));

    expect(await within(dialogo).findByText('Escribe el motivo de la baja.')).toBeInTheDocument();
    expect(darDeBajaRecurso).not.toHaveBeenCalled();
  });

  it('la baja con un préstamo activo se bloquea: el servidor responde 409 y el diálogo sigue abierto', async () => {
    vi.mocked(darDeBajaRecurso).mockRejectedValue(
      errorApi(409, 'El recurso tiene un préstamo activo.', 'RECURSO_CON_PRESTAMO_ACTIVO'),
    );
    renderizar();
    const dialogo = await abrirBaja();

    fireEvent.change(within(dialogo).getByLabelText('Motivo de la baja'), { target: { value: 'Obsoleto' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar baja' }));

    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('El recurso tiene un préstamo activo.');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.queryByText(/dado de baja\./)).not.toBeInTheDocument();
  });

  it('también muestra el 409 cuando hay una solicitud pendiente sobre el recurso', async () => {
    vi.mocked(darDeBajaRecurso).mockRejectedValue(
      errorApi(409, 'El recurso tiene una solicitud pendiente.', 'RECURSO_CON_SOLICITUD_PENDIENTE'),
    );
    renderizar();
    const dialogo = await abrirBaja();

    fireEvent.change(within(dialogo).getByLabelText('Motivo de la baja'), { target: { value: 'Obsoleto' } });
    fireEvent.click(within(dialogo).getByRole('button', { name: 'Confirmar baja' }));

    expect(await within(dialogo).findByRole('alert')).toHaveTextContent(
      'El recurso tiene una solicitud pendiente.',
    );
  });

  it('no deja abrir la baja de un recurso que está prestado', async () => {
    renderizar();
    await esperarCarga();

    expect(screen.getByRole('button', { name: 'Dar de baja Proyector' })).toBeDisabled();
    expect(screen.getByText(/Está en préstamo: no se puede dar de baja/)).toBeInTheDocument();
  });

  it('no permite editar ni dar de baja un recurso que ya está dado de baja', async () => {
    vi.mocked(listarRecursos).mockResolvedValue(
      lista(fabricarRecurso({ id: 4, nombre: 'Mouse', estado: 'DADO_DE_BAJA', motivoBaja: 'Roto' })),
    );
    renderizar();
    await esperarCarga();

    expect(screen.getByRole('button', { name: 'Editar Mouse' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Dar de baja Mouse' })).toBeDisabled();
    expect(screen.getByText('Motivo de la baja: Roto')).toBeInTheDocument();
  });
});

describe('RecursosLabPage — errores de carga', () => {
  it('muestra el error del servidor y permite reintentar', async () => {
    vi.mocked(listarRecursos).mockRejectedValueOnce(errorApi(500, 'Fallo del servidor.', 'ERROR_INTERNO'));
    renderizar();

    expect(await screen.findByText('Fallo del servidor.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Laptop Dell')).toBeInTheDocument();
    expect(listarRecursos).toHaveBeenCalledTimes(2);
  });
});
