import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Layout } from '../components/layout/Layout';
import { AuthContext } from '../contexts/AuthContext';
import { SolicitudProvider } from '../contexts/SolicitudContext';
import { InicioPage } from '../pages/InicioPage';
import type { PerfilUsuario } from '../types/api';
import { crearPerfil, proveedorSesion } from './fabricas';

function renderizar(usuario: PerfilUsuario) {
  return render(
    <AuthContext.Provider value={proveedorSesion(usuario)}>
      <MemoryRouter initialEntries={['/inicio']}>
        <SolicitudProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/inicio" element={<InicioPage />} />
            </Route>
          </Routes>
        </SolicitudProvider>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('navegación de la gestión de préstamos (Parte 9)', () => {
  it('el Encargado ve "Solicitudes" y "Devoluciones" en el menú y en el inicio', () => {
    renderizar(crearPerfil({ roles: ['ENCARGADO_LAB'], laboratorios: [1] }));

    const menu = within(screen.getByRole('navigation', { name: 'Principal' }));
    expect(menu.getByRole('link', { name: 'Solicitudes' })).toHaveAttribute('href', '/encargado/solicitudes');
    expect(menu.getByRole('link', { name: 'Devoluciones' })).toHaveAttribute('href', '/encargado/devoluciones');
    expect(screen.getByRole('link', { name: /Solicitudes pendientes/ })).toBeInTheDocument();
  });

  it('el Administrador también los ve, porque gestiona préstamos', () => {
    renderizar(crearPerfil({ roles: ['ADMINISTRADOR'] }));

    const menu = within(screen.getByRole('navigation', { name: 'Principal' }));
    expect(menu.getByRole('link', { name: 'Solicitudes' })).toBeInTheDocument();
    expect(menu.getByRole('link', { name: 'Devoluciones' })).toBeInTheDocument();
  });

  it('un Estudiante no ve los enlaces del Encargado', () => {
    renderizar(crearPerfil({ roles: ['ESTUDIANTE'] }));

    const menu = within(screen.getByRole('navigation', { name: 'Principal' }));
    expect(menu.queryByRole('link', { name: 'Solicitudes' })).not.toBeInTheDocument();
    expect(menu.queryByRole('link', { name: 'Devoluciones' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Solicitudes pendientes/ })).not.toBeInTheDocument();
  });
});
