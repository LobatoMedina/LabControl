import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from '../components/layout/Layout';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { InicioPage } from '../pages/InicioPage';
import { PerfilPage } from '../pages/PerfilPage';
import { UsuariosAdminPage } from '../pages/UsuariosAdminPage';
import { NoAutorizadoPage } from '../pages/NoAutorizadoPage';
import { RutaProtegida } from './RutaProtegida';

/** Mapa de rutas de la aplicación. Las rutas protegidas comparten el `Layout` con la navegación. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/registro" element={<RegisterPage />} />
      <Route path="/no-autorizado" element={<NoAutorizadoPage />} />

      <Route
        element={
          <RutaProtegida>
            <Layout />
          </RutaProtegida>
        }
      >
        <Route path="/inicio" element={<InicioPage />} />
        <Route path="/perfil" element={<PerfilPage />} />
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
