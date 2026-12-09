import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useSolicitud } from '../../hooks/useSolicitud';
import { Boton } from '../comun/Boton';
import { nombreCompleto, puedeSolicitar, tieneAlgunRol } from '../../utils/roles';

interface EnlaceNavegacion {
  to: string;
  texto: string;
}

/** Cabecera con navegación y cuerpo de las rutas protegidas. */
export function Layout() {
  const { usuario, cerrarSesion } = useAuth();
  const { recursos } = useSolicitud();
  const navigate = useNavigate();

  const enlaces: EnlaceNavegacion[] = [
    { to: '/inicio', texto: 'Inicio' },
    { to: '/catalogo', texto: 'Catálogo' },
  ];
  if (puedeSolicitar(usuario)) {
    enlaces.push({ to: '/mis-prestamos', texto: 'Mis préstamos' });
    if (recursos.length > 0) {
      enlaces.push({ to: '/prestamos/solicitar', texto: `Mi solicitud (${recursos.length})` });
    }
  }
  if (tieneAlgunRol(usuario, ['ENCARGADO_LAB'])) {
    enlaces.push(
      { to: '/encargado/solicitudes', texto: 'Solicitudes' },
      { to: '/encargado/devoluciones', texto: 'Devoluciones' },
      { to: '/encargado/recursos', texto: 'Inventario' },
    );
  }
  if (tieneAlgunRol(usuario, ['ENCARGADO_LAB', 'AUDITOR'])) {
    enlaces.push({ to: '/reportes', texto: 'Reportes' });
  }
  enlaces.push({ to: '/perfil', texto: 'Mi perfil' });
  if (tieneAlgunRol(usuario, ['ADMINISTRADOR'])) {
    enlaces.push({ to: '/admin/usuarios', texto: 'Usuarios' });
  }

  function salir() {
    cerrarSesion();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-md focus:bg-superficie focus:px-3 focus:py-2"
      >
        Saltar al contenido
      </a>
      <header className="border-b border-borde bg-superficie">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <span className="font-display text-xl text-primario">UniHelp</span>
          <nav aria-label="Principal">
            <ul className="flex flex-wrap gap-2">
              {enlaces.map((enlace) => (
                <li key={enlace.to}>
                  <NavLink
                    to={enlace.to}
                    className={({ isActive }) =>
                      `rounded-md px-3 py-2 text-sm font-medium transition ${
                        isActive
                          ? 'bg-primario text-white'
                          : 'text-tinta hover:bg-papel-oscuro'
                      }`
                    }
                  >
                    {enlace.texto}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-3 text-sm">
            {usuario && <span className="text-silenciado">{nombreCompleto(usuario)}</span>}
            <Boton variante="secundario" onClick={salir}>
              Cerrar sesión
            </Boton>
          </div>
        </div>
      </header>
      <main id="contenido" className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
