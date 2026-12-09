import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import type { RolCodigo } from '../types/api';
import { tieneAlgunRol } from '../utils/roles';
import { Cargando } from '../components/comun/Cargando';

interface RutaProtegidaProps {
  /** Si se indica, hace falta alguno de estos roles (el ADMINISTRADOR pasa siempre). */
  roles?: RolCodigo[];
  children: ReactNode;
}

/** Sin sesión → /login. Sin el rol necesario → /no-autorizado (403 en la interfaz). */
export function RutaProtegida({ roles, children }: RutaProtegidaProps) {
  const { usuario, cargando } = useAuth();
  const ubicacion = useLocation();

  if (cargando) {
    return <Cargando />;
  }
  if (!usuario) {
    return <Navigate to="/login" replace state={{ desde: ubicacion.pathname }} />;
  }
  if (roles && !tieneAlgunRol(usuario, roles)) {
    return <Navigate to="/no-autorizado" replace />;
  }
  return <>{children}</>;
}
