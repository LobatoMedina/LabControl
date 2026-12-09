import { Link } from 'react-router-dom';

/** Destino de RutaProtegida cuando el usuario no tiene el rol necesario (403 en la interfaz). */
export function NoAutorizadoPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="tarjeta max-w-md text-center">
        <h1 className="text-3xl">No tienes acceso a esta página</h1>
        <p className="mt-3 text-silenciado">
          Tu rol no permite ver este contenido. Si crees que es un error, consulta con el
          administrador del sistema.
        </p>
        <Link to="/inicio" className="btn-primario mt-6">
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
