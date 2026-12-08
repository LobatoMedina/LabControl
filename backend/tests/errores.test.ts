/**
 * Parte 3 — Middleware de errores: formato `{ error: { codigo, mensaje, detalles? } }`.
 */
import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

// app.ts carga los servicios; Prisma no se usa en estos tests.
vi.mock('../prisma/prisma', () => ({ prisma: {} }));

import { app } from '../src/app';
import '../src/dto/zod-es'; // mensajes de zod en español (los DTOs también lo importan)
import { ErrorConflicto } from '../src/errors/app.error';
import { manejarErrores, traducirError } from '../src/middleware/error.middleware';

describe('traducirError', () => {
  it('usa el código HTTP, el código y los detalles de un AppError', () => {
    const error = new ErrorConflicto('CORREO_DUPLICADO', 'Ya existe.', { campo: 'correo' });

    expect(traducirError(error)).toEqual({
      estado: 409,
      cuerpo: { codigo: 'CORREO_DUPLICADO', mensaje: 'Ya existe.', detalles: { campo: 'correo' } },
    });
  });

  it('convierte errores de zod en 400 VALIDACION_ERROR con los campos', () => {
    const resultado = z.object({ correo: z.string().email() }).safeParse({ correo: 'no-es-correo' });

    expect(resultado.success).toBe(false);
    expect(traducirError(resultado.error)).toEqual({
      estado: 400,
      cuerpo: {
        codigo: 'VALIDACION_ERROR',
        mensaje: 'Los datos enviados no son válidos.',
        detalles: [{ campo: 'correo', mensaje: 'El correo no tiene un formato válido.' }],
      },
    });
  });

  it('traduce errores conocidos de Prisma (P2002 → 409, P2025 → 404)', () => {
    expect(traducirError({ code: 'P2002' }).estado).toBe(409);
    expect(traducirError({ code: 'P2025' }).estado).toBe(404);
  });

  it('cualquier otro error es 500 genérico sin exponer el mensaje interno', () => {
    expect(traducirError(new Error('detalle interno de la BD'))).toEqual({
      estado: 500,
      cuerpo: { codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado en el servidor.' },
    });
  });
});

describe('manejarErrores en la app', () => {
  it('responde 404 RUTA_NO_ENCONTRADA en rutas inexistentes', async () => {
    const res = await request(app).get('/api/no-existe');

    expect(res.status).toBe(404);
    expect(res.body.error.codigo).toBe('RUTA_NO_ENCONTRADA');
  });

  it('responde 400 JSON_INVALIDO si el cuerpo no es JSON válido', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"correo":');

    expect(res.status).toBe(400);
    expect(res.body.error.codigo).toBe('JSON_INVALIDO');
  });

  it('registra los errores 500 en consola y responde con el formato estándar', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const appPrueba = express();
    appPrueba.get('/falla', () => {
      throw new Error('fallo inesperado');
    });
    appPrueba.use(manejarErrores);

    const res = await request(appPrueba).get('/falla');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado en el servidor.' },
    });
    expect(consola).toHaveBeenCalledTimes(1);
  });
});
