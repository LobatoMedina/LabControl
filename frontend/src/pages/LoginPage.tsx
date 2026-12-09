import { Link, Navigate } from 'react-router-dom';
import { LoginForm } from '../components/auth/LoginForm';
import { useAuth } from '../hooks/useAuth';

export function LoginPage() {
  const { usuario } = useAuth();
  if (usuario) {
    return <Navigate to="/inicio" replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="tarjeta w-full max-w-md">
        <p className="font-display text-2xl text-primario">UniHelp</p>
        <h1 className="mt-2 text-3xl">Iniciar sesión</h1>
        <p className="mb-6 mt-1 text-sm text-silenciado">
          Usa tu correo institucional para reservar y gestionar recursos de laboratorio.
        </p>
        <LoginForm />
        <p className="mt-6 text-sm text-silenciado">
          ¿No tienes cuenta?{' '}
          <Link to="/registro" className="font-semibold text-primario underline">
            Regístrate
          </Link>
        </p>
      </div>
    </div>
  );
}
