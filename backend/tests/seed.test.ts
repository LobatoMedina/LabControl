/**
 * B2.02 — Datos de desarrollo (backend/prisma/seed.ts).
 * Test unitario: usa un cliente Prisma en memoria, no necesita PostgreSQL.
 */
import bcrypt from 'bcryptjs';
import type { PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

// seed.ts importa el singleton; se sustituye para no cargar @prisma/client.
vi.mock('../prisma/prisma', () => ({ prisma: { $disconnect: vi.fn() } }));

import {
  CATEGORIAS_DESARROLLO,
  CONTRASENA_DESARROLLO,
  LABORATORIOS_DESARROLLO,
  RECURSOS_DESARROLLO,
  ROLES,
  USUARIOS_DESARROLLO,
  sembrar,
} from '../prisma/seed';

type Registro = Record<string, unknown> & { id: number };
type Where = Record<string, unknown>;

/** Modelo en memoria con clave única calculada a partir del `where`. */
function crearModelo(clave: (where: Where) => string) {
  const filas = new Map<string, Registro>();
  let ultimoId = 0;
  return {
    filas,
    findUnique: vi.fn(async ({ where }: { where: Where }) => filas.get(clave(where)) ?? null),
    upsert: vi.fn(
      async ({ where, update, create }: { where: Where; update: Where; create: Where }) => {
        const existente = filas.get(clave(where));
        if (existente) {
          Object.assign(existente, update);
          return existente;
        }
        const nuevo: Registro = { id: ++ultimoId, ...create };
        filas.set(clave(where), nuevo);
        return nuevo;
      },
    ),
  };
}

function crearClienteEnMemoria() {
  const asignaciones: Registro[] = [];
  const cliente = {
    rol: crearModelo((w) => String(w.codigo)),
    configuracionSistema: crearModelo((w) => String(w.id)),
    usuario: crearModelo((w) => String(w.correo)),
    usuarioRol: crearModelo((w) => {
      const { usuarioId, rolId } = w.usuarioId_rolId as { usuarioId: number; rolId: number };
      return `${usuarioId}-${rolId}`;
    }),
    laboratorio: crearModelo((w) => String(w.codigo)),
    categoria: crearModelo((w) => String(w.nombre)),
    recurso: crearModelo((w) => String(w.codigoInterno)),
    laboratorioEncargado: {
      filas: asignaciones,
      findFirst: vi.fn(
        async ({ where }: { where: Where }) =>
          asignaciones.find(
            (a) =>
              a.laboratorioId === where.laboratorioId &&
              a.usuarioId === where.usuarioId &&
              a.fechaFin === null,
          ) ?? null,
      ),
      create: vi.fn(async ({ data }: { data: Where }) => {
        const nuevo: Registro = { id: asignaciones.length + 1, fechaFin: null, ...data };
        asignaciones.push(nuevo);
        return nuevo;
      }),
    },
  };
  return { cliente, prisma: cliente as unknown as PrismaClient };
}

describe('datos de desarrollo', () => {
  it('cubre los 6 roles del sistema con al menos un usuario', () => {
    const codigos = ROLES.map((r) => r.codigo).sort();
    expect(codigos).toEqual(
      ['ADMINISTRADOR', 'AUDITOR', 'DOCENTE', 'ENCARGADO_LAB', 'ESTUDIANTE', 'SOPORTE_TECNICO'],
    );
    for (const codigo of codigos) {
      expect(USUARIOS_DESARROLLO.some((u) => u.roles.includes(codigo))).toBe(true);
    }
  });

  it('incluye un usuario con doble rol Estudiante + Docente (Conflicto 3)', () => {
    const dobleRol = USUARIOS_DESARROLLO.filter(
      (u) => u.roles.includes('ESTUDIANTE') && u.roles.includes('DOCENTE'),
    );
    expect(dobleRol).toHaveLength(1);
  });

  it('usa correos en minúsculas y códigos institucionales únicos', () => {
    const correos = USUARIOS_DESARROLLO.map((u) => u.correo);
    const codigos = USUARIOS_DESARROLLO.map((u) => u.codigoInstitucional);

    expect(correos.every((c) => c === c.toLowerCase())).toBe(true);
    expect(new Set(correos).size).toBe(correos.length);
    expect(new Set(codigos).size).toBe(codigos.length);
  });

  it('asigna a cada laboratorio un encargado que tiene el rol ENCARGADO_LAB', () => {
    for (const lab of LABORATORIOS_DESARROLLO) {
      const encargado = USUARIOS_DESARROLLO.find((u) => u.correo === lab.encargado);
      expect(encargado?.roles).toContain('ENCARGADO_LAB');
    }
  });

  it('solo referencia laboratorios y categorías existentes, con códigos y series únicos', () => {
    const labs = new Set<string>(LABORATORIOS_DESARROLLO.map((l) => l.codigo));
    const categorias = new Set<string>(CATEGORIAS_DESARROLLO.map((c) => c.nombre));

    for (const r of RECURSOS_DESARROLLO) {
      expect(labs.has(r.laboratorio)).toBe(true);
      expect(categorias.has(r.categoria)).toBe(true);
      // recursos_baja_chk exige fecha_baja para DADO_DE_BAJA; el seed no lo usa.
      expect(r.estado).not.toBe('DADO_DE_BAJA');
    }
    const codigos = RECURSOS_DESARROLLO.map((r) => r.codigoInterno);
    const series = RECURSOS_DESARROLLO.map((r) => r.numeroSerie);
    expect(new Set(codigos).size).toBe(codigos.length);
    expect(new Set(series).size).toBe(series.length);
  });
});

describe('sembrar', () => {
  it('crea roles, configuración, usuarios con contraseña hasheada, laboratorios y recursos', async () => {
    const { cliente, prisma } = crearClienteEnMemoria();

    const resumen = await sembrar(prisma);

    expect(resumen).toEqual({
      roles: 6,
      usuarios: USUARIOS_DESARROLLO.length,
      laboratorios: LABORATORIOS_DESARROLLO.length,
      categorias: CATEGORIAS_DESARROLLO.length,
      recursos: RECURSOS_DESARROLLO.length,
    });
    expect(cliente.configuracionSistema.filas.get('1')).toMatchObject({ id: 1 });

    const totalAsignaciones = USUARIOS_DESARROLLO.reduce((n, u) => n + u.roles.length, 0);
    expect(cliente.usuarioRol.filas.size).toBe(totalAsignaciones);
    expect(cliente.laboratorioEncargado.filas).toHaveLength(LABORATORIOS_DESARROLLO.length);

    for (const usuario of cliente.usuario.filas.values()) {
      const hash = usuario.contrasenaHash as string;
      expect(hash).not.toBe(CONTRASENA_DESARROLLO);
      expect(await bcrypt.compare(CONTRASENA_DESARROLLO, hash)).toBe(true);
    }

    expect(cliente.recurso.filas.get('COMP-LAP-003')?.estado).toBe('EN_REPARACION');
    expect(cliente.recurso.filas.get('COMP-LAP-001')?.estado).toBe('DISPONIBLE');
    expect(cliente.recurso.filas.get('COMP-LAP-001')?.fechaAdquisicion).toBeInstanceOf(Date);
  }, 20000);

  it('es idempotente: una segunda ejecución no duplica datos ni cambia hashes válidos', async () => {
    const { cliente, prisma } = crearClienteEnMemoria();
    await sembrar(prisma);
    const hashes = new Map(
      [...cliente.usuario.filas.entries()].map(([correo, u]) => [correo, u.contrasenaHash]),
    );
    const tamanos = [cliente.usuario, cliente.usuarioRol, cliente.recurso].map((m) => m.filas.size);

    await sembrar(prisma);

    expect([cliente.usuario, cliente.usuarioRol, cliente.recurso].map((m) => m.filas.size)).toEqual(
      tamanos,
    );
    expect(cliente.laboratorioEncargado.create).toHaveBeenCalledTimes(
      LABORATORIOS_DESARROLLO.length,
    );
    for (const [correo, u] of cliente.usuario.filas) {
      expect(u.contrasenaHash).toBe(hashes.get(correo));
    }
  }, 20000);

  it('no sobrescribe el estado operativo de un recurso existente', async () => {
    const { cliente, prisma } = crearClienteEnMemoria();
    await sembrar(prisma);
    cliente.recurso.filas.get('COMP-LAP-001')!.estado = 'PRESTADO';

    await sembrar(prisma);

    expect(cliente.recurso.filas.get('COMP-LAP-001')?.estado).toBe('PRESTADO');
  }, 20000);

  it('restablece la contraseña de desarrollo si fue cambiada', async () => {
    const { cliente, prisma } = crearClienteEnMemoria();
    await sembrar(prisma);
    const usuario = cliente.usuario.filas.get('estudiante@unihelp.edu')!;
    usuario.contrasenaHash = bcrypt.hashSync('OtraContrasena1!', 4);

    await sembrar(prisma);

    expect(await bcrypt.compare(CONTRASENA_DESARROLLO, usuario.contrasenaHash as string)).toBe(
      true,
    );
  }, 20000);
});
