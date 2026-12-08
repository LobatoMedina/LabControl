/**
 * UniHelp — Mensajes de validación de zod en español.
 *
 * Los DTOs importan este módulo (`import './zod-es'`) para registrar el mapa de errores global.
 * Los mensajes definidos explícitamente en un esquema tienen prioridad sobre este mapa.
 */
import { z } from 'zod';

export const mapaErroresEs: z.ZodErrorMap = (issue, ctx) => {
  switch (issue.code) {
    case z.ZodIssueCode.invalid_type:
      if (issue.received === 'undefined') return { message: 'Este campo es obligatorio.' };
      return { message: `Tipo de dato inválido: se esperaba ${issue.expected}.` };
    case z.ZodIssueCode.unrecognized_keys:
      return { message: `Campos no permitidos: ${issue.keys.join(', ')}.` };
    case z.ZodIssueCode.invalid_enum_value:
      return {
        message: `Valor inválido "${String(issue.received)}". Valores permitidos: ${issue.options.join(', ')}.`,
      };
    case z.ZodIssueCode.invalid_string:
      if (issue.validation === 'email') return { message: 'El correo no tiene un formato válido.' };
      return { message: 'El formato no es válido.' };
    case z.ZodIssueCode.too_small:
      if (issue.type === 'string') {
        return issue.minimum === 1
          ? { message: 'Este campo no puede estar vacío.' }
          : { message: `Debe tener al menos ${issue.minimum} caracteres.` };
      }
      if (issue.type === 'array') {
        return { message: `Debe contener al menos ${issue.minimum} elemento(s).` };
      }
      if (issue.type === 'number') return { message: `Debe ser mayor o igual que ${issue.minimum}.` };
      break;
    case z.ZodIssueCode.too_big:
      if (issue.type === 'string') {
        return { message: `Debe tener como máximo ${issue.maximum} caracteres.` };
      }
      if (issue.type === 'array') {
        return { message: `Debe contener como máximo ${issue.maximum} elemento(s).` };
      }
      if (issue.type === 'number') return { message: `Debe ser menor o igual que ${issue.maximum}.` };
      break;
    default:
      break;
  }
  return { message: ctx.defaultError };
};

z.setErrorMap(mapaErroresEs);
