import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  ETIQUETAS_ESTADO,
  ETIQUETAS_ROL,
  nombreCompleto,
  puedeSolicitar,
  tieneAlgunRol,
} from '../utils/roles';

export function InicioPage() {
  const { usuario } = useAuth();
  if (!usuario) {
    return null;
  }

  return (
    <section className="grid gap-6 md:grid-cols-2">
      <div className="tarjeta md:col-span-2">
        <h1 className="text-3xl">Hola, {nombreCompleto(usuario)}</h1>
        <p className="mt-2 text-silenciado">
          Tu cuenta está <strong className="text-tinta">{ETIQUETAS_ESTADO[usuario.estado]}</strong>.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2" aria-label="Tus roles">
          {usuario.roles.map((rol) => (
            <li
              key={rol}
              className="rounded-full border border-borde bg-papel px-3 py-1 text-sm text-tinta"
            >
              {ETIQUETAS_ROL[rol]}
            </li>
          ))}
        </ul>
      </div>

      <Link to="/catalogo" className="tarjeta block transition hover:border-primario">
        <h2 className="text-xl">Catálogo de recursos</h2>
        <p className="mt-2 text-sm text-silenciado">
          Consulta los equipos de los laboratorios y su disponibilidad.
        </p>
      </Link>

      {puedeSolicitar(usuario) && (
        <Link to="/mis-prestamos" className="tarjeta block transition hover:border-primario">
          <h2 className="text-xl">Mis préstamos</h2>
          <p className="mt-2 text-sm text-silenciado">
            Revisa el estado de tus solicitudes y devoluciones.
          </p>
        </Link>
      )}

      {tieneAlgunRol(usuario, ['ENCARGADO_LAB']) && (
        <>
          <Link
            to="/encargado/solicitudes"
            className="tarjeta block transition hover:border-primario"
          >
            <h2 className="text-xl">Solicitudes pendientes</h2>
            <p className="mt-2 text-sm text-silenciado">
              Aprueba o rechaza las solicitudes de préstamo de tus laboratorios.
            </p>
          </Link>
          <Link
            to="/encargado/devoluciones"
            className="tarjeta block transition hover:border-primario"
          >
            <h2 className="text-xl">Devoluciones</h2>
            <p className="mt-2 text-sm text-silenciado">
              Registra el estado de los recursos que te devuelven.
            </p>
          </Link>
          <Link to="/encargado/recursos" className="tarjeta block transition hover:border-primario">
            <h2 className="text-xl">Inventario del laboratorio</h2>
            <p className="mt-2 text-sm text-silenciado">
              Da de alta, edita y da de baja los recursos de tus laboratorios.
            </p>
          </Link>
        </>
      )}

      {tieneAlgunRol(usuario, ['ENCARGADO_LAB', 'AUDITOR']) && (
        <Link to="/reportes" className="tarjeta block transition hover:border-primario">
          <h2 className="text-xl">Reportes</h2>
          <p className="mt-2 text-sm text-silenciado">
            Consulta y exporta el inventario, los préstamos y los vencidos.
          </p>
        </Link>
      )}

      <Link to="/perfil" className="tarjeta block transition hover:border-primario">
        <h2 className="text-xl">Mi perfil</h2>
        <p className="mt-2 text-sm text-silenciado">Consulta y actualiza tus datos personales.</p>
      </Link>

      {tieneAlgunRol(usuario, ['ADMINISTRADOR']) && (
        <Link to="/admin/usuarios" className="tarjeta block transition hover:border-primario">
          <h2 className="text-xl">Usuarios y roles</h2>
          <p className="mt-2 text-sm text-silenciado">
            Crea cuentas, asigna roles y activa o bloquea usuarios.
          </p>
        </Link>
      )}
    </section>
  );
}
