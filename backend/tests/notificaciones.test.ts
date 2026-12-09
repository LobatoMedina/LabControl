/**
 * F6.02 — Notificaciones por correo: plantillas, envío con Nodemailer (mockeado), recordatorios
 * 24–48 h antes, alertas de vencimiento al solicitante y al Encargado, sin duplicados (bitácora) y
 * sin que un fallo SMTP lance excepciones ni detenga el job.
 * Test unitario: Nodemailer y Prisma se sustituyen por dobles (no necesita SMTP ni PostgreSQL).
 * La prueba con un SMTP real de desarrollo (Mailpit) está en el informe de la Parte 6.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const correo = vi.hoisted(() => ({ sendMail: vi.fn(), createTransport: vi.fn() }));

vi.mock('nodemailer', () => ({
  createTransport: correo.createTransport,
  default: { createTransport: correo.createTransport },
}));

vi.mock('../prisma/prisma', async () => {
  const { crearPrismaFalso } = await import('./helpers/prisma-falso');
  return { prisma: crearPrismaFalso() };
});

import { prisma } from '../prisma/prisma';
import { cargarConfigSmtp, reiniciarEnv } from '../src/config/env';
import { revisarNotificaciones } from '../src/jobs/notificaciones.job';
import {
  enviarAlertasVencimientoPendientes,
  enviarAlertaVencimiento,
  enviarNotificacionesPendientes,
  enviarRecordatorioDevolucion,
  enviarRecordatoriosPendientes,
  horasDeRecordatorio,
  reiniciarTransporte,
} from '../src/services/notificacion.service';
import { entradasAuditoria, reiniciarPrismaFalso, type PrismaFalso } from './helpers/prisma-falso';

const db = prisma as unknown as PrismaFalso;
const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
const FECHA_DEVOLUCION = new Date('2026-12-10T18:00:00.000Z');
const ACTIVAS = { notificacionesActivas: true, horasRecordatorioDevolucion: 24 };

/** Préstamo con la forma de SELECT_PRESTAMO_CORREO. */
function prestamoCorreo(
  id: number,
  opciones: { fecha?: Date; estado?: string; laboratorioId?: number } = {},
) {
  return {
    id,
    estado: opciones.estado ?? 'ACTIVO',
    laboratorioId: opciones.laboratorioId ?? 1,
    fechaDevolucionEsperada: opciones.fecha ?? FECHA_DEVOLUCION,
    solicitante: { id: 1, nombre: 'Ana', apellido: 'Torres', correo: `usuario${id}@unihelp.edu` },
    laboratorio: { codigo: 'LAB-COMP', nombre: 'Laboratorio de Computación' },
    detalles: [
      { recurso: { codigoInterno: 'COMP-LAP-001', nombre: 'Laptop Dell Latitude 5440' } },
      { recurso: { codigoInterno: 'COMP-PRO-001', nombre: 'Proyector <Epson> & HDMI' } },
    ],
  };
}

/** Mensajes enviados (primer argumento de cada `sendMail`). */
function mensajes(): Array<{ from: string; to: string; subject: string; text: string; html: string }> {
  return correo.sendMail.mock.calls.map(([mensaje]) => mensaje);
}

beforeEach(() => {
  reiniciarPrismaFalso(db);
  correo.sendMail.mockResolvedValue({ messageId: '<prueba@unihelp.local>' });
  correo.createTransport.mockReturnValue({ sendMail: correo.sendMail });
  reiniciarTransporte();
  vi.stubEnv('SMTP_HOST', 'smtp.prueba.local');
  vi.stubEnv('SMTP_PORT', '2525');
  vi.stubEnv('SMTP_USER', '');
  vi.stubEnv('SMTP_FROM', 'UniHelp Pruebas <pruebas@unihelp.local>');
  vi.stubEnv('ZONA_HORARIA', 'America/Guayaquil');
  reiniciarEnv();
});

afterEach(() => {
  vi.unstubAllEnvs();
  reiniciarEnv();
  reiniciarTransporte();
});

// =============================================================================================
// Funciones del plan y plantillas
// =============================================================================================

describe('enviarRecordatorioDevolucion(email, prestamo)', () => {
  it('envía el recordatorio con los datos del préstamo y la fecha de devolución', async () => {
    await expect(
      enviarRecordatorioDevolucion('ana@unihelp.edu', prestamoCorreo(12)),
    ).resolves.toBe(true);

    expect(correo.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ host: 'smtp.prueba.local', port: 2525, secure: false }),
    );
    expect(correo.createTransport.mock.calls[0]![0].auth).toBeUndefined();
    const [mensaje] = mensajes();
    expect(mensaje).toMatchObject({
      from: 'UniHelp Pruebas <pruebas@unihelp.local>',
      to: 'ana@unihelp.edu',
    });
    expect(mensaje!.subject).toContain('#12');
    for (const cuerpo of [mensaje!.text, mensaje!.html]) {
      expect(cuerpo).toContain('#12');
      expect(cuerpo).toContain('COMP-LAP-001');
      expect(cuerpo).toContain('Laptop Dell Latitude 5440');
      expect(cuerpo).toContain('Laboratorio de Computación');
      expect(cuerpo).toContain('LAB-COMP');
      // Fecha de devolución en la zona configurada (UTC-5) y en UTC.
      expect(cuerpo).toContain('10 de diciembre de 2026');
      expect(cuerpo).toContain('13:00');
      expect(cuerpo).toContain('2026-12-10T18:00:00.000Z');
    }
    expect(mensaje!.text).toContain('Proyector <Epson> & HDMI');
  });

  it('escapa en el HTML los datos que vienen de la base de datos', async () => {
    await enviarRecordatorioDevolucion('ana@unihelp.edu', prestamoCorreo(12));

    const [mensaje] = mensajes();
    expect(mensaje!.html).toContain('Proyector &lt;Epson&gt; &amp; HDMI');
    expect(mensaje!.html).not.toContain('<Epson>');
  });
});

describe('enviarAlertaVencimiento(email, prestamo)', () => {
  it('avisa al solicitante con los días de retraso y la fecha de devolución', async () => {
    const ahora = new Date(FECHA_DEVOLUCION.getTime() + DIA + 60_000);

    await expect(
      enviarAlertaVencimiento('ana@unihelp.edu', prestamoCorreo(20), 'SOLICITANTE', ahora),
    ).resolves.toBe(true);

    const [mensaje] = mensajes();
    expect(mensaje!.subject).toBe('UniHelp: su préstamo #20 está vencido');
    expect(mensaje!.text).toContain('2 día(s) de retraso');
    expect(mensaje!.text).toContain('2026-12-10T18:00:00.000Z');
    expect(mensaje!.text).toContain('COMP-PRO-001');
    expect(mensaje!.text).toContain('Laboratorio de Computación (LAB-COMP)');
  });

  it('el aviso al Encargado identifica al solicitante y el laboratorio', async () => {
    await enviarAlertaVencimiento('encargado@unihelp.edu', prestamoCorreo(20), 'ENCARGADO');

    const [mensaje] = mensajes();
    expect(mensaje!.to).toBe('encargado@unihelp.edu');
    expect(mensaje!.subject).toBe('UniHelp: préstamo vencido #20 en LAB-COMP');
    expect(mensaje!.text).toContain('Solicitante: Ana Torres');
    expect(mensaje!.html).toContain('Ana Torres');
  });

  it('un fallo SMTP o una configuración inválida no lanzan: devuelven false y se registra', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    correo.sendMail.mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:1025'));

    await expect(enviarAlertaVencimiento('a@unihelp.edu', prestamoCorreo(1))).resolves.toBe(false);
    await expect(
      enviarRecordatorioDevolucion('a@unihelp.edu', prestamoCorreo(1)),
    ).resolves.toBe(false);

    vi.stubEnv('SMTP_PORT', 'no-es-un-puerto');
    reiniciarEnv();
    reiniciarTransporte();
    await expect(
      enviarRecordatorioDevolucion('a@unihelp.edu', prestamoCorreo(1)),
    ).resolves.toBe(false);
    expect(consola).toHaveBeenCalledTimes(3);
  });
});

// =============================================================================================
// Envío periódico
// =============================================================================================

describe('recordatorios pendientes (24–48 h antes)', () => {
  it('envía uno por préstamo y no duplica los que ya constan en la bitácora', async () => {
    const ahora = new Date('2026-12-09T18:00:00.000Z');
    db.prestamo.findMany.mockResolvedValue([
      prestamoCorreo(12, { fecha: new Date(ahora.getTime() + 20 * HORA) }),
      prestamoCorreo(13, { fecha: new Date(ahora.getTime() + 23 * HORA) }),
    ]);
    db.auditoria.findMany.mockResolvedValue([{ entidadId: '12' }]);

    await expect(enviarRecordatoriosPendientes(ahora, ACTIVAS)).resolves.toBe(1);

    expect(db.prestamo.findMany.mock.calls[0]![0].where).toEqual({
      estado: 'ACTIVO',
      fechaDevolucionEsperada: { gt: ahora, lte: new Date(ahora.getTime() + 24 * HORA) },
    });
    expect(db.auditoria.findMany.mock.calls[0]![0].where).toEqual({
      accion: 'NOTIFICACION_RECORDATORIO_ENVIADA',
      entidad: 'PRESTAMO',
      entidadId: { in: ['12', '13'] },
    });
    expect(mensajes().map(({ to }) => to)).toEqual(['usuario13@unihelp.edu']);
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        usuarioId: null,
        accion: 'NOTIFICACION_RECORDATORIO_ENVIADA',
        entidad: 'PRESTAMO',
        entidadId: '13',
        detalles: expect.objectContaining({ destinatarios: ['usuario13@unihelp.edu'] }),
      }),
    ]);

    // Segunda pasada: los dos ya están registrados → no se envía nada más.
    db.auditoria.findMany.mockResolvedValue([{ entidadId: '12' }, { entidadId: '13' }]);
    await expect(enviarRecordatoriosPendientes(ahora, ACTIVAS)).resolves.toBe(0);
    expect(correo.sendMail).toHaveBeenCalledTimes(1);
  });

  it('si el correo falla no se registra el envío (se reintentará)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    db.prestamo.findMany.mockResolvedValue([prestamoCorreo(14)]);
    db.auditoria.findMany.mockResolvedValue([]);
    correo.sendMail.mockRejectedValue(new Error('SMTP caído'));

    await expect(enviarRecordatoriosPendientes(new Date(), ACTIVAS)).resolves.toBe(0);
    expect(db.auditoria.createMany).not.toHaveBeenCalled();
  });

  it('la antelación configurada se acota a la ventana del plan (24–48 h)', () => {
    expect(horasDeRecordatorio(12)).toBe(24);
    expect(horasDeRecordatorio(24)).toBe(24);
    expect(horasDeRecordatorio(36)).toBe(36);
    expect(horasDeRecordatorio(72)).toBe(48);
  });
});

describe('alertas de vencimiento pendientes', () => {
  const ahora = new Date('2026-12-12T10:00:00.000Z');

  it('avisan al solicitante y a los Encargados vigentes del laboratorio, una sola vez', async () => {
    db.prestamo.findMany.mockResolvedValue([
      prestamoCorreo(20, { estado: 'VENCIDO', fecha: new Date(ahora.getTime() - DIA) }),
    ]);
    db.auditoria.findMany.mockResolvedValue([]);
    db.laboratorioEncargado.findMany.mockResolvedValue([
      { laboratorioId: 1, usuario: { correo: 'encargado.computacion@unihelp.edu' } },
    ]);

    await expect(enviarAlertasVencimientoPendientes(ahora)).resolves.toBe(1);

    expect(db.prestamo.findMany.mock.calls[0]![0].where).toEqual({
      OR: [{ estado: 'VENCIDO' }, { estado: 'ACTIVO', fechaDevolucionEsperada: { lt: ahora } }],
    });
    expect(db.laboratorioEncargado.findMany.mock.calls[0]![0].where).toEqual({
      laboratorioId: { in: [1] },
      fechaFin: null,
      usuario: { estado: 'ACTIVO' },
    });
    expect(mensajes().map(({ to, subject }) => [to, subject])).toEqual([
      ['usuario20@unihelp.edu', 'UniHelp: su préstamo #20 está vencido'],
      ['encargado.computacion@unihelp.edu', 'UniHelp: préstamo vencido #20 en LAB-COMP'],
    ]);
    expect(entradasAuditoria(db)).toEqual([
      expect.objectContaining({
        accion: 'NOTIFICACION_VENCIMIENTO_ENVIADA',
        entidadId: '20',
        detalles: expect.objectContaining({
          destinatarios: ['usuario20@unihelp.edu', 'encargado.computacion@unihelp.edu'],
          fallidos: [],
        }),
      }),
    ]);
  });

  it('si el correo al solicitante falla, no se avisa a los Encargados ni se registra', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    db.prestamo.findMany.mockResolvedValue([prestamoCorreo(21, { estado: 'VENCIDO' })]);
    db.auditoria.findMany.mockResolvedValue([]);
    db.laboratorioEncargado.findMany.mockResolvedValue([
      { laboratorioId: 1, usuario: { correo: 'encargado.computacion@unihelp.edu' } },
    ]);
    correo.sendMail.mockRejectedValueOnce(new Error('buzón lleno'));

    await expect(enviarAlertasVencimientoPendientes(ahora)).resolves.toBe(0);
    expect(correo.sendMail).toHaveBeenCalledTimes(1);
    expect(db.auditoria.createMany).not.toHaveBeenCalled();
  });

  it('no repite alertas de préstamos ya notificados', async () => {
    db.prestamo.findMany.mockResolvedValue([prestamoCorreo(22, { estado: 'VENCIDO' })]);
    db.auditoria.findMany.mockResolvedValue([{ entidadId: '22' }]);

    await expect(enviarAlertasVencimientoPendientes(ahora)).resolves.toBe(0);
    expect(correo.sendMail).not.toHaveBeenCalled();
    expect(db.laboratorioEncargado.findMany).not.toHaveBeenCalled();
  });
});

describe('job de notificaciones', () => {
  it('con notificacionesActivas = false no envía nada', async () => {
    db.configuracionSistema.findUnique.mockResolvedValue({
      notificacionesActivas: false,
      horasRecordatorioDevolucion: 24,
    });

    await expect(enviarNotificacionesPendientes()).resolves.toEqual({
      recordatorios: 0,
      alertas: 0,
    });
    expect(db.prestamo.findMany).not.toHaveBeenCalled();
  });

  it('revisarNotificaciones nunca lanza: un fallo de la BD se registra y devuelve 0', async () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    db.configuracionSistema.findUnique.mockRejectedValue(new Error('BD caída'));

    await expect(revisarNotificaciones()).resolves.toEqual({ recordatorios: 0, alertas: 0 });
    expect(consola).toHaveBeenCalled();
  });

  it('una pasada sin préstamos pendientes no envía correos', async () => {
    db.prestamo.findMany.mockResolvedValue([]);

    await expect(revisarNotificaciones()).resolves.toEqual({ recordatorios: 0, alertas: 0 });
    expect(correo.sendMail).not.toHaveBeenCalled();
    expect(db.prestamo.findMany).toHaveBeenCalledTimes(2);
  });
});

describe('configuración SMTP (config/env.ts)', () => {
  it('usa los valores por defecto de .env.example y valida puerto y zona horaria', () => {
    expect(cargarConfigSmtp({})).toEqual({
      SMTP_HOST: 'localhost',
      SMTP_PORT: 1025,
      SMTP_FROM: 'UniHelp <no-responder@unihelp.local>',
      ZONA_HORARIA: 'America/Guayaquil',
    });
    expect(cargarConfigSmtp({ SMTP_PORT: '465', SMTP_USER: 'u', SMTP_PASS: 'p' })).toMatchObject({
      SMTP_PORT: 465,
      SMTP_USER: 'u',
    });
    expect(() => cargarConfigSmtp({ SMTP_PORT: '0' })).toThrow(/SMTP_PORT/);
    expect(() => cargarConfigSmtp({ ZONA_HORARIA: 'Marte/Olympus' })).toThrow(/ZONA_HORARIA/);
  });
});
