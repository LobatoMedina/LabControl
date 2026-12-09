import { Link, Navigate } from 'react-router-dom';
import { RegisterForm } from '../components/auth/RegisterForm';
import { useAuth } from '../hooks/useAuth';

export function RegisterPage() {
  const { usuario } = useAuth();
  if (usuario) {
    return <Navigate to="/inicio" replace />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="tarjeta w-full max-w-2xl">
        <p className="font-display text-2xl text-primario">UniHelp</p>
        <h1 className="mb-1 mt-2 text-3xl">Crear cuenta</h1>
        <p className="mb-6 text-sm text-silenciado">
          La cuenta nueva tiene el rol de estudiante. Otros roles los asigna el administrador.
        </p>
        <RegisterForm />
        <p className="mt-6 text-sm text-silenciado">
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="font-semibold text-primario underline">
            Inicia sesión
          </Link>
        </p>
      </div>
    </div>
  );
}
