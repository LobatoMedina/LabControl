import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { actualizarRecurso, crearRecurso, type EstadoAltaRecurso } from '../../api/recursos.api';
import type { Categoria, Laboratorio, Recurso } from '../../types/api';
import { erroresDeCampo, mensajeDeError } from '../../utils/errores';
import {
  LIMITES_RECURSO,
  VALORES_RECURSO_VACIOS,
  cambiosDeEdicion,
  datosDeAlta,
  validarRecurso,
  valoresDeRecurso,
  type ValoresRecurso,
} from '../../utils/recursoForm';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';
import { Campo } from '../comun/Campo';

interface RecursoFormProps {
  /** Si se indica, el formulario edita ese recurso; si no, da de alta uno nuevo. */
  recurso?: Recurso;
  /** Solo los laboratorios que el usuario puede gestionar (J10.01: nunca los de otro Encargado). */
  laboratorios: Laboratorio[];
  categorias: Categoria[];
  onGuardado: (recurso: Recurso) => void;
  onCancelar: () => void;
}

type ErroresRecurso = Partial<Record<keyof ValoresRecurso, string>>;

interface SelectorProps {
  etiqueta: string;
  valor: string;
  error?: string;
  ayuda?: string;
  deshabilitado?: boolean;
  onCambiar: (valor: string) => void;
  children: ReactNode;
}

/** Lista desplegable con etiqueta, ayuda y error asociados (mismo patrón que `Campo`). */
function Selector({ etiqueta, valor, error, ayuda, deshabilitado, onCambiar, children }: SelectorProps) {
  const id = useId();
  const describedBy = [error ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-tinta">
        {etiqueta}
      </label>
      <select
        id={id}
        className={`campo ${error ? 'border-error' : ''}`}
        value={valor}
        disabled={deshabilitado}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        onChange={(e) => onCambiar(e.target.value)}
      >
        {children}
      </select>
      {ayuda && (
        <p id={`${id}-ayuda`} className="text-xs text-silenciado">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Alta y edición de un recurso del laboratorio (J10.01). Valida con las mismas reglas del backend. */
export function RecursoForm({ recurso, laboratorios, categorias, onGuardado, onCancelar }: RecursoFormProps) {
  const idDescripcion = useId();
  const editando = recurso !== undefined;
  const [valores, setValores] = useState<ValoresRecurso>(() =>
    recurso
      ? valoresDeRecurso(recurso)
      : {
          ...VALORES_RECURSO_VACIOS,
          // Con un solo laboratorio no hay nada que elegir.
          laboratorioId: laboratorios.length === 1 ? String(laboratorios[0].id) : '',
        },
  );
  const [errores, setErrores] = useState<ErroresRecurso>({});
  const [aviso, setAviso] = useState<string | null>(null);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function cambiar<K extends keyof ValoresRecurso>(campo: K, valor: ValoresRecurso[K]) {
    setValores((actual) => ({ ...actual, [campo]: valor }));
    setErrores((actual) => ({ ...actual, [campo]: undefined }));
  }

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setAviso(null);
    setErrorServidor(null);

    const nuevosErrores = validarRecurso(valores);
    setErrores(nuevosErrores);
    if (Object.keys(nuevosErrores).length > 0) {
      return;
    }

    setEnviando(true);
    try {
      let guardado: Recurso;
      if (recurso) {
        const cambios = cambiosDeEdicion(recurso, valores);
        if (Object.keys(cambios).length === 0) {
          setAviso('No hay cambios que guardar.');
          setEnviando(false);
          return;
        }
        guardado = await actualizarRecurso(recurso.id, cambios);
      } else {
        guardado = await crearRecurso(datosDeAlta(valores));
      }
      onGuardado(guardado);
    } catch (error) {
      // Los errores de validación del servidor se colocan junto a su campo; el resto, en un aviso.
      const deCampo = erroresDeCampo(error) as ErroresRecurso;
      if (Object.keys(deCampo).length > 0) {
        setErrores(deCampo);
        setErrorServidor('Revisa los campos marcados.');
      } else {
        setErrorServidor(mensajeDeError(error));
      }
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Campo
          etiqueta="Código interno"
          value={valores.codigoInterno}
          error={errores.codigoInterno}
          ayuda="Letras, números, punto y guiones. Se guarda en mayúsculas."
          maxLength={LIMITES_RECURSO.codigoInterno + 10}
          onChange={(e) => cambiar('codigoInterno', e.target.value)}
        />
        <Campo
          etiqueta="Nombre"
          value={valores.nombre}
          error={errores.nombre}
          maxLength={LIMITES_RECURSO.nombre + 10}
          onChange={(e) => cambiar('nombre', e.target.value)}
        />

        <Selector
          etiqueta="Laboratorio"
          valor={valores.laboratorioId}
          error={errores.laboratorioId}
          ayuda={
            editando
              ? 'No se puede cambiar de laboratorio un recurso con solicitudes pendientes o préstamos activos.'
              : undefined
          }
          deshabilitado={laboratorios.length === 0}
          onCambiar={(valor) => cambiar('laboratorioId', valor)}
        >
          <option value="">Selecciona un laboratorio</option>
          {laboratorios.map((laboratorio) => (
            <option key={laboratorio.id} value={laboratorio.id}>
              {laboratorio.nombre}
            </option>
          ))}
        </Selector>
        <Selector
          etiqueta="Categoría"
          valor={valores.categoriaId}
          error={errores.categoriaId}
          onCambiar={(valor) => cambiar('categoriaId', valor)}
        >
          <option value="">Selecciona una categoría</option>
          {categorias.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nombre}
            </option>
          ))}
        </Selector>

        <Campo
          etiqueta="Marca (opcional)"
          value={valores.marca}
          error={errores.marca}
          onChange={(e) => cambiar('marca', e.target.value)}
        />
        <Campo
          etiqueta="Modelo (opcional)"
          value={valores.modelo}
          error={errores.modelo}
          onChange={(e) => cambiar('modelo', e.target.value)}
        />
        <Campo
          etiqueta="Número de serie (opcional)"
          value={valores.numeroSerie}
          error={errores.numeroSerie}
          onChange={(e) => cambiar('numeroSerie', e.target.value)}
        />
        <Campo
          etiqueta="Fecha de adquisición (opcional)"
          type="date"
          max={new Date().toISOString().slice(0, 10)}
          value={valores.fechaAdquisicion}
          error={errores.fechaAdquisicion}
          onChange={(e) => cambiar('fechaAdquisicion', e.target.value)}
        />
      </div>

      <Campo
        etiqueta="URL de la imagen (opcional)"
        type="url"
        value={valores.imagenUrl}
        error={errores.imagenUrl}
        onChange={(e) => cambiar('imagenUrl', e.target.value)}
      />

      <div className="flex flex-col gap-1">
        <label htmlFor={idDescripcion} className="text-sm font-medium text-tinta">
          Descripción (opcional)
        </label>
        <textarea
          id={idDescripcion}
          className={`campo min-h-20 ${errores.descripcion ? 'border-error' : ''}`}
          value={valores.descripcion}
          aria-invalid={errores.descripcion ? true : undefined}
          onChange={(e) => cambiar('descripcion', e.target.value)}
        />
        {errores.descripcion && <p className="text-sm text-error">{errores.descripcion}</p>}
      </div>

      {!editando && (
        <Selector
          etiqueta="Estado inicial"
          valor={valores.estado}
          ayuda="Un recurso nuevo solo puede entrar disponible o en reparación."
          onCambiar={(valor) => cambiar('estado', valor as EstadoAltaRecurso)}
        >
          <option value="DISPONIBLE">Disponible</option>
          <option value="EN_REPARACION">En reparación</option>
        </Selector>
      )}

      {aviso && <Alerta tipo="aviso">{aviso}</Alerta>}
      {errorServidor && <Alerta tipo="error">{errorServidor}</Alerta>}

      <div className="flex justify-end gap-2">
        <Boton variante="secundario" onClick={onCancelar} disabled={enviando}>
          Cancelar
        </Boton>
        <Boton type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear recurso'}
        </Boton>
      </div>
    </form>
  );
}
