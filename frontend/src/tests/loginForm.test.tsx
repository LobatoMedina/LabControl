import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { iniciarSesion } from '../api/auth.api';
import { LoginForm } from '../components/auth/LoginForm';
import { AuthContext } from '../contexts/AuthContext';
import { crearPerfil, errorApi, proveedorSesion } from './fabricas';

vi.mock('../api/auth.api', () => ({
  iniciarSesion: vi.fn(),
}));

function renderizar(sesion = proveedorSesion(null)) {
  render(
    <AuthContext.Provider value={sesion}>
      <MemoryRouter>
        <LoginForm />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return sesion;
}

function rellenar(correo: string, contrasena: string) {
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: correo } });
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: contrasena } });
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('LoginForm', () => {
  beforeEach(() => {
    vi.mocked(iniciarSesion).mockReset();
  });

  it('valida los campos antes de llamar a la API', () => {
    renderizar();

    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(screen.getByText('Escribe tu correo.')).toBeInTheDocument();
    expect(screen.getByText('Escribe tu contraseña.')).toBeInTheDocument();
    expect(iniciarSesion).not.toHaveBeenCalled();
  });

  it('muestra el error de credenciales inválidas que devuelve la API', async () => {
    vi.mocked(iniciarSesion).mockRejectedValueOnce(
      errorApi(401, 'Correo o contraseña incorrectos.', 'CREDENCIALES_INVALIDAS'),
    );
    renderizar();

    rellenar('ana@unihelp.edu', 'clave-incorrecta1');

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos.');
  });

  it('guarda la sesión cuando el login es correcto', async () => {
    const perfil = crearPerfil();
    vi.mocked(iniciarSesion).mockResolvedValueOnce({ token: 'jwt-prueba', usuario: perfil });
    const sesion = renderizar();

    rellenar('ana@unihelp.edu', 'UniHelp2026!');

    await waitFor(() => expect(sesion.iniciarSesion).toHaveBeenCalledWith('jwt-prueba', perfil));
    expect(iniciarSesion).toHaveBeenCalledWith({
      correo: 'ana@unihelp.edu',
      contrasena: 'UniHelp2026!',
    });
  });
});
