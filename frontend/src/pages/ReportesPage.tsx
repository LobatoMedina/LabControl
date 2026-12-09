import { useEffect, useMemo, useState } from 'react';
import { listarLaboratoriosActivos } from '../api/catalogos.api';
import {
  descargarReporteCsv,
  obtenerReporteInventario,
  obtenerReportePrestamos,
  obtenerReporteVencidos,
  type FiltrosReporteInventario,
  type FiltrosReportePrestamos,
  type FiltrosReporteVencidos,
  type SeparadorCsv,
  type TipoReporte,
} from '../api/reportes.api';
import { Alerta } from '../components/comun/Alerta';
import { Boton } from '../components/comun/Boton';
import { Cargando } from '../components/comun/Cargando';
import { FiltrosReporte } from '../components/reporte/FiltrosReporte';
import { ResultadoReporte, type ResultadoDeReporte } from '../components/reporte/ResultadoReporte';
import { useAuth } from '../hooks/useAuth';
import type { Laboratorio } from '../types/api';
import { guardarArchivo } from '../utils/descarga';
import { mensajeDeError } from '../utils/errores';
import {
  ETIQUETAS_TIPO_REPORTE,
  FILTROS_REPORTE_VACIOS,
  filtrosDeReporte,
  type ValoresFiltroReporte,
} from '../utils/reportes';

const TIPOS: TipoReporte[] = ['inventario', 'prestamos', 'vencidos'];

/** Lo último que se pidió: el tipo y los filtros. La descarga CSV usa lo mismo que se está viendo. */
interface Consulta {
  tipo: TipoReporte;
  valor: ValoresFiltroReporte;
}

async function generar(consulta: Consulta): Promise<ResultadoDeReporte> {
  const filtros = filtrosDeReporte(consulta.tipo, consulta.valor);
  switch (consulta.tipo) {
    case 'inventario':
      return { tipo: 'inventario', reporte: await obtenerReporteInventario(filtros as FiltrosReporteInventario) };
    case 'prestamos':
      return { tipo: 'prestamos', reporte: await obtenerReportePrestamos(filtros as FiltrosReportePrestamos) };
    case 'vencidos':
      return { tipo: 'vencidos', reporte: await obtenerReporteVencidos(filtros as FiltrosReporteVencidos) };
  }
}

/**
 * Reportes de inventario, préstamos y vencidos (J10.02). El Administrador y el Auditor ven todos los
 * laboratorios; el Encargado, solo los suyos (lo aplica el backend según el JWT). Se pueden
 * descargar en CSV o imprimir (el navegador permite guardar la impresión como PDF).
 */
export function ReportesPage() {
  const { usuario } = useAuth();
  const alcanceGlobal = usuario?.roles.some((rol) => rol === 'ADMINISTRADOR' || rol === 'AUDITOR') ?? false;
  const idsLaboratorio = useMemo(() => usuario?.laboratorios ?? [], [usuario]);

  const [laboratorios, setLaboratorios] = useState<Laboratorio[]>([]);
  const [tipo, setTipo] = useState<TipoReporte>('inventario');
  const [consulta, setConsulta] = useState<Consulta>({ tipo: 'inventario', valor: FILTROS_REPORTE_VACIOS });
  const [intento, setIntento] = useState(0);
  const [resultado, setResultado] = useState<ResultadoDeReporte | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [separador, setSeparador] = useState<SeparadorCsv>('puntoycoma');
  const [descargando, setDescargando] = useState(false);
  const [errorDescarga, setErrorDescarga] = useState<string | null>(null);

  // Los laboratorios solo alimentan el filtro: si fallan, el reporte sigue funcionando.
  useEffect(() => {
    let cancelado = false;
    listarLaboratoriosActivos()
      .then((lista) => {
        if (!cancelado) setLaboratorios(lista);
      })
      .catch(() => {
        if (!cancelado) setLaboratorios([]);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    let cancelado = false;
    setCargando(true);
    setError(null);
    setResultado(null);
    generar(consulta)
      .then((generado) => {
        if (!cancelado) setResultado(generado);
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
  }, [consulta, intento]);

  if (!usuario) {
    return null;
  }

  const laboratoriosDelFiltro = laboratorios.filter(
    (laboratorio) => alcanceGlobal || idsLaboratorio.includes(laboratorio.id),
  );

  function cambiarTipo(nuevo: TipoReporte) {
    if (nuevo === tipo) return;
    setTipo(nuevo);
    setErrorDescarga(null);
    setConsulta({ tipo: nuevo, valor: FILTROS_REPORTE_VACIOS });
  }

  async function descargarCsv() {
    setErrorDescarga(null);
    setDescargando(true);
    try {
      const archivo = await descargarReporteCsv(
        consulta.tipo,
        filtrosDeReporte(consulta.tipo, consulta.valor),
        separador,
      );
      guardarArchivo(archivo.contenido, archivo.nombre);
    } catch (e) {
      setErrorDescarga(mensajeDeError(e));
    } finally {
      setDescargando(false);
    }
  }

  return (
    <section className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-3xl">Reportes</h1>
        <p className="mt-1 text-sm text-silenciado">
          Consulta el inventario, los préstamos y los vencidos
          {alcanceGlobal ? ' de todos los laboratorios' : ' de tus laboratorios'}, y exporta el resultado.
        </p>
      </div>

      <div role="tablist" aria-label="Tipo de reporte" className="flex flex-wrap gap-2 print:hidden">
        {TIPOS.map((opcion) => (
          <button
            key={opcion}
            type="button"
            role="tab"
            id={`pestana-${opcion}`}
            aria-selected={opcion === tipo}
            aria-controls="panel-reporte"
            className={opcion === tipo ? 'btn-primario' : 'btn-secundario'}
            onClick={() => cambiarTipo(opcion)}
          >
            {ETIQUETAS_TIPO_REPORTE[opcion]}
          </button>
        ))}
      </div>

      <div
        id="panel-reporte"
        role="tabpanel"
        aria-labelledby={`pestana-${tipo}`}
        className="space-y-6"
      >
        <FiltrosReporte
          key={tipo}
          tipo={tipo}
          laboratorios={laboratoriosDelFiltro}
          textoTodos={alcanceGlobal ? 'Todos los laboratorios' : 'Todos mis laboratorios'}
          generando={cargando}
          onGenerar={(valor) => setConsulta({ tipo, valor })}
        />

        <h2 className="text-2xl">{ETIQUETAS_TIPO_REPORTE[consulta.tipo]}</h2>

        {error && (
          <div className="space-y-3">
            <Alerta tipo="error">{error}</Alerta>
            <Boton variante="secundario" onClick={() => setIntento((n) => n + 1)}>
              Reintentar
            </Boton>
          </div>
        )}

        {cargando && <Cargando texto="Generando el reporte…" />}

        {resultado && !cargando && (
          <>
            <div className="flex flex-wrap items-end gap-3 print:hidden">
              <div className="flex flex-col gap-1">
                <label htmlFor="reporte-separador" className="text-sm font-medium">
                  Separador del CSV
                </label>
                <select
                  id="reporte-separador"
                  className="campo"
                  value={separador}
                  onChange={(e) => setSeparador(e.target.value as SeparadorCsv)}
                >
                  <option value="puntoycoma">Punto y coma (Excel en español)</option>
                  <option value="coma">Coma</option>
                </select>
              </div>
              <Boton disabled={descargando} onClick={descargarCsv}>
                {descargando ? 'Descargando…' : 'Descargar CSV'}
              </Boton>
              <Boton variante="secundario" onClick={() => window.print()}>
                Imprimir o guardar como PDF
              </Boton>
            </div>
            {errorDescarga && <Alerta tipo="error">{errorDescarga}</Alerta>}
            <ResultadoReporte resultado={resultado} />
          </>
        )}
      </div>
    </section>
  );
}
