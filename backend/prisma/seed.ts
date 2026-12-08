/**
 * UniHelp — Datos de DESARROLLO (Tarea B2.02).
 *
 *   npm run prisma:seed            (= prisma db seed → tsx prisma/seed.ts)
 *   docker compose exec backend npm run prisma:seed
 *
 * Idempotente: se puede ejecutar varias veces. Usa upsert por claves únicas (correo, código,
 * nombre, código interno) y no borra nada. Si un registro ya existe, NO se sobrescriben sus
 * datos operativos (estado de recursos, etc.); solo se restablece la contraseña de desarrollo de
 * los usuarios del seed si ya no coincide.
 *
 * Todos los usuarios del seed usan la contraseña CONTRASENA_DESARROLLO (ver README y
 * docs/informes/PARTE_02_BASE_DATOS.md). NUNCA se ejecuta con NODE_ENV=production.
 */
import bcrypt from 'bcryptjs';
import type { EstadoRecurso, PrismaClient, RolCodigo } from '@prisma/client';
import { prisma } from './prisma';

export const CONTRASENA_DESARROLLO = 'UniHelp2026!';
const RONDAS_BCRYPT = 10;

// Las tablas de datos de este archivo llevan `prettier-ignore` para conservar una fila por línea.

// Mismos valores que inserta la migración inicial; aquí solo se asegura que existen.
// prettier-ignore
export const ROLES: ReadonlyArray<{ codigo: RolCodigo; nombre: string; descripcion: string }> = [
  { codigo: 'ESTUDIANTE', nombre: 'Estudiante', descripcion: 'Solicita préstamos de recursos para actividades académicas.' },
  { codigo: 'DOCENTE', nombre: 'Docente / Investigador', descripcion: 'Solicita recursos para clases, investigaciones o proyectos.' },
  { codigo: 'ENCARGADO_LAB', nombre: 'Encargado de Laboratorio', descripcion: 'Gestiona recursos de su laboratorio, aprueba préstamos y recibe devoluciones.' },
  { codigo: 'ADMINISTRADOR', nombre: 'Administrador del Sistema', descripcion: 'Configuración global, usuarios, roles y laboratorios.' },
  { codigo: 'AUDITOR', nombre: 'Auditor / Comité de Bienes', descripcion: 'Acceso de solo lectura a inventario, préstamos, reportes y bitácoras.' },
  { codigo: 'SOPORTE_TECNICO', nombre: 'Soporte Técnico', descripcion: 'Diagnostica recursos dañados y gestiona incidencias de reparación.' },
];

interface UsuarioSeed {
  correo: string;
  nombre: string;
  apellido: string;
  codigoInstitucional: string;
  roles: RolCodigo[];
}

/** Usuarios de desarrollo: uno por rol, un segundo encargado y uno con doble rol (Conflicto 3). */
// prettier-ignore
export const USUARIOS_DESARROLLO: ReadonlyArray<UsuarioSeed> = [
  { correo: 'estudiante@unihelp.edu', nombre: 'Ana', apellido: 'Torres', codigoInstitucional: 'EST-2026-001', roles: ['ESTUDIANTE'] },
  { correo: 'docente@unihelp.edu', nombre: 'Carlos', apellido: 'Méndez', codigoInstitucional: 'DOC-1001', roles: ['DOCENTE'] },
  { correo: 'encargado.computacion@unihelp.edu', nombre: 'Laura', apellido: 'Gómez', codigoInstitucional: 'EMP-2001', roles: ['ENCARGADO_LAB'] },
  { correo: 'encargado.electronica@unihelp.edu', nombre: 'Jorge', apellido: 'Paredes', codigoInstitucional: 'EMP-2002', roles: ['ENCARGADO_LAB'] },
  { correo: 'admin@unihelp.edu', nombre: 'María', apellido: 'Salazar', codigoInstitucional: 'EMP-1000', roles: ['ADMINISTRADOR'] },
  { correo: 'auditor@unihelp.edu', nombre: 'Patricia', apellido: 'Vega', codigoInstitucional: 'EMP-3001', roles: ['AUDITOR'] },
  { correo: 'soporte@unihelp.edu', nombre: 'Diego', apellido: 'Rivas', codigoInstitucional: 'EMP-4001', roles: ['SOPORTE_TECNICO'] },
  { correo: 'doble.rol@unihelp.edu', nombre: 'Sofía', apellido: 'Andrade', codigoInstitucional: 'EST-2026-050', roles: ['ESTUDIANTE', 'DOCENTE'] },
];

/** Laboratorios con el correo de su encargado vigente. */
// prettier-ignore
export const LABORATORIOS_DESARROLLO = [
  { codigo: 'LAB-COMP', nombre: 'Laboratorio de Computación', ubicacion: 'Bloque A, planta 2, aula 204', descripcion: 'Equipos de cómputo y proyección para prácticas de programación.', encargado: 'encargado.computacion@unihelp.edu' },
  { codigo: 'LAB-ELEC', nombre: 'Laboratorio de Electrónica', ubicacion: 'Bloque B, planta 1, aula 112', descripcion: 'Instrumentos de medición y kits de microcontroladores.', encargado: 'encargado.electronica@unihelp.edu' },
] as const;

// prettier-ignore
export const CATEGORIAS_DESARROLLO = [
  { nombre: 'Computadoras portátiles', descripcion: 'Laptops para prácticas y proyectos.' },
  { nombre: 'Proyectores', descripcion: 'Proyectores y equipos de presentación.' },
  { nombre: 'Instrumentos de medición', descripcion: 'Multímetros, osciloscopios y fuentes de alimentación.' },
  { nombre: 'Microcontroladores y kits', descripcion: 'Placas de desarrollo y kits de sensores.' },
] as const;

type CodigoLaboratorio = (typeof LABORATORIOS_DESARROLLO)[number]['codigo'];
type NombreCategoria = (typeof CATEGORIAS_DESARROLLO)[number]['nombre'];

interface RecursoSeed {
  codigoInterno: string;
  nombre: string;
  numeroSerie: string;
  marca: string;
  modelo: string;
  laboratorio: CodigoLaboratorio;
  categoria: NombreCategoria;
  estado?: EstadoRecurso;
  fechaAdquisicion: string;
}

// prettier-ignore
export const RECURSOS_DESARROLLO: ReadonlyArray<RecursoSeed> = [
  { codigoInterno: 'COMP-LAP-001', nombre: 'Laptop Dell Latitude 5440', numeroSerie: 'DL5440-0001', marca: 'Dell', modelo: 'Latitude 5440', laboratorio: 'LAB-COMP', categoria: 'Computadoras portátiles', fechaAdquisicion: '2025-02-10' },
  { codigoInterno: 'COMP-LAP-002', nombre: 'Laptop Dell Latitude 5440', numeroSerie: 'DL5440-0002', marca: 'Dell', modelo: 'Latitude 5440', laboratorio: 'LAB-COMP', categoria: 'Computadoras portátiles', fechaAdquisicion: '2025-02-10' },
  { codigoInterno: 'COMP-LAP-003', nombre: 'Laptop Lenovo ThinkPad E14', numeroSerie: 'LNE14-0003', marca: 'Lenovo', modelo: 'ThinkPad E14 Gen 5', laboratorio: 'LAB-COMP', categoria: 'Computadoras portátiles', estado: 'EN_REPARACION', fechaAdquisicion: '2024-08-21' },
  { codigoInterno: 'COMP-PRO-001', nombre: 'Proyector Epson PowerLite', numeroSerie: 'EPX49-0001', marca: 'Epson', modelo: 'PowerLite X49', laboratorio: 'LAB-COMP', categoria: 'Proyectores', fechaAdquisicion: '2024-05-03' },
  { codigoInterno: 'COMP-PRO-002', nombre: 'Proyector BenQ MX560', numeroSerie: 'BQMX560-0002', marca: 'BenQ', modelo: 'MX560', laboratorio: 'LAB-COMP', categoria: 'Proyectores', fechaAdquisicion: '2023-11-15' },
  { codigoInterno: 'ELEC-MED-001', nombre: 'Multímetro digital Fluke 117', numeroSerie: 'FLK117-0001', marca: 'Fluke', modelo: '117', laboratorio: 'LAB-ELEC', categoria: 'Instrumentos de medición', fechaAdquisicion: '2024-01-20' },
  { codigoInterno: 'ELEC-MED-002', nombre: 'Osciloscopio Rigol DS1054Z', numeroSerie: 'RGDS1054Z-0002', marca: 'Rigol', modelo: 'DS1054Z', laboratorio: 'LAB-ELEC', categoria: 'Instrumentos de medición', fechaAdquisicion: '2023-09-12' },
  { codigoInterno: 'ELEC-MED-003', nombre: 'Fuente de alimentación UNI-T UTP3305', numeroSerie: 'UTP3305-0003', marca: 'UNI-T', modelo: 'UTP3305', laboratorio: 'LAB-ELEC', categoria: 'Instrumentos de medición', fechaAdquisicion: '2024-03-07' },
  { codigoInterno: 'ELEC-KIT-001', nombre: 'Kit Arduino Uno R4 con sensores', numeroSerie: 'ARDR4-0001', marca: 'Arduino', modelo: 'Uno R4 WiFi', laboratorio: 'LAB-ELEC', categoria: 'Microcontroladores y kits', fechaAdquisicion: '2025-04-18' },
  { codigoInterno: 'ELEC-KIT-002', nombre: 'Kit Raspberry Pi 5', numeroSerie: 'RPI5-0002', marca: 'Raspberry Pi', modelo: 'Pi 5 8 GB', laboratorio: 'LAB-ELEC', categoria: 'Microcontroladores y kits', fechaAdquisicion: '2025-04-18' },
];

export interface ResumenSeed {
  roles: number;
  usuarios: number;
  laboratorios: number;
  categorias: number;
  recursos: number;
}

/** Inserta (o completa) los datos de desarrollo. Idempotente. */
export async function sembrar(cliente: PrismaClient): Promise<ResumenSeed> {
  // 1. Roles y configuración (la migración ya los inserta; upsert por si faltan).
  const rolesPorCodigo = new Map<RolCodigo, number>();
  for (const rol of ROLES) {
    const registro = await cliente.rol.upsert({
      where: { codigo: rol.codigo },
      update: {},
      create: rol,
    });
    rolesPorCodigo.set(rol.codigo, registro.id);
  }
  await cliente.configuracionSistema.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });

  // 2. Usuarios con contraseña hasheada (bcryptjs, 10 rondas) y sus roles.
  const hashNuevo = await bcrypt.hash(CONTRASENA_DESARROLLO, RONDAS_BCRYPT);
  const usuariosPorCorreo = new Map<string, number>();
  for (const u of USUARIOS_DESARROLLO) {
    const existente = await cliente.usuario.findUnique({
      where: { correo: u.correo },
      select: { contrasenaHash: true },
    });
    const contrasenaHash =
      existente && (await bcrypt.compare(CONTRASENA_DESARROLLO, existente.contrasenaHash))
        ? existente.contrasenaHash
        : hashNuevo;

    const usuario = await cliente.usuario.upsert({
      where: { correo: u.correo },
      update: { contrasenaHash },
      create: {
        correo: u.correo,
        nombre: u.nombre,
        apellido: u.apellido,
        codigoInstitucional: u.codigoInstitucional,
        contrasenaHash,
      },
    });
    usuariosPorCorreo.set(u.correo, usuario.id);

    for (const codigo of u.roles) {
      const rolId = rolesPorCodigo.get(codigo)!;
      await cliente.usuarioRol.upsert({
        where: { usuarioId_rolId: { usuarioId: usuario.id, rolId } },
        update: {},
        create: { usuarioId: usuario.id, rolId },
      });
    }
  }

  // 3. Laboratorios y su encargado vigente (fechaFin = null).
  const laboratoriosPorCodigo = new Map<string, number>();
  for (const { encargado, ...lab } of LABORATORIOS_DESARROLLO) {
    const laboratorio = await cliente.laboratorio.upsert({
      where: { codigo: lab.codigo },
      update: {},
      create: lab,
    });
    laboratoriosPorCodigo.set(lab.codigo, laboratorio.id);

    const usuarioId = usuariosPorCorreo.get(encargado)!;
    // laboratorios_encargados no tiene clave única en Prisma (el índice único es parcial), así
    // que se comprueba antes de crear.
    const vigente = await cliente.laboratorioEncargado.findFirst({
      where: { laboratorioId: laboratorio.id, usuarioId, fechaFin: null },
    });
    if (!vigente) {
      await cliente.laboratorioEncargado.create({
        data: { laboratorioId: laboratorio.id, usuarioId },
      });
    }
  }

  // 4. Categorías.
  const categoriasPorNombre = new Map<string, number>();
  for (const cat of CATEGORIAS_DESARROLLO) {
    const categoria = await cliente.categoria.upsert({
      where: { nombre: cat.nombre },
      update: {},
      create: cat,
    });
    categoriasPorNombre.set(cat.nombre, categoria.id);
  }

  // 5. Recursos (si ya existen no se toca su estado: podría estar PRESTADO).
  for (const r of RECURSOS_DESARROLLO) {
    await cliente.recurso.upsert({
      where: { codigoInterno: r.codigoInterno },
      update: {},
      create: {
        codigoInterno: r.codigoInterno,
        nombre: r.nombre,
        numeroSerie: r.numeroSerie,
        marca: r.marca,
        modelo: r.modelo,
        estado: r.estado ?? 'DISPONIBLE',
        fechaAdquisicion: new Date(`${r.fechaAdquisicion}T00:00:00.000Z`),
        laboratorioId: laboratoriosPorCodigo.get(r.laboratorio)!,
        categoriaId: categoriasPorNombre.get(r.categoria)!,
      },
    });
  }

  return {
    roles: rolesPorCodigo.size,
    usuarios: usuariosPorCorreo.size,
    laboratorios: laboratoriosPorCodigo.size,
    categorias: categoriasPorNombre.size,
    recursos: RECURSOS_DESARROLLO.length,
  };
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('El seed de desarrollo no se ejecuta con NODE_ENV=production.');
  }
  const resumen = await sembrar(prisma);
  console.log('[seed] Datos de desarrollo listos:', resumen);
  console.log(`[seed] Contraseña de todos los usuarios de desarrollo: ${CONTRASENA_DESARROLLO}`);
}

// Solo se ejecuta al lanzarlo directamente (tsx prisma/seed.ts), no al importarlo en tests.
if (typeof require !== 'undefined' && require.main === module) {
  main()
    .catch((error: unknown) => {
      console.error('[seed] Error:', error);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
