import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listarLaboratoriosActivos } from '../api/catalogos.api';
import { aprobarPrestamo, listarPrestamosGestion, rechazarPrestamo } from '../api/prestamos.api';
import { AuthContext } from '../contexts/AuthContext';
import { SolicitudesPendientesPage } from '../pages/SolicitudesPendientesPage';
import type { PerfilUsuario } from '../types/api';
import { armarPrestamo, crearLaboratorio, crearPerfil, errorApi, proveedorSesion } from './fabricas';

vi.mock('../api/prestamos.api', () => ({
  listarPrestamosGestion: vi.fn(),
  aprobarPrestamo: vi.fn(),
  rechazarPrestamo: vi.fn(),
}));
vi.mock('../api/catalogos.api', () => ({ listarLaboratoriosActivos: vi.fn() }));

const LAB_ELECTRONICA = { id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' };

const pendienteLab1 = armarPrestamo({ id: 1, proposito: 'Práctica de redes' });
const otraLab1 = armarPrestamo({ id: 3, solicitanteId: 4, solicitante: { id: 4, nombre: 'Marta', apellido: 'Ruiz', correo: 'marta@unihelp.edu' } });
const pendienteLab2 = armarPrestamo({
  id: 2,
  laboratorioId: 2,
  laboratorio: LAB_ELECTRONICA,
  solicitanteId: 5,
  solicitante: { id: 5, nombre: 'Luis', apellido: 'Gómez', correo: 'luis@unihelp.edu' },
});

/** Encargado del laboratorio 1 (Computación). */
const encargadoLab1 = crearPerfil({ id: 20, nombre: 'Elena', roles: ['ENCARGADO_LAB'], laboratorios: [1] });

function renderizar(usuario: PerfilUsuario = encargadoLab1) {
  return render(
    <AuthContext.Provider value={proveedorSesion(usuario)}>
      <MemoryRouter>
        <SolicitudesPendientesPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function listaDe(...prestamos: ReturnType<typeof armarPrestamo>[]) {
  return { data: prestamos, meta: { pagina: 1, porPagina: 10, total: prestamos.length } };
}

describe('SolicitudesPendientesPage (I9.01)', () => {
  beforeEach(() => {
    vi.mocked(listarPrestamosGestion).mockReset();
    vi.mocked(aprobarPrestamo).mockReset();
    vi.mocked(rechazarPrestamo).mockReset();
    vi.mocked(listarPrestamosGestion).mockResolvedValue(listaDe(pendienteLab1, otraLab1));
    vi.mocked(listarLaboratoriosActivos).mockResolvedValue([
      crearLaboratorio(),
      crearLaboratorio({ id: 2, codigo: 'LAB-ELEC', nombre: 'Electrónica' }),
    ]);
  });

  it('pide solo las solicitudes PENDIENTES y no usa "propios"', async () => {
    renderizar();
    await screen.findByRole('article', { name: 'Solicitud #1' });

    expect(listarPrestamosGestion).toHaveBeenCalledWith(
      expect.objectContaining({ estado: 'PENDIENTE', pagina: 1, porPagina: 10 }),
    );
    expect(vi.mocked(listarPrestamosGestion).mock.calls[0][0]).not.toHaveProperty('propios');
  });

  it('cada fila muestra solicitante, recursos, fecha solicitada y los botones de acción', async () => {
    renderizar();

    const fila = within(await screen.findByRole('article', { name: 'Solicitud #1' }));
    expect(fila.getByText(/Ana Pérez/)).toBeInTheDocument();
    expect(fila.getByText(/ana@unihelp.edu/)).toBeInTheDocument();
    expect(fila.getByText('Laptop Dell')).toBeInTheDocument();
    expect(fila.getByText('Solicitado el')).toBeInTheDocument();
    expect(fila.getByText('Pendiente')).toBeInTheDocument();
    expect(fila.getByRole('button', { name: 'Aprobar solicitud #1' })).toBeEnabled();
    expect(fila.getByRole('button', { name: 'Rechazar solicitud #1' })).toBeEnabled();
  });

  it('un Encargado del laboratorio A no ve solicitudes del laboratorio B', async () => {
    // Aunque la API devolviera una solicitud ajena, la interfaz la descarta.
    vi.mocked(listarPrestamosGestion).mockResolvedValue(listaDe(pendienteLab1, pendienteLab2));
    renderizar();

    expect(await screen.findByRole('article', { name: 'Solicitud #1' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Solicitud #2' })).not.toBeInTheDocument();
    expect(await screen.findByRole('option', { name: 'Computación' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Electrónica' })).not.toBeInTheDocument();
  });

  it('el Administrador ve las solicitudes y los laboratorios de todos', async () => {
    vi.mocked(listarPrestamosGestion).mockResolvedValue(listaDe(pendienteLab1, pendienteLab2));
    renderizar(crearPerfil({ id: 30, roles: ['ADMINISTRADOR'] }));

    expect(await screen.findByRole('article', { name: 'Solicitud #1' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Solicitud #2' })).toBeInTheDocument();
    expect(await screen.findByRole('option', { name: 'Electrónica' })).toBeInTheDocument();
  });

  it('filtra por laboratorio y vuelve a la primera página', async () => {
    renderizar(crearPerfil({ id: 20, roles: ['ENCARGADO_LAB'], laboratorios: [1, 2] }));
    await screen.findByRole('article', { name: 'Solicitud #1' });
    await screen.findByRole('option', { name: 'Electrónica' });

    fireEvent.change(screen.getByLabelText('Laboratorio'), { target: { value: '2' } });

    await waitFor(() =>
      expect(listarPrestamosGestion).toHaveBeenLastCalledWith(
        expect.objectContaining({ laboratorioId: 2, estado: 'PENDIENTE', pagina: 1 }),
      ),
    );
  });

  it('muestra los detalles de una solicitud bajo demanda', async () => {
    renderizar();
    const boton = await screen.findByRole('button', { name: 'Ver detalles de la solicitud #1' });
    expect(boton).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Práctica de redes')).not.toBeInTheDocument();

    fireEvent.click(boton);

    expect(screen.getByText('Práctica de redes')).toBeInTheDocument();
    expect(screen.getByText('Recursos solicitados')).toBeInTheDocument();
    expect(screen.getByText('(COMP-LAP-001)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ocultar detalles de la solicitud #1' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('sin solicitudes muestra un estado vacío', async () => {
    vi.mocked(listarPrestamosGestion).mockResolvedValue(listaDe());
    renderizar();

    expect(await screen.findByText(/No hay solicitudes pendientes/)).toBeInTheDocument();
  });

  it('muestra el error de la API y permite reintentar', async () => {
    vi.mocked(listarPrestamosGestion).mockRejectedValueOnce(errorApi(500, 'No se pudo consultar.'));
    renderizar();

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo consultar.');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('article', { name: 'Solicitud #1' })).toBeInTheDocument();
  });
});

describe('Aprobar y rechazar solicitudes (I9.02)', () => {
  beforeEach(() => {
    vi.mocked(listarPrestamosGestion).mockReset();
    vi.mocked(aprobarPrestamo).mockReset();
    vi.mocked(rechazarPrestamo).mockReset();
    vi.mocked(listarPrestamosGestion).mockResolvedValue(listaDe(pendienteLab1, otraLab1));
    vi.mocked(listarLaboratoriosActivos).mockResolvedValue([crearLaboratorio()]);
  });

  it('aprobar llama a la API, quita la solicitud de la bandeja y avisa del nuevo estado', async () => {
    vi.mocked(aprobarPrestamo).mockResolvedValue({ ...pendienteLab1, estado: 'ACTIVO' });
    renderizar();

    fireEvent.click(await screen.findByRole('button', { name: 'Aprobar solicitud #1' }));

    expect(await screen.findByText(/Solicitud #1 aprobada/)).toHaveTextContent('Prestado');
    expect(aprobarPrestamo).toHaveBeenCalledWith(1);
    expect(screen.queryByRole('article', { name: 'Solicitud #1' })).not.toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Solicitud #3' })).toBeInTheDocument();
  });

  it('muestra tal cual el error del backend al aprobar y conserva la solicitud', async () => {
    vi.mocked(aprobarPrestamo).mockRejectedValue(
      errorApi(409, 'El recurso ya no está disponible.', 'RECURSO_YA_NO_DISPONIBLE'),
    );
    renderizar();

    fireEvent.click(await screen.findByRole('button', { name: 'Aprobar solicitud #1' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('El recurso ya no está disponible.');
    expect(screen.getByRole('article', { name: 'Solicitud #1' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aprobar solicitud #1' })).toBeEnabled();
  });

  it('rechazar abre un diálogo con el campo de motivo', async () => {
    renderizar();

    fireEvent.click(await screen.findByRole('button', { name: 'Rechazar solicitud #1' }));

    const dialogo = within(screen.getByRole('dialog', { name: 'Rechazar la solicitud #1' }));
    expect(dialogo.getByLabelText('Motivo del rechazo')).toBeInTheDocument();
  });

  it('rechazar sin motivo bloquea el envío y muestra el error', async () => {
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: 'Rechazar solicitud #1' }));

    fireEvent.change(screen.getByLabelText('Motivo del rechazo'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar rechazo' }));

    expect(await screen.findByText('Escribe el motivo del rechazo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Motivo del rechazo')).toHaveAttribute('aria-invalid', 'true');
    expect(rechazarPrestamo).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('rechazar con motivo lo envía recortado, cierra el diálogo y quita la solicitud', async () => {
    vi.mocked(rechazarPrestamo).mockResolvedValue({
      ...pendienteLab1,
      estado: 'RECHAZADO',
      motivoRechazo: 'Reservado para un examen.',
    });
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: 'Rechazar solicitud #1' }));

    fireEvent.change(screen.getByLabelText('Motivo del rechazo'), {
      target: { value: '  Reservado para un examen.  ' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar rechazo' }));

    expect(await screen.findByText(/Solicitud #1 rechazada/)).toBeInTheDocument();
    expect(rechazarPrestamo).toHaveBeenCalledWith(1, 'Reservado para un examen.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Solicitud #1' })).not.toBeInTheDocument();
  });

  it('si el rechazo falla, el diálogo sigue abierto con el error del servidor', async () => {
    vi.mocked(rechazarPrestamo).mockRejectedValue(
      errorApi(403, 'El laboratorio no está a tu cargo.', 'LABORATORIO_FUERA_DE_ALCANCE'),
    );
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: 'Rechazar solicitud #1' }));

    fireEvent.change(screen.getByLabelText('Motivo del rechazo'), { target: { value: 'No hay stock' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar rechazo' }));

    const dialogo = within(screen.getByRole('dialog'));
    expect(await dialogo.findByRole('alert')).toHaveTextContent('El laboratorio no está a tu cargo.');
    expect(screen.getByRole('article', { name: 'Solicitud #1' })).toBeInTheDocument();
  });

  it('cancelar el diálogo no rechaza nada', async () => {
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: 'Rechazar solicitud #1' }));

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(rechazarPrestamo).not.toHaveBeenCalled();
  });

  it('no permite aprobar ni rechazar la propia solicitud', async () => {
    const propia = armarPrestamo({ id: 9, solicitanteId: 20 });
    vi.mocked(listarPrestamosGestion).mockResolvedValue(listaDe(propia));
    renderizar();

    const fila = within(await screen.findByRole('article', { name: 'Solicitud #9' }));
    expect(fila.getByText('No puedes aprobar ni rechazar tu propia solicitud.')).toBeInTheDocument();
    expect(fila.getByRole('button', { name: 'Aprobar solicitud #9' })).toBeDisabled();
    expect(fila.getByRole('button', { name: 'Rechazar solicitud #9' })).toBeDisabled();
  });
});
