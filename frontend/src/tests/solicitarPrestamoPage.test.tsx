import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { crearPrestamo } from '../api/prestamos.api';
import { obtenerRecurso } from '../api/recursos.api';
import { AuthContext } from '../contexts/AuthContext';
import { SolicitudProvider } from '../contexts/SolicitudContext';
import { SolicitarPrestamoPage } from '../pages/SolicitarPrestamoPage';
import type { PerfilUsuario, Recurso } from '../types/api';
import { armarPrestamo, crearPerfil, crearRecurso, errorApi, proveedorSesion } from './fabricas';

vi.mock('../api/prestamos.api', () => ({ crearPrestamo: vi.fn(), listarMisPrestamos: vi.fn() }));
vi.mock('../api/recursos.api', () => ({ listarRecursos: vi.fn(), obtenerRecurso: vi.fn() }));

const laptop = crearRecurso();
const proyector = crearRecurso({ id: 2, codigoInterno: 'COMP-PRO-001', nombre: 'Proyector' });
const FECHA_LOCAL = '2031-03-10T10:00';
const FECHA_ISO = new Date(FECHA_LOCAL).toISOString();

/** El backend sería la fuente de verdad del estado: aquí se responde con la versión "fresca". */
let estadoActual: Record<number, Recurso>;

function renderizar(inicial: Recurso[], usuario: PerfilUsuario = crearPerfil()) {
  return render(
    <AuthContext.Provider value={proveedorSesion(usuario)}>
      <MemoryRouter>
        <SolicitudProvider inicial={inicial}>
          <SolicitarPrestamoPage />
        </SolicitudProvider>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

/** Espera a que termine la comprobación inicial de disponibilidad. */
async function esperarFormulario() {
  const boton = await screen.findByRole('button', { name: 'Revisar solicitud' });
  await waitFor(() => expect(boton).toBeEnabled());
  return boton;
}

function escribirFecha(valor: string) {
  fireEvent.change(screen.getByLabelText('Fecha y hora de devolución'), { target: { value: valor } });
}

describe('SolicitarPrestamoPage', () => {
  beforeEach(() => {
    estadoActual = { 1: laptop, 2: proyector };
    vi.mocked(obtenerRecurso).mockReset();
    vi.mocked(obtenerRecurso).mockImplementation(async (id) => estadoActual[id]);
    vi.mocked(crearPrestamo).mockReset();
    vi.mocked(crearPrestamo).mockResolvedValue(armarPrestamo({ id: 7 }));
  });

  it('sin recursos elegidos invita a ir al catálogo', () => {
    renderizar([]);

    expect(screen.getByText('Aún no has elegido ningún recurso.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir al catálogo' })).toHaveAttribute('href', '/catalogo');
  });

  it('solicita un recurso: muestra el resumen y envía la fecha en ISO con zona', async () => {
    renderizar([laptop]);
    await esperarFormulario();

    escribirFecha(FECHA_LOCAL);
    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }));

    expect(screen.getByRole('heading', { name: 'Resumen de la solicitud' })).toBeInTheDocument();
    expect(crearPrestamo).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar solicitud' }));

    expect(await screen.findByText(/Solicitud #7 enviada/)).toBeInTheDocument();
    expect(crearPrestamo).toHaveBeenCalledWith({
      recursos: [1],
      fechaDevolucionEsperada: FECHA_ISO,
    });
    expect(screen.getByRole('link', { name: 'Ver mis préstamos' })).toHaveAttribute('href', '/mis-prestamos');
  });

  it('solicita varios recursos en una sola solicitud, con propósito', async () => {
    renderizar([laptop, proyector]);
    await esperarFormulario();

    expect(screen.getByText('Recursos seleccionados (2)')).toBeInTheDocument();
    escribirFecha(FECHA_LOCAL);
    fireEvent.change(screen.getByLabelText('Propósito (opcional)'), {
      target: { value: '  Práctica de redes  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar solicitud' }));

    await screen.findByText(/Solicitud #7 enviada/);
    expect(crearPrestamo).toHaveBeenCalledWith({
      recursos: [1, 2],
      fechaDevolucionEsperada: FECHA_ISO,
      proposito: 'Práctica de redes',
    });
  });

  it('exige la fecha de devolución', async () => {
    renderizar([laptop]);
    await esperarFormulario();

    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }));

    expect(screen.getByText('Indica la fecha y hora de devolución.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Resumen de la solicitud' })).not.toBeInTheDocument();
  });

  it('rechaza una fecha de devolución pasada', async () => {
    renderizar([laptop]);
    await esperarFormulario();

    escribirFecha('2020-01-01T10:00');
    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }));

    expect(
      screen.getByText('La fecha de devolución debe ser posterior a este momento.'),
    ).toBeInTheDocument();
    expect(crearPrestamo).not.toHaveBeenCalled();
  });

  it('"Volver a editar" conserva lo escrito', async () => {
    renderizar([laptop]);
    await esperarFormulario();
    escribirFecha(FECHA_LOCAL);
    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }));

    fireEvent.click(screen.getByRole('button', { name: 'Volver a editar' }));

    expect(screen.getByLabelText('Fecha y hora de devolución')).toHaveValue(FECHA_LOCAL);
  });

  it('no deja continuar si un recurso dejó de estar disponible mientras tanto', async () => {
    estadoActual[2] = { ...proyector, estado: 'PRESTADO' };
    renderizar([laptop, proyector]);

    expect(await screen.findByText('Ya no está disponible. Quítalo para continuar.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revisar solicitud' })).toBeDisabled();

    // Al quitarlo, la solicitud vuelve a ser válida.
    fireEvent.click(screen.getByRole('button', { name: 'Quitar Proyector' }));
    expect(screen.getByRole('button', { name: 'Revisar solicitud' })).toBeEnabled();
  });

  it('si el servidor dice que un recurso ya no está disponible, vuelve a la edición y lo marca', async () => {
    vi.mocked(crearPrestamo).mockRejectedValue(
      errorApi(
        400,
        'El recurso "Proyector" no está disponible.',
        'PRESTAMO_RECURSO_NO_DISPONIBLE',
      ),
    );
    renderizar([laptop, proyector]);
    await esperarFormulario();
    escribirFecha(FECHA_LOCAL);
    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }));

    // Entre la comprobación inicial y la confirmación, otra persona se llevó el proyector.
    estadoActual[2] = { ...proyector, estado: 'PRESTADO' };
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar solicitud' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('El recurso "Proyector" no está disponible.');
    expect(await screen.findByText('Ya no está disponible. Quítalo para continuar.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Resumen de la solicitud' })).not.toBeInTheDocument();
    expect(screen.queryByText(/enviada/)).not.toBeInTheDocument();
  });

  it('muestra otros errores del servidor sin salir del resumen', async () => {
    vi.mocked(crearPrestamo).mockRejectedValue(
      errorApi(400, 'Tiene préstamos vencidos sin devolver.', 'USUARIO_CON_PRESTAMOS_VENCIDOS'),
    );
    renderizar([laptop]);
    await esperarFormulario();
    escribirFecha(FECHA_LOCAL);
    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar solicitud' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Tiene préstamos vencidos sin devolver.');
    expect(screen.getByRole('button', { name: 'Confirmar solicitud' })).toBeEnabled();
  });

  it('con doble rol (Estudiante y Docente) obliga a elegir el rol y lo envía', async () => {
    renderizar([laptop], crearPerfil({ roles: ['ESTUDIANTE', 'DOCENTE'] }));
    await esperarFormulario();
    escribirFecha(FECHA_LOCAL);

    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }));
    expect(screen.getByText('Indica con qué rol haces la solicitud.')).toBeInTheDocument();
    expect(crearPrestamo).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Rol con el que solicitas'), {
      target: { value: 'DOCENTE' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Revisar solicitud' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar solicitud' }));

    await screen.findByText(/Solicitud #7 enviada/);
    expect(crearPrestamo).toHaveBeenCalledWith({
      recursos: [1],
      fechaDevolucionEsperada: FECHA_ISO,
      rolSolicitante: 'DOCENTE',
    });
  });

  it('con un solo rol no muestra el selector de rol', async () => {
    renderizar([laptop], crearPerfil({ roles: ['DOCENTE'] }));
    await esperarFormulario();

    expect(screen.queryByLabelText('Rol con el que solicitas')).not.toBeInTheDocument();
  });
});
