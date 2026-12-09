import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { listarUsuarios } from '../api/usuarios.api';
import { AuthContext } from '../contexts/AuthContext';
import { UsuariosAdminPage } from '../pages/UsuariosAdminPage';
import { crearPerfil, proveedorSesion } from './fabricas';

vi.mock('../api/usuarios.api', () => ({
  listarUsuarios: vi.fn(),
}));

const admin = crearPerfil({ id: 99, nombre: 'Root', apellido: 'Admin', roles: ['ADMINISTRADOR'] });
const ana = crearPerfil({ id: 1 });

function renderizar() {
  render(
    <AuthContext.Provider value={proveedorSesion(admin)}>
      <UsuariosAdminPage />
    </AuthContext.Provider>,
  );
}

describe('UsuariosAdminPage', () => {
  beforeEach(() => {
    vi.mocked(listarUsuarios).mockReset();
    vi.mocked(listarUsuarios).mockResolvedValue({
      data: [ana],
      meta: { pagina: 1, porPagina: 10, total: 1 },
    });
  });

  it('lista los usuarios que devuelve la API con su correo y sus roles', async () => {
    renderizar();

    expect(await screen.findByText('Ana Pérez')).toBeInTheDocument();
    expect(screen.getByText('ana@unihelp.edu')).toBeInTheDocument();
    // "Estudiante" también es una opción del filtro de rol: se busca solo dentro de la tabla.
    expect(within(screen.getByRole('table')).getByText('Estudiante')).toBeInTheDocument();
    expect(listarUsuarios).toHaveBeenCalledWith(
      expect.objectContaining({ pagina: 1, porPagina: 10 }),
    );
  });

  it('envía el filtro de estado al aplicar los filtros', async () => {
    renderizar();
    await screen.findByText('Ana Pérez');

    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'BLOQUEADO' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));

    expect(listarUsuarios).toHaveBeenLastCalledWith(
      expect.objectContaining({ estado: 'BLOQUEADO', pagina: 1 }),
    );
  });

  it('no permite cambiar el estado del propio administrador', async () => {
    vi.mocked(listarUsuarios).mockResolvedValueOnce({
      data: [admin],
      meta: { pagina: 1, porPagina: 10, total: 1 },
    });
    renderizar();

    const boton = await screen.findByRole('button', { name: 'Cambiar estado de Root Admin' });
    expect(boton).toBeDisabled();
  });
});
