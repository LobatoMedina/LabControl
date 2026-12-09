import { useEffect, useState } from 'react';
import { obtenerMiPerfil } from '../api/usuarios.api';
import { PerfilForm } from '../components/perfil/PerfilForm';
import { Alerta } from '../components/comun/Alerta';
import { Cargando } from '../components/comun/Cargando';
import { useAuth } from '../hooks/useAuth';
import type { PerfilUsuario } from '../types/api';
import { mensajeDeError } from '../utils/errores';
import { ROLES_EDITAN_PERFIL, ETIQUETAS_ROL, tieneAlgunRol } from '../utils/roles';

export function PerfilPage() {
  const { actualizarUsuario } = useAuth();
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // GET /api/usuarios/me al cargar la página (G7.03).
  useEffect(() => {
    let cancelado = false;
    obtenerMiPerfil()
      .then((datos) => {
        if (!cancelado) setPerfil(datos);
      })
      .catch((e: unknown) => {
        if (!cancelado) setError(mensajeDeError(e));
      })
      .finally(() => {
        if (!cancelado) setCargando(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  function alGuardar(actualizado: PerfilUsuario) {
    setPerfil(actualizado);
    actualizarUsuario(actualizado);
  }

  if (cargando) return <Cargando texto="Cargando tu perfil…" />;
  if (error) return <Alerta tipo="error">{error}</Alerta>;
  if (!perfil) return null;

  // El AUDITOR solo lee su perfil (matriz_actores.md §3).
  const puedeEditar = tieneAlgunRol(perfil, ROLES_EDITAN_PERFIL);

  return (
    <section className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl">Mi perfil</h1>
        <p className="mt-1 text-sm text-silenciado">
          Roles: {perfil.roles.map((rol) => ETIQUETAS_ROL[rol]).join(', ')}
        </p>
      </div>
      <div className="tarjeta">
        {puedeEditar ? (
          <PerfilForm perfil={perfil} onGuardado={alGuardar} />
        ) : (
          <>
            <Alerta tipo="aviso">Tu rol solo permite consultar el perfil.</Alerta>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-silenciado">Nombre</dt><dd>{perfil.nombre} {perfil.apellido}</dd></div>
              <div><dt className="text-silenciado">Correo</dt><dd>{perfil.correo}</dd></div>
              <div><dt className="text-silenciado">Teléfono</dt><dd>{perfil.telefono ?? 'Sin asignar'}</dd></div>
            </dl>
          </>
        )}
      </div>
    </section>
  );
}
