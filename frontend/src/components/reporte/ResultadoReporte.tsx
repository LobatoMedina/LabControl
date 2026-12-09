import type { ReactNode } from 'react';
import type {
  EstadoPrestamo,
  EstadoRecurso,
  MetaReporte,
  ReporteInventario,
  ReportePrestamos,
  ReporteVencidos,
} from '../../types/api';
import {
  ETIQUETAS_ESTADO_MORA,
  ETIQUETAS_ESTADO_PRESTAMO,
  ETIQUETAS_ESTADO_RECURSO,
  TONO_ESTADO_PRESTAMO,
  TONO_ESTADO_RECURSO,
  type TonoInsignia,
} from '../../utils/estados';
import { formatearFechaHora, formatearImporte } from '../../utils/fechas';
import { nombreCompleto } from '../../utils/roles';
import { Alerta } from '../comun/Alerta';
import { Insignia } from '../comun/Insignia';

/** Resultado de un reporte ya generado, con el tipo que determina cómo se dibuja. */
export type ResultadoDeReporte =
  | { tipo: 'inventario'; reporte: ReporteInventario }
  | { tipo: 'prestamos'; reporte: ReportePrestamos }
  | { tipo: 'vencidos'; reporte: ReporteVencidos };

const ENCABEZADO = 'px-4 py-3 font-medium';
const CELDA = 'px-4 py-3';

function Tabla({ titulo, encabezados, children }: { titulo: string; encabezados: string[]; children: ReactNode }) {
  return (
    <div className="tarjeta overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{titulo}</caption>
        <thead className="border-b border-borde bg-papel text-silenciado">
          <tr>
            {encabezados.map((encabezado) => (
              <th key={encabezado} scope="col" className={ENCABEZADO}>
                {encabezado}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-borde">{children}</tbody>
      </table>
    </div>
  );
}

function Resumen({ meta, children }: { meta: MetaReporte; children?: ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="text-sm text-silenciado">
        Generado el {formatearFechaHora(meta.generadoEn)} ·{' '}
        <strong className="text-tinta">
          {meta.total} {meta.total === 1 ? 'fila' : 'filas'}
        </strong>
      </p>
      {children}
      {meta.truncado && (
        <Alerta tipo="aviso">
          El reporte tiene más filas de las que se pueden mostrar y solo incluye las primeras. Acota los
          filtros para ver el resto.
        </Alerta>
      )}
    </div>
  );
}

/** Conteos por estado: solo los que tienen filas, para no llenar la pantalla de ceros. */
function ConteoPorEstado<E extends string>({
  conteo,
  etiquetas,
  tonos,
}: {
  conteo: Record<E, number>;
  etiquetas: Record<E, string>;
  tonos: Record<E, TonoInsignia>;
}) {
  const estados = (Object.keys(conteo) as E[]).filter((estado) => conteo[estado] > 0);
  if (estados.length === 0) {
    return null;
  }
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Filas por estado">
      {estados.map((estado) => (
        <li key={estado}>
          <Insignia tono={tonos[estado]}>
            {etiquetas[estado]}: {conteo[estado]}
          </Insignia>
        </li>
      ))}
    </ul>
  );
}

function FilaVacia({ columnas }: { columnas: number }) {
  return (
    <tr>
      <td colSpan={columnas} className="px-4 py-6 text-center text-silenciado">
        No hay datos para los filtros elegidos.
      </td>
    </tr>
  );
}

function ReporteDeInventario({ reporte }: { reporte: ReporteInventario }) {
  return (
    <div className="space-y-4">
      <Resumen meta={reporte.meta}>
        <ConteoPorEstado<EstadoRecurso>
          conteo={reporte.meta.porEstado}
          etiquetas={ETIQUETAS_ESTADO_RECURSO}
          tonos={TONO_ESTADO_RECURSO}
        />
      </Resumen>
      <Tabla titulo="Reporte de inventario" encabezados={['Código', 'Nombre', 'Categoría', 'Laboratorio', 'Estado']}>
        {reporte.data.length === 0 && <FilaVacia columnas={5} />}
        {reporte.data.map((recurso) => (
          <tr key={recurso.id}>
            <td className={`${CELDA} font-mono text-xs`}>{recurso.codigoInterno}</td>
            <td className={CELDA}>{recurso.nombre}</td>
            <td className={CELDA}>{recurso.categoria.nombre}</td>
            <td className={CELDA}>{recurso.laboratorio.nombre}</td>
            <td className={CELDA}>
              <Insignia tono={TONO_ESTADO_RECURSO[recurso.estado]}>
                {ETIQUETAS_ESTADO_RECURSO[recurso.estado]}
              </Insignia>
            </td>
          </tr>
        ))}
      </Tabla>
    </div>
  );
}

function ReporteDePrestamos({ reporte }: { reporte: ReportePrestamos }) {
  return (
    <div className="space-y-4">
      <Resumen meta={reporte.meta}>
        <ConteoPorEstado<EstadoPrestamo>
          conteo={reporte.meta.porEstado}
          etiquetas={ETIQUETAS_ESTADO_PRESTAMO}
          tonos={TONO_ESTADO_PRESTAMO}
        />
      </Resumen>
      <Tabla
        titulo="Reporte de préstamos"
        encabezados={['N.º', 'Estado', 'Laboratorio', 'Solicitante', 'Recursos', 'Solicitado', 'Devolución esperada', 'Mora']}
      >
        {reporte.data.length === 0 && <FilaVacia columnas={8} />}
        {reporte.data.map((prestamo) => (
          <tr key={prestamo.id}>
            <td className={CELDA}>#{prestamo.id}</td>
            <td className={CELDA}>
              <Insignia tono={TONO_ESTADO_PRESTAMO[prestamo.estado]}>
                {ETIQUETAS_ESTADO_PRESTAMO[prestamo.estado]}
              </Insignia>
            </td>
            <td className={CELDA}>{prestamo.laboratorio.nombre}</td>
            <td className={CELDA}>{nombreCompleto(prestamo.solicitante)}</td>
            <td className={CELDA}>{prestamo.detalles.map((detalle) => detalle.recurso.nombre).join(', ')}</td>
            <td className={CELDA}>{formatearFechaHora(prestamo.fechaSolicitud)}</td>
            <td className={CELDA}>{formatearFechaHora(prestamo.fechaDevolucionEsperada)}</td>
            <td className={CELDA}>
              {prestamo.mora
                ? `${formatearImporte(prestamo.mora.montoTotal)} · ${ETIQUETAS_ESTADO_MORA[prestamo.mora.estado]}`
                : '—'}
            </td>
          </tr>
        ))}
      </Tabla>
    </div>
  );
}

function ReporteDeVencidos({ reporte }: { reporte: ReporteVencidos }) {
  return (
    <div className="space-y-4">
      <Resumen meta={reporte.meta}>
        <p className="rounded-lg border border-aviso bg-aviso/10 px-3 py-2 text-sm text-aviso">
          Mora estimada total: <strong>{formatearImporte(reporte.meta.montoMoraEstimadaTotal)}</strong>
        </p>
      </Resumen>
      <Tabla
        titulo="Reporte de préstamos vencidos y morosos"
        encabezados={['N.º', 'Laboratorio', 'Solicitante', 'Recursos', 'Devolución esperada', 'Días de retraso', 'Mora estimada']}
      >
        {reporte.data.length === 0 && <FilaVacia columnas={7} />}
        {reporte.data.map((prestamo) => (
          <tr key={prestamo.id} className="bg-error/5">
            <td className={CELDA}>#{prestamo.id}</td>
            <td className={CELDA}>{prestamo.laboratorio.nombre}</td>
            <td className={CELDA}>
              {nombreCompleto(prestamo.solicitante)}{' '}
              <span className="text-silenciado">({prestamo.solicitante.correo})</span>
            </td>
            <td className={CELDA}>{prestamo.detalles.map((detalle) => detalle.recurso.nombre).join(', ')}</td>
            <td className={CELDA}>{formatearFechaHora(prestamo.fechaDevolucionEsperada)}</td>
            <td className={`${CELDA} font-medium text-error`}>{prestamo.diasRetraso}</td>
            <td className={CELDA}>{formatearImporte(prestamo.moraEstimada.montoTotal)}</td>
          </tr>
        ))}
      </Tabla>
    </div>
  );
}

/** Resumen y tabla del reporte generado. */
export function ResultadoReporte({ resultado }: { resultado: ResultadoDeReporte }) {
  switch (resultado.tipo) {
    case 'inventario':
      return <ReporteDeInventario reporte={resultado.reporte} />;
    case 'prestamos':
      return <ReporteDePrestamos reporte={resultado.reporte} />;
    case 'vencidos':
      return <ReporteDeVencidos reporte={resultado.reporte} />;
  }
}
