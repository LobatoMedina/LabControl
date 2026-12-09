import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { listarUsuarios, type FiltrosUsuarios } from '../api/usuarios.api';
import { AsignarRolModal } from '../components/usuarios/AsignarRolModal';
import { CambiarEstadoModal } from '../components/usuarios/CambiarEstadoModal';
import { UsuarioFormModal } from '../components/usuarios/UsuarioFormModal';
import { UsuarioRow } from '../components/usuarios/UsuarioRow';
import { Alerta } from '../components/comun/Alerta';
import { Boton } from '../components/comun/Boton';
import { Cargando } from '../components/comun/Cargando';
import { Paginacion } from '../components/comun/Paginacion';
import { useAuth } from '../hooks/useAuth';
import type { EstadoUsuario, Paginacion as MetaPaginacion, PerfilUsuario, RolCodigo } from '../types/api';
import { mensajeDeError } from '../utils/errores';
import { ETIQUETAS_ESTADO, ETIQUETAS_ROL, TODOS_LOS_ROLES } from '../utils/roles';

const POR_PAGINA = 10;

type Modal =
  | { tipo: 'alta' }
  | { tipo: 'edicion'; usuario: PerfilUsuario }
  | { tipo: 'roles'; usuario: PerfilUsuario }
  | { tipo: 'estado'; usuario: PerfilUsuario }
  | null;

interface FiltrosFormulario {
  busqueda: string;
  estado: '' | EstadoUsuario;
  rol: '' | RolCodigo;
}

const FILTROS_VACIOS: FiltrosFormulario = { busqueda: '', estado: '', rol: '' };

/** Administración de usuarios y roles (G7.04). Solo el ADMINISTRADOR llega aquí (RutaProtegida). */
export function UsuariosAdminPage() {
  const { usuario: yo } = useAuth();
  const [borrador, setBorrador] = useState<FiltrosFormulario>(FILTROS_VACIOS);
  const [filtros, setFiltros] = useState<FiltrosFormulario>(FILTROS_VACIOS);
  const [pagina, setPagina] = useState(1);
  const [usuarios, setUsuarios] = useState<PerfilUsuario[]>([]);
  const [meta, setMeta] = useState<MetaPaginacion>({ pagina: 1, porPagina: POR_PAGINA, total: 0 });
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    const parametros: FiltrosUsuarios = {
      pagina,
      porPagina: POR_PAGINA,
      busqueda: filtros.busqueda.trim() || undefined,
      estado: filtros.estado || undefined,
      rol: filtros.rol || undefined,
    };
    try {
      const respuesta = await listarUsuarios(parametros);
      setUsuarios(respuesta.data);
      setMeta(respuesta.meta);
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setCargando(false);
    }
  }, [pagina, filtros]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  function aplicarFiltros(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setPagina(1);
    setFiltros(borrador);
  }

  function limpiarFiltros() {
    setBorrador(FILTROS_VACIOS);
    setFiltros(FILTROS_VACIOS);
    setPagina(1);
  }

  // Tras guardar, se cierra el modal, se muestra el aviso y se recarga la lista desde la API.
  function alGuardar(texto: string) {
    setModal(null);
    setMensaje(texto);
    void cargar();
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl">Usuarios y roles</h1>
          <p className="mt-1 text-sm text-silenciado">Gestiona cuentas, roles y estados.</p>
        </div>
        <Boton onClick={() => setModal({ tipo: 'alta' })}>Nuevo usuario</Boton>
      </div>

      {mensaje && <Alerta tipo="exito">{mensaje}</Alerta>}

      <form onSubmit={aplicarFiltros} className="tarjeta grid gap-4 md:grid-cols-[2fr_1fr_1fr_auto]" role="search">
        <div className="flex flex-col gap-1">
          <label htmlFor="busqueda-usuarios" className="text-sm font-medium">
            Buscar por nombre o correo
          </label>
          <input
            id="busqueda-usuarios"
            type="search"
            className="campo"
            value={borrador.busqueda}
            onChange={(e) => setBorrador({ ...borrador, busqueda: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="filtro-estado" className="text-sm font-medium">
            Estado
          </label>
          <select
            id="filtro-estado"
            className="campo"
            value={borrador.estado}
            onChange={(e) => setBorrador({ ...borrador, estado: e.target.value as FiltrosFormulario['estado'] })}
          >
            <option value="">Todos</option>
            {(Object.keys(ETIQUETAS_ESTADO) as EstadoUsuario[]).map((estado) => (
              <option key={estado} value={estado}>
                {ETIQUETAS_ESTADO[estado]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="filtro-rol" className="text-sm font-medium">
            Rol
          </label>
          <select
            id="filtro-rol"
            className="campo"
            value={borrador.rol}
            onChange={(e) => setBorrador({ ...borrador, rol: e.target.value as FiltrosFormulario['rol'] })}
          >
            <option value="">Todos</option>
            {TODOS_LOS_ROLES.map((rol) => (
              <option key={rol} value={rol}>
                {ETIQUETAS_ROL[rol]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <Boton type="submit">Aplicar</Boton>
          <Boton variante="secundario" onClick={limpiarFiltros}>
            Limpiar
          </Boton>
        </div>
      </form>

      {error && <Alerta tipo="error">{error}</Alerta>}

      <div className="tarjeta overflow-x-auto p-0">
        {cargando ? (
          <Cargando texto="Cargando usuarios…" />
        ) : usuarios.length === 0 ? (
          <p className="p-6 text-center text-silenciado">No hay usuarios que coincidan con los filtros.</p>
        ) : (
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="sr-only">Lista de usuarios</caption>
            <thead className="bg-papel text-xs uppercase tracking-wide text-silenciado">
              <tr>
                <th scope="col" className="px-3 py-3">Usuario</th>
                <th scope="col" className="px-3 py-3">Roles</th>
                <th scope="col" className="px-3 py-3">Estado</th>
                <th scope="col" className="px-3 py-3">Último acceso</th>
                <th scope="col" className="px-3 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {usuarios.map((usuario) => (
                <UsuarioRow
                  key={usuario.id}
                  usuario={usuario}
                  esUsuarioActual={usuario.id === yo?.id}
                  onEditar={() => setModal({ tipo: 'edicion', usuario })}
                  onRoles={() => setModal({ tipo: 'roles', usuario })}
                  onEstado={() => setModal({ tipo: 'estado', usuario })}
                />
              ))}
            </tbody>
          </table>
        )}
      </div>

      {!cargando && meta.total > 0 && <Paginacion meta={meta} onCambiar={setPagina} />}

      {modal?.tipo === 'alta' && (
        <UsuarioFormModal
          onCerrar={() => setModal(null)}
          onGuardado={(u) => alGuardar(`Usuario ${u.nombre} ${u.apellido} creado.`)}
        />
      )}
      {modal?.tipo === 'edicion' && (
        <UsuarioFormModal
          usuario={modal.usuario}
          onCerrar={() => setModal(null)}
          onGuardado={(u) => alGuardar(`Datos de ${u.nombre} ${u.apellido} actualizados.`)}
        />
      )}
      {modal?.tipo === 'roles' && (
        <AsignarRolModal
          usuario={modal.usuario}
          onCerrar={() => setModal(null)}
          onGuardado={(u) => alGuardar(`Roles de ${u.nombre} ${u.apellido} actualizados.`)}
        />
      )}
      {modal?.tipo === 'estado' && (
        <CambiarEstadoModal
          usuario={modal.usuario}
          onCerrar={() => setModal(null)}
          onGuardado={(u) => alGuardar(`Estado de ${u.nombre} ${u.apellido}: ${ETIQUETAS_ESTADO[u.estado]}.`)}
        />
      )}
    </section>
  );
}
