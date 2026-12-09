import { useState, type FormEvent } from 'react';
import type { TipoReporte } from '../../api/reportes.api';
import type { EstadoPrestamo, EstadoRecurso, Laboratorio } from '../../types/api';
import { ETIQUETAS_ESTADO_PRESTAMO, ETIQUETAS_ESTADO_RECURSO } from '../../utils/estados';
import {
  FILTROS_REPORTE_VACIOS,
  validarRangoFechas,
  type ValoresFiltroReporte,
} from '../../utils/reportes';
import { Alerta } from '../comun/Alerta';
import { Boton } from '../comun/Boton';

interface FiltrosReporteProps {
  tipo: TipoReporte;
  laboratorios: Laboratorio[];
  /** Texto de la opción sin filtro: "Todos los laboratorios" o "Todos mis laboratorios". */
  textoTodos: string;
  generando: boolean;
  onGenerar: (valor: ValoresFiltroReporte) => void;
}

/** Filtros de un reporte. Cambian según el tipo: estado, fechas o bajas. Se aplican con "Generar". */
export function FiltrosReporte({ tipo, laboratorios, textoTodos, generando, onGenerar }: FiltrosReporteProps) {
  const [valor, setValor] = useState<ValoresFiltroReporte>(FILTROS_REPORTE_VACIOS);
  const [errorRango, setErrorRango] = useState<string | null>(null);

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const mensaje = tipo === 'inventario' ? null : validarRangoFechas(valor.desde, valor.hasta);
    setErrorRango(mensaje);
    if (!mensaje) {
      onGenerar(valor);
    }
  }

  return (
    <form
      onSubmit={enviar}
      noValidate
      aria-label="Filtros del reporte"
      className="tarjeta space-y-4 print:hidden"
    >
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="reporte-laboratorio" className="text-sm font-medium">
            Laboratorio
          </label>
          <select
            id="reporte-laboratorio"
            className="campo"
            value={valor.laboratorioId}
            onChange={(e) => setValor({ ...valor, laboratorioId: e.target.value })}
          >
            <option value="">{textoTodos}</option>
            {laboratorios.map((laboratorio) => (
              <option key={laboratorio.id} value={laboratorio.id}>
                {laboratorio.nombre}
              </option>
            ))}
          </select>
        </div>

        {tipo !== 'vencidos' && (
          <div className="flex flex-col gap-1">
            <label htmlFor="reporte-estado" className="text-sm font-medium">
              Estado
            </label>
            <select
              id="reporte-estado"
              className="campo"
              value={valor.estado}
              onChange={(e) => setValor({ ...valor, estado: e.target.value })}
            >
              <option value="">Todos</option>
              {tipo === 'inventario'
                ? (Object.keys(ETIQUETAS_ESTADO_RECURSO) as EstadoRecurso[]).map((estado) => (
                    <option key={estado} value={estado}>
                      {ETIQUETAS_ESTADO_RECURSO[estado]}
                    </option>
                  ))
                : (Object.keys(ETIQUETAS_ESTADO_PRESTAMO) as EstadoPrestamo[]).map((estado) => (
                    <option key={estado} value={estado}>
                      {ETIQUETAS_ESTADO_PRESTAMO[estado]}
                    </option>
                  ))}
            </select>
          </div>
        )}

        {tipo !== 'inventario' && (
          <>
            <div className="flex flex-col gap-1">
              <label htmlFor="reporte-desde" className="text-sm font-medium">
                {tipo === 'prestamos' ? 'Solicitados desde' : 'Devolución esperada desde'}
              </label>
              <input
                id="reporte-desde"
                type="date"
                className="campo"
                value={valor.desde}
                onChange={(e) => setValor({ ...valor, desde: e.target.value })}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="reporte-hasta" className="text-sm font-medium">
                {tipo === 'prestamos' ? 'Solicitados hasta' : 'Devolución esperada hasta'}
              </label>
              <input
                id="reporte-hasta"
                type="date"
                className="campo"
                value={valor.hasta}
                onChange={(e) => setValor({ ...valor, hasta: e.target.value })}
              />
            </div>
          </>
        )}
      </div>

      {tipo === 'inventario' && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={valor.incluirBajas}
            onChange={(e) => setValor({ ...valor, incluirBajas: e.target.checked })}
          />
          Incluir los recursos dados de baja
        </label>
      )}

      {errorRango && <Alerta tipo="error">{errorRango}</Alerta>}

      <Boton type="submit" disabled={generando}>
        {generando ? 'Generando…' : 'Generar reporte'}
      </Boton>
    </form>
  );
}
