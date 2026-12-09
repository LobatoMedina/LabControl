import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import type { RolCodigo } from '../types/api';
import { tieneAlgunRol, tieneRolEstricto } from '../utils/roles';
import { Cargando } from '../components/comun/Cargando';

interface RutaProtegidaProps {
  /** Si se indica, hace falta alguno de estos roles (el ADMINISTRADOR pasa siempre, salvo `estricto`). */
  roles?: readonly RolCodigo[];
  /**
   * Espejo de `checkRoleEstricto`: el ADMINISTRADOR tampoco pasa sin tener uno de los `roles`.
   * Para pantallas que el backend reserva a ciertos roles, como solicitar préstamos.
   */
  estricto?: boolean;
  children: ReactNode;
}

/** Sin sesión → /login. Sin el rol necesario → /no-autorizado (403 en la interfaz). */
export function RutaProtegida({ roles, estricto = false, children }: RutaProtegidaProps) {
  const { usuario, cargando } = useAuth();
  const ubicacion = useLocation();

  if (cargando) {
    return <Cargando />;
  }
  if (!usuario) {
    return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  }
  if (roles) {
    const autorizado = estricto ? tieneRolEstricto(usuario, roles) : tieneAlgunRol(usuario, roles);
    if (!autorizado) {
      return <Navigate to="/no-autorizado" replace />;
    }
  }
  return <>{children}</>;
}
