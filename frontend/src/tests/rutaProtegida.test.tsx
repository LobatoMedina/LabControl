import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthContext } from '../contexts/AuthContext';
import { RutaProtegida } from '../routes/RutaProtegida';
import { crearPerfil, proveedorSesion } from './fabricas';

function renderizarEn(ruta: string, usuario: ReturnType<typeof crearPerfil> | null, cargando = false) {
  return render(
    <AuthContext.Provider value={proveedorSesion(usuario, cargando)}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/login" element={<p>Pantalla de login</p>} />
          <Route path="/no-autorizado" element={<p>Sin acceso</p>} />
          <Route
            path="/admin/usuarios"
            element={
              <RutaProtegida roles={['ADMINISTRADOR']}>
                <p>Contenido de administración</p>
              </RutaProtegida>
            }
          />
          <Route
            path="/prestamos/solicitar"
            element={
              <RutaProtegida roles={['ESTUDIANTE', 'DOCENTE']} estricto>
                <p>Contenido de solicitud</p>
              </RutaProtegida>
            }
          />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

describe('RutaProtegida', () => {
  it('sin sesión redirige a /login', () => {
    renderizarEn('/admin/usuarios', null);

    expect(screen.getByText('Pantalla de login')).toBeInTheDocument();
    expect(screen.queryByText('Contenido de administración')).not.toBeInTheDocument();
  });

  it('un Estudiante no puede entrar en /admin/usuarios (redirige a /no-autorizado)', () => {
    renderizarEn('/admin/usuarios', crearPerfil({ roles: ['ESTUDIANTE'] }));

    expect(screen.getByText('Sin acceso')).toBeInTheDocument();
    expect(screen.queryByText('Contenido de administración')).not.toBeInTheDocument();
  });

  it('un Administrador ve la ruta de administración', () => {
    renderizarEn('/admin/usuarios', crearPerfil({ roles: ['ADMINISTRADOR'] }));

    expect(screen.getByText('Contenido de administración')).toBeInTheDocument();
  });

  it('una ruta estricta deja pasar a un Estudiante o Docente', () => {
    renderizarEn('/prestamos/solicitar', crearPerfil({ roles: ['DOCENTE'] }));

    expect(screen.getByText('Contenido de solicitud')).toBeInTheDocument();
  });

  it('una ruta estricta no deja pasar al Administrador (no solicita préstamos)', () => {
    renderizarEn('/prestamos/solicitar', crearPerfil({ roles: ['ADMINISTRADOR'] }));

    expect(screen.getByText('Sin acceso')).toBeInTheDocument();
    expect(screen.queryByText('Contenido de solicitud')).not.toBeInTheDocument();
  });

  it('mientras se recupera la sesión muestra un estado de carga, sin redirigir', () => {
    renderizarEn('/admin/usuarios', null, true);

    expect(screen.getByRole('status')).toHaveTextContent('Cargando');
    expect(screen.queryByText('Pantalla de login')).not.toBeInTheDocument();
  });
});
