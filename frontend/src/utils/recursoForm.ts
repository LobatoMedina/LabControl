import type { CambiosRecurso, DatosAltaRecurso, EstadoAltaRecurso } from '../api/recursos.api';
import type { Recurso } from '../types/api';

/** Valores del formulario de recurso. Todo es texto; los ids se convierten al enviar. */
export interface ValoresRecurso {
  codigoInterno: string;
  nombre: string;
  descripcion: string;
  numeroSerie: string;
  marca: string;
  modelo: string;
  imagenUrl: string;
  /** AAAA-MM-DD (valor de `<input type="date">`). */
  fechaAdquisicion: string;
  laboratorioId: string;
  categoriaId: string;
  /** Solo se elige en el alta. */
  estado: EstadoAltaRecurso;
}

export const VALORES_RECURSO_VACIOS: ValoresRecurso = {
  codigoInterno: '',
  nombre: '',
  descripcion: '',
  numeroSerie: '',
  marca: '',
  modelo: '',
  imagenUrl: '',
  fechaAdquisicion: '',
  laboratorioId: '',
  categoriaId: '',
  estado: 'DISPONIBLE',
};

/** Límites de longitud del DTO del backend (`recurso.dto.ts`). */
export const LIMITES_RECURSO = {
  codigoInterno: 30,
  nombre: 150,
  descripcion: 2000,
  numeroSerie: 100,
  marca: 80,
  modelo: 80,
  imagenUrl: 500,
} as const;

const PATRON_CODIGO = /^[A-Z0-9._-]+$/;
const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** La columna DATE llega como ISO (`2026-01-01T00:00:00.000Z`); el formulario usa AAAA-MM-DD. */
function soloFecha(iso: string | null): string {
  return iso ? iso.slice(0, 10) : '';
}

/** Valores iniciales para editar un recurso existente. */
export function valoresDeRecurso(recurso: Recurso): ValoresRecurso {
  return {
    codigoInterno: recurso.codigoInterno,
    nombre: recurso.nombre,
    descripcion: recurso.descripcion ?? '',
    numeroSerie: recurso.numeroSerie ?? '',
    marca: recurso.marca ?? '',
    modelo: recurso.modelo ?? '',
    imagenUrl: recurso.imagenUrl ?? '',
    fechaAdquisicion: soloFecha(recurso.fechaAdquisicion),
    laboratorioId: String(recurso.laboratorioId),
    categoriaId: String(recurso.categoriaId),
    estado: 'DISPONIBLE',
  };
}

function urlValida(texto: string): boolean {
  try {
    new URL(texto);
    return true;
  } catch {
    return false;
  }
}

/** Los mismos criterios que `crearRecursoDto`; devuelve un mensaje por campo con error. */
export function validarRecurso(valores: ValoresRecurso): Partial<Record<keyof ValoresRecurso, string>> {
  const errores: Partial<Record<keyof ValoresRecurso, string>> = {};

  const codigo = valores.codigoInterno.trim().toUpperCase();
  if (!codigo) {
    errores.codigoInterno = 'El código interno es obligatorio.';
  } else if (codigo.length > LIMITES_RECURSO.codigoInterno) {
    errores.codigoInterno = `Máximo ${LIMITES_RECURSO.codigoInterno} caracteres.`;
  } else if (!PATRON_CODIGO.test(codigo)) {
    errores.codigoInterno = 'El código interno solo puede contener letras, números, punto y guiones.';
  }

  const nombre = valores.nombre.trim();
  if (!nombre) {
    errores.nombre = 'El nombre es obligatorio.';
  } else if (nombre.length > LIMITES_RECURSO.nombre) {
    errores.nombre = `Máximo ${LIMITES_RECURSO.nombre} caracteres.`;
  }

  for (const campo of ['descripcion', 'numeroSerie', 'marca', 'modelo'] as const) {
    if (valores[campo].trim().length > LIMITES_RECURSO[campo]) {
      errores[campo] = `Máximo ${LIMITES_RECURSO[campo]} caracteres.`;
    }
  }

  const imagen = valores.imagenUrl.trim();
  if (imagen && imagen.length > LIMITES_RECURSO.imagenUrl) {
    errores.imagenUrl = `Máximo ${LIMITES_RECURSO.imagenUrl} caracteres.`;
  } else if (imagen && !urlValida(imagen)) {
    errores.imagenUrl = 'La URL de la imagen no es válida.';
  }

  if (!valores.laboratorioId) errores.laboratorioId = 'Elige el laboratorio.';
  if (!valores.categoriaId) errores.categoriaId = 'Elige la categoría.';

  if (valores.fechaAdquisicion) {
    if (!PATRON_FECHA.test(valores.fechaAdquisicion)) {
      errores.fechaAdquisicion = 'La fecha debe tener el formato AAAA-MM-DD.';
    } else if (valores.fechaAdquisicion > new Date().toISOString().slice(0, 10)) {
      errores.fechaAdquisicion = 'La fecha de adquisición no puede ser futura.';
    }
  }

  return errores;
}

/** Cuerpo de `POST /api/recursos`: los campos opcionales vacíos no se envían. */
export function datosDeAlta(valores: ValoresRecurso): DatosAltaRecurso {
  const datos: DatosAltaRecurso = {
    codigoInterno: valores.codigoInterno.trim().toUpperCase(),
    nombre: valores.nombre.trim(),
    estado: valores.estado,
    laboratorioId: Number(valores.laboratorioId),
    categoriaId: Number(valores.categoriaId),
  };
  const descripcion = valores.descripcion.trim();
  const numeroSerie = valores.numeroSerie.trim();
  const marca = valores.marca.trim();
  const modelo = valores.modelo.trim();
  const imagenUrl = valores.imagenUrl.trim();
  if (descripcion) datos.descripcion = descripcion;
  if (numeroSerie) datos.numeroSerie = numeroSerie;
  if (marca) datos.marca = marca;
  if (modelo) datos.modelo = modelo;
  if (imagenUrl) datos.imagenUrl = imagenUrl;
  if (valores.fechaAdquisicion) datos.fechaAdquisicion = valores.fechaAdquisicion;
  return datos;
}

/**
 * Cuerpo de `PUT /api/recursos/:id`: solo lo que cambió respecto del recurso original. Un campo
 * opcional que se vació se envía como `null` (el backend lo borra). Objeto vacío = sin cambios.
 */
export function cambiosDeEdicion(original: Recurso, valores: ValoresRecurso): CambiosRecurso {
  const cambios: CambiosRecurso = {};

  const codigo = valores.codigoInterno.trim().toUpperCase();
  if (codigo !== original.codigoInterno) cambios.codigoInterno = codigo;

  const nombre = valores.nombre.trim();
  if (nombre !== original.nombre) cambios.nombre = nombre;

  for (const campo of ['descripcion', 'numeroSerie', 'marca', 'modelo', 'imagenUrl'] as const) {
    const nuevo = valores[campo].trim() || null;
    if (nuevo !== (original[campo] ?? null)) cambios[campo] = nuevo;
  }

  const fecha = valores.fechaAdquisicion || null;
  if (fecha !== (soloFecha(original.fechaAdquisicion) || null)) cambios.fechaAdquisicion = fecha;

  const laboratorioId = Number(valores.laboratorioId);
  if (laboratorioId !== original.laboratorioId) cambios.laboratorioId = laboratorioId;

  const categoriaId = Number(valores.categoriaId);
  if (categoriaId !== original.categoriaId) cambios.categoriaId = categoriaId;

  return cambios;
}
