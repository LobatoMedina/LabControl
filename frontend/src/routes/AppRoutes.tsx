import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from '../components/layout/Layout';
import { SolicitudProvider } from '../contexts/SolicitudContext';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { InicioPage } from '../pages/InicioPage';
import { PerfilPage } from '../pages/PerfilPage';
import { UsuariosAdminPage } from '../pages/UsuariosAdminPage';
import { CatalogoPage } from '../pages/CatalogoPage';
import { SolicitarPrestamoPage } from '../pages/SolicitarPrestamoPage';
import { MisPrestamosPage } from '../pages/MisPrestamosPage';
import { SolicitudesPendientesPage } from '../pages/SolicitudesPendientesPage';
import { DevolucionesPage } from '../pages/DevolucionesPage';
import { RecursosLabPage } from '../pages/RecursosLabPage';
import { ReportesPage } from '../pages/ReportesPage';
import { NoAutorizadoPage } from '../pages/NoAutorizadoPage';
import { ROLES_SOLICITANTES } from '../utils/roles';
import { RutaProtegida } from './RutaProtegida';

/**
 * Mapa de rutas de la aplicación. Las rutas protegidas comparten el `Layout` con la navegación y el
 * `SolicitudProvider` (la selección del catálogo se pierde al cerrar sesión).
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/registro" element={<RegisterPage />} />
      <Route path="/no-autorizado" element={<NoAutorizadoPage />} />

      <Route
        element={
          <RutaProtegida>
            <SolicitudProvider>
              <Layout />
            </SolicitudProvider>
          </RutaProtegida>
        }
      >
        <Route path="/inicio" element={<InicioPage />} />
        <Route path="/perfil" element={<PerfilPage />} />
        <Route path="/catalogo" element={<CatalogoPage />} />
        {/* checkRoleEstricto en el backend: el ADMINISTRADOR no solicita préstamos. */}
        <Route
          path="/prestamos/solicitar"
          element={
            <RutaProtegida roles={ROLES_SOLICITANTES} estricto>
              <SolicitarPrestamoPage />
            </RutaProtegida>
          }
        />
        <Route
          path="/mis-prestamos"
          element={
            <RutaProtegida roles={ROLES_SOLICITANTES} estricto>
              <MisPrestamosPage />
            </RutaProtegida>
          }
        />
        {/* El ADMINISTRADOR también gestiona préstamos (checkRole no estricto), así que pasa. */}
        <Route
          path="/encargado/solicitudes"
          element={
            <RutaProtegida roles={['ENCARGADO_LAB']}>
              <SolicitudesPendientesPage />
            </RutaProtegida>
          }
        />
        <Route
          path="/encargado/devoluciones"
          element={
            <RutaProtegida roles={['ENCARGADO_LAB']}>
              <DevolucionesPage />
            </RutaProtegida>
          }
        />
        {/* J10.01: el backend deja escribir recursos al ENCARGADO_LAB de ese laboratorio y al ADMINISTRADOR. */}
        <Route
          path="/encargado/recursos"
          element={
            <RutaProtegida roles={['ENCARGADO_LAB']}>
              <RecursosLabPage />
            </RutaProtegida>
          }
        />
        {/* J10.02: /api/reportes admite ENCARGADO_LAB y AUDITOR (el ADMINISTRADOR pasa por checkRole). */}
        <Route
          path="/reportes"
          element={
            <RutaProtegida roles={['ENCARGADO_LAB', 'AUDITOR']}>
              <ReportesPage />
            </RutaProtegida>
          }
        />
        <Route
          path="/admin/usuarios"
          element={
            <RutaProtegida roles={['ADMINISTRADOR']}>
              <UsuariosAdminPage />
            </RutaProtegida>
          }
        />
      </Route>

      <Route path="/" element={<Navigate to="/inicio" replace />} />
      <Route path="*" element={<Navigate to="/inicio" replace />} />
    </Routes>
  );
}
