import type { Recurso } from '../../types/api';
import { ETIQUETAS_ESTADO_RECURSO, TONO_ESTADO_RECURSO } from '../../utils/estados';
import { Boton } from '../comun/Boton';
import { Insignia } from '../comun/Insignia';

interface ListaRecursosLabProps {
  recursos: Recurso[];
  onEditar: (recurso: Recurso) => void;
  onDarDeBaja: (recurso: Recurso) => void;
}

/** Tabla del inventario del laboratorio con las acciones de edición y baja lógica (J10.01). */
export function ListaRecursosLab({ recursos, onEditar, onDarDeBaja }: ListaRecursosLabProps) {
  return (
    <div className="tarjeta overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Recursos del laboratorio</caption>
        <thead className="border-b border-borde bg-papel text-silenciado">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">Código</th>
            <th scope="col" className="px-4 py-3 font-medium">Nombre</th>
            <th scope="col" className="px-4 py-3 font-medium">Categoría</th>
            <th scope="col" className="px-4 py-3 font-medium">Laboratorio</th>
            <th scope="col" className="px-4 py-3 font-medium">Estado</th>
            <th scope="col" className="px-4 py-3 font-medium">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-borde">
          {recursos.map((recurso) => {
            const dadoDeBaja = recurso.estado === 'DADO_DE_BAJA';
            const prestado = recurso.estado === 'PRESTADO';
            return (
              <tr key={recurso.id}>
                <td className="px-4 py-3 font-mono text-xs">{recurso.codigoInterno}</td>
                <td className="px-4 py-3">{recurso.nombre}</td>
                <td className="px-4 py-3">{recurso.categoria.nombre}</td>
                <td className="px-4 py-3">{recurso.laboratorio.nombre}</td>
                <td className="px-4 py-3">
                  <Insignia tono={TONO_ESTADO_RECURSO[recurso.estado]}>
                    {ETIQUETAS_ESTADO_RECURSO[recurso.estado]}
                  </Insignia>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-2">
                    <Boton
                      variante="secundario"
                      aria-label={`Editar ${recurso.nombre}`}
                      disabled={dadoDeBaja}
                      onClick={() => onEditar(recurso)}
                    >
                      Editar
                    </Boton>
                    <Boton
                      variante="peligro"
                      aria-label={`Dar de baja ${recurso.nombre}`}
                      disabled={dadoDeBaja || prestado}
                      onClick={() => onDarDeBaja(recurso)}
                    >
                      Dar de baja
                    </Boton>
                  </div>
                  {prestado && (
                    <p className="mt-1 text-xs text-silenciado">
                      Está en préstamo: no se puede dar de baja hasta que lo devuelvan.
                    </p>
                  )}
                  {dadoDeBaja && recurso.motivoBaja && (
                    <p className="mt-1 text-xs text-silenciado">Motivo de la baja: {recurso.motivoBaja}</p>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
