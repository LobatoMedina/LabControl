import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listarMisPrestamos } from '../api/prestamos.api';
import { MisPrestamosPage } from '../pages/MisPrestamosPage';
import { armarPrestamo, errorApi } from './fabricas';

vi.mock('../api/prestamos.api', () => ({ listarMisPrestamos: vi.fn(), crearPrestamo: vi.fn() }));

const pendiente = armarPrestamo({ id: 1, proposito: 'Práctica de redes' });
const vencido = armarPrestamo({
  id: 2,
  estado: 'VENCIDO',
  fechaDevolucionEsperada: '2026-11-20T10:00:00.000Z',
  detalles: [
    {
      id: 20,
      recursoId: 5,
      estado: 'ACTIVO',
      condicionDevolucion: null,
      fechaDevolucion: null,
      observacionesDevolucion: null,
      recurso: { id: 5, codigoInterno: 'COMP-PRO-001', nombre: 'Proyector', estado: 'PRESTADO' },
    },
  ],
});
const activo = armarPrestamo({ id: 3, estado: 'ACTIVO' });
const rechazado = armarPrestamo({
  id: 4,
  estado: 'RECHAZADO',
  motivoRechazo: 'El equipo está reservado para un examen.',
});

function renderizar() {
  return render(
    <MemoryRouter>
      <MisPrestamosPage />
    </MemoryRouter>,
  );
}

describe('MisPrestamosPage', () => {
  beforeEach(() => {
    vi.mocked(listarMisPrestamos).mockReset();
    vi.mocked(listarMisPrestamos).mockResolvedValue({
      data: [pendiente, vencido, activo, rechazado],
      meta: { pagina: 1, porPagina: 10, total: 4 },
    });
  });

  it('lista los préstamos que devuelve "mis préstamos", cada uno con su estado', async () => {
    renderizar();

    const tarjeta1 = within(await screen.findByRole('article', { name: 'Préstamo #1' }));
    expect(tarjeta1.getByText('Pendiente')).toBeInTheDocument();
    expect(tarjeta1.getByText('Laptop Dell')).toBeInTheDocument();

    expect(within(screen.getByRole('article', { name: 'Préstamo #3' })).getByText('Activo')).toBeInTheDocument();
    expect(listarMisPrestamos).toHaveBeenCalledTimes(1);
    expect(listarMisPrestamos).toHaveBeenCalledWith(expect.objectContaining({ pagina: 1, porPagina: 10 }));
    expect(vi.mocked(listarMisPrestamos).mock.calls[0][0].estado).toBeUndefined();
  });

  it('marca el préstamo vencido con un indicador visual y un texto de aviso', async () => {
    renderizar();

    const tarjeta = await screen.findByRole('article', { name: 'Préstamo #2' });
    expect(within(tarjeta).getByText('Vencido')).toBeInTheDocument();
    expect(within(tarjeta).getByText(/debías devolver los recursos/)).toBeInTheDocument();
    expect(tarjeta).toHaveClass('border-error');

    // Los demás préstamos no llevan el indicador de vencido.
    const activaTarjeta = screen.getByRole('article', { name: 'Préstamo #3' });
    expect(within(activaTarjeta).queryByText(/debías devolver los recursos/)).not.toBeInTheDocument();
    expect(activaTarjeta).not.toHaveClass('border-error');
  });

  it('un préstamo rechazado muestra el motivo', async () => {
    renderizar();

    const tarjeta = within(await screen.findByRole('article', { name: 'Préstamo #4' }));
    expect(tarjeta.getByText('Rechazado')).toBeInTheDocument();
    expect(tarjeta.getByText('El equipo está reservado para un examen.')).toBeInTheDocument();
  });

  it('muestra la mora generada, con días e importe', async () => {
    vi.mocked(listarMisPrestamos).mockResolvedValue({
      data: [
        armarPrestamo({
          id: 8,
          estado: 'COMPLETADO',
          mora: {
            id: 1,
            prestamoId: 8,
            usuarioId: 1,
            diasRetraso: 3,
            montoPorDia: '5.00',
            montoTotal: '15.00',
            estado: 'PENDIENTE',
            fechaGeneracion: '2026-12-05T10:00:00.000Z',
            fechaResolucion: null,
            observaciones: null,
          },
        }),
      ],
      meta: { pagina: 1, porPagina: 10, total: 1 },
    });
    renderizar();

    const tarjeta = await screen.findByRole('article', { name: 'Préstamo #8' });
    expect(within(tarjeta).getByText(/3 días de retraso/)).toHaveTextContent('15,00');
    expect(within(tarjeta).getByText(/Pendiente de pago/)).toBeInTheDocument();
  });

  it('los detalles se despliegan y se ocultan bajo demanda', async () => {
    renderizar();
    const boton = await screen.findByRole('button', { name: 'Ver detalles del préstamo #1' });
    expect(boton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Práctica de redes')).not.toBeInTheDocument();

    fireEvent.click(boton);

    const abierto = screen.getByRole('button', { name: 'Ocultar detalles del préstamo #1' });
    expect(abierto).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Práctica de redes')).toBeInTheDocument();
    expect(screen.getByText('Recursos del préstamo')).toBeInTheDocument();

    fireEvent.click(abierto);
    expect(screen.queryByText('Práctica de redes')).not.toBeInTheDocument();
  });

  it('filtra por estado y vuelve a la primera página', async () => {
    renderizar();
    await screen.findByRole('article', { name: 'Préstamo #1' });

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'VENCIDO' } });

    expect(listarMisPrestamos).toHaveBeenLastCalledWith(
      expect.objectContaining({ estado: 'VENCIDO', pagina: 1 }),
    );
  });

  it('sin préstamos muestra un estado vacío con la invitación a solicitar', async () => {
    vi.mocked(listarMisPrestamos).mockResolvedValue({
      data: [],
      meta: { pagina: 1, porPagina: 10, total: 0 },
    });
    renderizar();

    expect(await screen.findByText(/Aún no tienes préstamos/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Solicitar un préstamo' })).toHaveAttribute('href', '/catalogo');
  });

  it('muestra el error de la API y permite reintentar', async () => {
    vi.mocked(listarMisPrestamos).mockRejectedValueOnce(errorApi(500, 'No se pudo consultar.'));
    renderizar();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo consultar.');
    expect(screen.queryByRole('article')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('article', { name: 'Préstamo #1' })).toBeInTheDocument();
  });
});
