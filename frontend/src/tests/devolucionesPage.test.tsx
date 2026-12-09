import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listarPrestamosGestion, obtenerPrestamo, registrarDevolucion } from '../api/prestamos.api';
import { AuthContext } from '../contexts/AuthContext';
import { DevolucionesPage } from '../pages/DevolucionesPage';
import type { CalculoMora, Prestamo, PrestamoDetalle, ResultadoDevolucion } from '../types/api';
import { armarPrestamo, crearPerfil, errorApi, proveedorSesion } from './fabricas';

vi.mock('../api/prestamos.api', () => ({
  listarPrestamosGestion: vi.fn(),
  obtenerPrestamo: vi.fn(),
  registrarDevolucion: vi.fn(),
}));

const A_TIEMPO: CalculoMora = { diasRetraso: 0, diasCobrables: 0, montoPorDia: 5, montoTotal: 0 };
const CON_RETRASO: CalculoMora = { diasRetraso: 3, diasCobrables: 2, montoPorDia: 5, montoTotal: 10 };

/** Préstamo en curso con dos recursos en préstamo (ids 1 y 5). */
function armarActivo(extra: Partial<Prestamo> = {}): Prestamo {
  return armarPrestamo({
    id: 7,
    estado: 'ACTIVO',
    detalles: [
      {
        id: 70,
        recursoId: 1,
        estado: 'ACTIVO',
        condicionDevolucion: null,
        fechaDevolucion: null,
        observacionesDevolucion: null,
        recurso: { id: 1, codigoInterno: 'COMP-LAP-001', nombre: 'Laptop Dell', estado: 'PRESTADO' },
      },
      {
        id: 71,
        recursoId: 5,
        estado: 'ACTIVO',
        condicionDevolucion: null,
        fechaDevolucion: null,
        observacionesDevolucion: null,
        recurso: { id: 5, codigoInterno: 'COMP-PRO-001', nombre: 'Proyector', estado: 'PRESTADO' },
      },
    ],
    ...extra,
  });
}

function conMora(prestamo: Prestamo, moraEstimada: CalculoMora): PrestamoDetalle {
  return { ...prestamo, moraEstimada };
}

function resultadoDe(prestamo: Prestamo, extra: Partial<ResultadoDevolucion> = {}): ResultadoDevolucion {
  return {
    prestamo: { ...prestamo, estado: 'COMPLETADO' },
    retraso: A_TIEMPO,
    mora: null,
    incidencias: [],
    ...extra,
  };
}

const encargadoLab1 = crearPerfil({ id: 20, roles: ['ENCARGADO_LAB'], laboratorios: [1] });

function renderizar(usuario = encargadoLab1) {
  return render(
    <AuthContext.Provider value={proveedorSesion(usuario)}>
      <MemoryRouter>
        <DevolucionesPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function lista(...prestamos: Prestamo[]) {
  return { data: prestamos, meta: { pagina: 1, porPagina: 10, total: prestamos.length } };
}

/** Abre el formulario del préstamo #7. */
async function abrirFormulario() {
  fireEvent.click(await screen.findByRole('button', { name: 'Registrar devolución del préstamo #7' }));
  return screen.findByRole('heading', { name: 'Registrar la devolución del préstamo #7' });
}

describe('DevolucionesPage — lista', () => {
  beforeEach(() => {
    vi.mocked(listarPrestamosGestion).mockReset();
    vi.mocked(obtenerPrestamo).mockReset();
    vi.mocked(registrarDevolucion).mockReset();
    vi.mocked(listarPrestamosGestion).mockResolvedValue(lista(armarActivo()));
  });

  it('lista los préstamos activos de forma predeterminada', async () => {
    renderizar();

    const tarjeta = within(await screen.findByRole('article', { name: 'Préstamo #7' }));
    expect(tarjeta.getByText('Activo')).toBeInTheDocument();
    expect(tarjeta.getByText('Laptop Dell, Proyector')).toBeInTheDocument();
    expect(listarPrestamosGestion).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'ACTIVO', pagina: 1, porPagina: 10 }),
    );
  });

  it('el filtro "Vencidos" pide los préstamos vencidos y los marca con borde rojo', async () => {
    renderizar();
    await screen.findByRole('article', { name: 'Préstamo #7' });
    vi.mocked(listarPrestamosGestion).mockResolvedValue(lista(armarActivo({ id: 8, estado: 'VENCIDO' })));

    fireEvent.change(screen.getByLabelText('Préstamos'), { target: { value: 'VENCIDO' } });

    const tarjeta = await screen.findByRole('article', { name: 'Préstamo #8' });
    expect(tarjeta).toHaveClass('border-error');
    expect(listarPrestamosGestion).toHaveBeenLastCalledWith(
      expect.objectContaining({ estado: 'VENCIDO', pagina: 1 }),
    );
  });

  it('un Encargado del laboratorio A no ve préstamos del laboratorio B', async () => {
    vi.mocked(listarPrestamosGestion).mockResolvedValue(
      lista(
        armarActivo(),
        armarActivo({ id: 9, laboratorioId: 2, laboratorio: { id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' } }),
      ),
    );
    renderizar();

    expect(await screen.findByRole('article', { name: 'Préstamo #7' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Préstamo #9' })).not.toBeInTheDocument();
  });

  it('no deja registrar la devolución de un préstamo propio', async () => {
    vi.mocked(listarPrestamosGestion).mockResolvedValue(lista(armarActivo({ solicitanteId: 20 })));
    renderizar();

    expect(await screen.findByText('No puedes registrar la devolución de tu propio préstamo.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Registrar devolución del préstamo #7' })).toBeDisabled();
  });

  it('muestra un estado vacío y el error de la API con opción de reintentar', async () => {
    vi.mocked(listarPrestamosGestion).mockResolvedValueOnce(lista());
    const { unmount } = renderizar();
    expect(await screen.findByText(/No hay préstamos activos/)).toBeInTheDocument();
    unmount();

    vi.mocked(listarPrestamosGestion).mockRejectedValueOnce(errorApi(500, 'No se pudo consultar.'));
    renderizar();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo consultar.');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('article', { name: 'Préstamo #7' })).toBeInTheDocument();
  });
});

describe('DevolucionesPage — registro de la devolución (I9.03)', () => {
  beforeEach(() => {
    vi.mocked(listarPrestamosGestion).mockReset();
    vi.mocked(obtenerPrestamo).mockReset();
    vi.mocked(registrarDevolucion).mockReset();
    vi.mocked(listarPrestamosGestion).mockResolvedValue(lista(armarActivo()));
    vi.mocked(obtenerPrestamo).mockResolvedValue(conMora(armarActivo(), A_TIEMPO));
  });

  it('el formulario muestra los recursos del préstamo, cada uno con su selector de estado', async () => {
    renderizar();
    await abrirFormulario();

    expect(obtenerPrestamo).toHaveBeenCalledWith(7);
    for (const nombre of ['Laptop Dell', 'Proyector']) {
      const grupo = within(screen.getByRole('group', { name: `Estado de ${nombre}` }));
      expect(grupo.getByLabelText('En buen estado')).toBeChecked();
      expect(grupo.getByLabelText('Dañado')).not.toBeChecked();
      expect(grupo.getByLabelText('Perdido')).not.toBeChecked();
    }
  });

  it('devolución a tiempo: sin mora, envía todos los recursos como buenos', async () => {
    vi.mocked(registrarDevolucion).mockResolvedValue(resultadoDe(armarActivo()));
    renderizar();
    await abrirFormulario();

    expect(screen.getByText('Devolución a tiempo: no se generará mora.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));

    expect(await screen.findByText(/Devolución del préstamo #7 registrada/)).toBeInTheDocument();
    expect(screen.getByText('Se devolvió a tiempo: sin mora.')).toBeInTheDocument();
    expect(registrarDevolucion).toHaveBeenCalledWith(7, {
      detalles: [
        { recursoId: 1, condicion: 'BUENO' },
        { recursoId: 5, condicion: 'BUENO' },
      ],
    });
  });

  it('devolución tardía: muestra los días de retraso y la mora estimada, y luego la mora generada', async () => {
    vi.mocked(obtenerPrestamo).mockResolvedValue(conMora(armarActivo({ estado: 'VENCIDO' }), CON_RETRASO));
    vi.mocked(registrarDevolucion).mockResolvedValue(
      resultadoDe(armarActivo(), {
        retraso: CON_RETRASO,
        mora: {
          id: 1,
          prestamoId: 7,
          usuarioId: 1,
          diasRetraso: 3,
          montoPorDia: '5.00',
          montoTotal: '10.00',
          estado: 'PENDIENTE',
          fechaGeneracion: '2026-12-08T10:00:00.000Z',
          fechaResolucion: null,
          observaciones: null,
        },
      }),
    );
    renderizar();
    await abrirFormulario();

    const aviso = screen.getByText(/Retraso de 3 días/);
    expect(aviso).toHaveTextContent('2 cobrables');
    expect(within(aviso).getByText('10,00')).toBeInTheDocument();
    expect(screen.queryByText(/Devolución a tiempo/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));

    const mora = await screen.findByText(/Mora generada/);
    expect(mora).toHaveTextContent('3 días de retraso');
    expect(mora).toHaveTextContent('10,00');
    expect(mora).toHaveTextContent('Pendiente de pago');
  });

  it('retraso dentro de los días de gracia: el resumen indica que no hay mora', async () => {
    vi.mocked(registrarDevolucion).mockResolvedValue(
      resultadoDe(armarActivo(), {
        retraso: { diasRetraso: 1, diasCobrables: 0, montoPorDia: 5, montoTotal: 0 },
      }),
    );
    renderizar();
    await abrirFormulario();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));

    expect(await screen.findByText(/dentro de los días de gracia: no se generó mora/)).toBeInTheDocument();
  });

  it('un recurso dañado exige la descripción y no se envía sin ella', async () => {
    renderizar();
    await abrirFormulario();

    fireEvent.click(
      within(screen.getByRole('group', { name: 'Estado de Laptop Dell' })).getByLabelText('Dañado'),
    );
    expect(screen.getByLabelText('Descripción del daño de Laptop Dell')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));

    expect(await screen.findByText('Describe el daño del recurso.')).toBeInTheDocument();
    expect(registrarDevolucion).not.toHaveBeenCalled();
  });

  it('devolución con daño: envía la condición y la descripción, y el resumen muestra la incidencia', async () => {
    vi.mocked(registrarDevolucion).mockResolvedValue(
      resultadoDe(armarActivo(), {
        incidencias: [
          {
            id: 4,
            recursoId: 1,
            detallePrestamoId: 70,
            tipo: 'DANO',
            estado: 'ABIERTA',
            descripcion: 'Tecla rota',
            reportadoPorId: 20,
            fechaReporte: '2026-12-04T10:00:00.000Z',
          },
        ],
      }),
    );
    renderizar();
    await abrirFormulario();

    fireEvent.click(
      within(screen.getByRole('group', { name: 'Estado de Laptop Dell' })).getByLabelText('Dañado'),
    );
    fireEvent.change(screen.getByLabelText('Descripción del daño de Laptop Dell'), {
      target: { value: '  Tecla rota  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));

    const titulo = await screen.findByRole('heading', { name: 'Incidencias abiertas' });
    const incidencias = within(titulo.parentElement as HTMLElement);
    expect(incidencias.getByText(/Laptop Dell/)).toHaveTextContent('Tecla rota');
    expect(incidencias.getByText(/En reparación/)).toBeInTheDocument();
    expect(registrarDevolucion).toHaveBeenCalledWith(7, {
      detalles: [
        { recursoId: 1, condicion: 'DANADO', observaciones: 'Tecla rota' },
        { recursoId: 5, condicion: 'BUENO' },
      ],
    });
  });

  it('un recurso perdido exige la descripción de la pérdida', async () => {
    renderizar();
    await abrirFormulario();

    fireEvent.click(
      within(screen.getByRole('group', { name: 'Estado de Proyector' })).getByLabelText('Perdido'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));

    expect(await screen.findByText('Describe cómo se perdió el recurso.')).toBeInTheDocument();
    expect(registrarDevolucion).not.toHaveBeenCalled();
  });

  it('corregir la condición a "buen estado" quita la descripción y el error', async () => {
    renderizar();
    await abrirFormulario();
    const grupo = within(screen.getByRole('group', { name: 'Estado de Laptop Dell' }));

    fireEvent.click(grupo.getByLabelText('Dañado'));
    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));
    await screen.findByText('Describe el daño del recurso.');
    fireEvent.click(grupo.getByLabelText('En buen estado'));

    expect(screen.queryByText('Describe el daño del recurso.')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Descripción del daño de Laptop Dell')).not.toBeInTheDocument();
  });

  it('envía las observaciones generales solo si se escribieron', async () => {
    vi.mocked(registrarDevolucion).mockResolvedValue(resultadoDe(armarActivo()));
    renderizar();
    await abrirFormulario();

    fireEvent.change(screen.getByLabelText('Observaciones de la devolución (opcional)'), {
      target: { value: ' Todo completo ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));

    await screen.findByText(/Devolución del préstamo #7 registrada/);
    expect(registrarDevolucion).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ observaciones: 'Todo completo' }),
    );
  });

  it('muestra el error del backend y deja el formulario abierto', async () => {
    vi.mocked(registrarDevolucion).mockRejectedValue(
      errorApi(403, 'No puedes registrar la devolución de tu propio préstamo.', 'DEVOLUCION_PROPIA_PROHIBIDA'),
    );
    renderizar();
    await abrirFormulario();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No puedes registrar la devolución de tu propio préstamo.');
    expect(screen.getByRole('button', { name: 'Registrar devolución' })).toBeEnabled();
  });

  it('cancelar vuelve a la lista sin registrar nada', async () => {
    renderizar();
    await abrirFormulario();

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(await screen.findByRole('article', { name: 'Préstamo #7' })).toBeInTheDocument();
    expect(registrarDevolucion).not.toHaveBeenCalled();
  });

  it('tras registrar, "Volver a la lista" vuelve a consultar los préstamos', async () => {
    vi.mocked(registrarDevolucion).mockResolvedValue(resultadoDe(armarActivo()));
    renderizar();
    await abrirFormulario();
    fireEvent.click(screen.getByRole('button', { name: 'Registrar devolución' }));
    await screen.findByText(/Devolución del préstamo #7 registrada/);
    const llamadas = vi.mocked(listarPrestamosGestion).mock.calls.length;
    vi.mocked(listarPrestamosGestion).mockResolvedValue(lista());

    fireEvent.click(screen.getByRole('button', { name: 'Volver a la lista' }));

    await waitFor(() => expect(vi.mocked(listarPrestamosGestion).mock.calls.length).toBe(llamadas + 1));
    expect(await screen.findByText(/No hay préstamos activos/)).toBeInTheDocument();
  });

  it('si no se puede cargar el préstamo, muestra el error y permite volver', async () => {
    vi.mocked(obtenerPrestamo).mockRejectedValue(errorApi(404, 'Préstamo no encontrado.', 'PRESTAMO_NO_ENCONTRADO'));
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar devolución del préstamo #7' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Préstamo no encontrado.');
    fireEvent.click(screen.getByRole('button', { name: 'Volver a la lista' }));
    expect(await screen.findByRole('article', { name: 'Préstamo #7' })).toBeInTheDocument();
  });
});
