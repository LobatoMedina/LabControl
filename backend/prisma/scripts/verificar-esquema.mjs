#!/usr/bin/env node
/**
 * UniHelp — Verificación estática del esquema Prisma y la migración inicial (Tarea B2.01).
 *
 * No requiere dependencias ni base de datos. Comprueba que:
 *   1. schema.prisma es coherente (relaciones emparejadas, tipos existentes, claves primarias,
 *      convención snake_case en tablas/columnas, defaults de enums válidos, 1:1 con @unique).
 *   2. migrations/<timestamp>_init/migration.sql refleja exactamente el schema
 *      (enums, tablas, columnas, tipos, NOT NULL, DEFAULT, PK, índices únicos, índices y FKs
 *      con sus acciones ON DELETE).
 *   3. Existen las reglas de negocio personalizadas (índices parciales, CHECKs) y los datos
 *      iniciales (roles y configuración).
 *
 * Uso (desde la raíz del repositorio):  node backend/prisma/scripts/verificar-esquema.mjs
 * Código de salida 0 = todo correcto; 1 = hay errores.
 *
 * Nota: complementa, pero NO sustituye, a `prisma validate` y `prisma migrate deploy`
 * contra PostgreSQL, que deben ejecutarse cuando el entorno (A1.02 / B2.02) esté disponible.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const prismaDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const schemaPath = join(prismaDir, 'schema.prisma');
const migrationsDir = join(prismaDir, 'migrations');

const resultados = [];
const ok = (msg) => resultados.push({ ok: true, msg });
const fallo = (msg) => resultados.push({ ok: false, msg });
const verificar = (cond, msg) => (cond ? ok(msg) : fallo(msg));

// -----------------------------------------------------------------------------
// 1. Parseo de schema.prisma
// -----------------------------------------------------------------------------
const SCALARES = new Set(['String', 'Int', 'BigInt', 'Float', 'Decimal', 'Boolean', 'DateTime', 'Json', 'Bytes']);

const schemaSrc = readFileSync(schemaPath, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.replace(/\/\/.*$/, ''))
  .join('\n');

const enums = new Map();
const models = new Map();

for (const [, kind, name, body] of schemaSrc.matchAll(/^(model|enum)\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
  const lines = body.split('\n').map((l) => l.trim()).filter(Boolean);
  if (kind === 'enum') {
    enums.set(name, lines);
    continue;
  }
  const model = { name, fields: [], blockAttrs: lines.filter((l) => l.startsWith('@@')) };
  for (const line of lines.filter((l) => !l.startsWith('@@'))) {
    const m = line.match(/^(\w+)\s+(\w+)(\[\]|\?)?\s*(.*)$/);
    if (!m) {
      fallo(`[schema] Línea no reconocida en ${name}: "${line}"`);
      continue;
    }
    const [, fname, type, mod, attrs] = m;
    const rel = attrs.match(/@relation\(([^)]*)\)/);
    const dflt = attrs.match(/@default\(((?:[^()]|\([^()]*\))*)\)/);
    const db = attrs.match(/@db\.(\w+)(?:\(([^)]*)\))?/);
    model.fields.push({
      name: fname,
      type,
      list: mod === '[]',
      optional: mod === '?',
      id: /@id\b/.test(attrs),
      unique: /@unique\b/.test(attrs),
      updatedAt: /@updatedAt\b/.test(attrs),
      column: attrs.match(/@map\("([^"]+)"\)/)?.[1] ?? fname,
      default: dflt?.[1],
      dbType: db ? { name: db[1], args: db[2]?.replace(/\s/g, '') } : null,
      relation: rel
        ? {
            name: rel[1].match(/^\s*"([^"]+)"/)?.[1] ?? rel[1].match(/name:\s*"([^"]+)"/)?.[1] ?? null,
            fields: rel[1].match(/fields:\s*\[([^\]]*)\]/)?.[1].split(',').map((s) => s.trim()) ?? null,
            references: rel[1].match(/references:\s*\[([^\]]*)\]/)?.[1].split(',').map((s) => s.trim()) ?? null,
            onDelete: rel[1].match(/onDelete:\s*(\w+)/)?.[1] ?? null,
          }
        : null,
    });
  }
  model.table = model.blockAttrs.map((a) => a.match(/^@@map\("([^"]+)"\)/)?.[1]).find(Boolean) ?? name;
  const lista = (attr) =>
    model.blockAttrs
      .filter((a) => a.startsWith(`@@${attr}(`))
      .map((a) => a.match(/\[([^\]]*)\]/)[1].split(',').map((s) => s.trim()));
  model.compositeId = lista('id')[0] ?? null;
  model.uniques = lista('unique');
  model.indexes = lista('index');
  models.set(name, model);
}

const campo = (model, nombre) => model.fields.find((f) => f.name === nombre);
const columna = (model, nombre) => campo(model, nombre)?.column;
const esRelacion = (f) => models.has(f.type);
const esEnum = (f) => enums.has(f.type);

// Entidades exigidas por B2.01 (PLAN_DESARROLLO.md §3).
const ENTIDADES_REQUERIDAS = {
  usuarios: 'Usuario',
  roles: 'Rol',
  laboratorios: 'Laboratorio',
  categorías: 'Categoria',
  recursos: 'Recurso',
  préstamos: 'Prestamo',
  'detalles de préstamo': 'DetallePrestamo',
  'bitácoras de auditoría': 'Auditoria',
  'configuración del sistema': 'ConfiguracionSistema',
};
for (const [desc, modelo] of Object.entries(ENTIDADES_REQUERIDAS)) {
  verificar(models.has(modelo), `[schema] Entidad requerida "${desc}" representada por el modelo ${modelo}`);
}

verificar(/datasource\s+db\s*\{[^}]*provider\s*=\s*"postgresql"/.test(schemaSrc), '[schema] datasource usa provider "postgresql"');
verificar(/url\s*=\s*env\("DATABASE_URL"\)/.test(schemaSrc), '[schema] datasource lee la URL de env("DATABASE_URL")');

const SNAKE = /^[a-z][a-z0-9_]*$/;
const relacionesPorClave = new Map();
let erroresSchema = 0;
const errorSchema = (msg) => {
  erroresSchema++;
  fallo(msg);
};

for (const model of models.values()) {
  if (!SNAKE.test(model.table)) errorSchema(`[schema] ${model.name}: la tabla "${model.table}" no está en snake_case`);
  if (!model.fields.some((f) => f.id) && !model.compositeId) errorSchema(`[schema] ${model.name}: no tiene clave primaria`);

  for (const f of model.fields) {
    if (!SCALARES.has(f.type) && !esEnum(f) && !esRelacion(f)) errorSchema(`[schema] ${model.name}.${f.name}: tipo desconocido "${f.type}"`);
    if (!esRelacion(f) && !SNAKE.test(f.column)) errorSchema(`[schema] ${model.name}.${f.name}: columna "${f.column}" no está en snake_case`);
    if (esEnum(f) && f.default && !enums.get(f.type).includes(f.default)) {
      errorSchema(`[schema] ${model.name}.${f.name}: default "${f.default}" no existe en enum ${f.type}`);
    }
    if (!esRelacion(f)) continue;

    const clave = `${[model.name, f.type].sort().join('<->')}#${f.relation?.name ?? ''}`;
    if (!relacionesPorClave.has(clave)) relacionesPorClave.set(clave, []);
    relacionesPorClave.get(clave).push({ model, field: f });

    if (f.relation?.fields) {
      const destino = models.get(f.type);
      for (const fk of f.relation.fields) {
        const c = campo(model, fk);
        if (!c) errorSchema(`[schema] ${model.name}.${f.name}: campo FK "${fk}" no existe`);
        else if (c.optional !== f.optional) errorSchema(`[schema] ${model.name}.${f.name}: opcionalidad de FK "${fk}" no coincide con la relación`);
      }
      for (const ref of f.relation.references ?? []) {
        if (!campo(destino, ref)) errorSchema(`[schema] ${model.name}.${f.name}: referencia "${ref}" no existe en ${destino.name}`);
      }
    }
  }
}

for (const [clave, lados] of relacionesPorClave) {
  if (lados.length !== 2) {
    errorSchema(`[schema] Relación ${clave}: se esperaban 2 lados y hay ${lados.length} (¿falta nombre de relación?)`);
    continue;
  }
  const propietarios = lados.filter((l) => l.field.relation?.fields);
  if (propietarios.length !== 1) {
    errorSchema(`[schema] Relación ${clave}: exactamente un lado debe declarar fields/references`);
    continue;
  }
  const otro = lados.find((l) => l !== propietarios[0]);
  if (!otro.field.list) {
    // Relación 1:1 → la FK debe ser única.
    const fk = propietarios[0].field.relation.fields;
    const unico = fk.length === 1 ? campo(propietarios[0].model, fk[0])?.unique : false;
    if (!unico) errorSchema(`[schema] Relación 1:1 ${clave}: la FK debe ser @unique`);
  }
}
verificar(erroresSchema === 0, `[schema] Coherencia interna: ${models.size} modelos, ${enums.size} enums, ${relacionesPorClave.size} relaciones emparejadas`);

// -----------------------------------------------------------------------------
// 2. Parseo de la migración inicial
// -----------------------------------------------------------------------------
verificar(existsSync(join(migrationsDir, 'migration_lock.toml')), '[migración] Existe migrations/migration_lock.toml');
const lock = existsSync(join(migrationsDir, 'migration_lock.toml')) ? readFileSync(join(migrationsDir, 'migration_lock.toml'), 'utf8') : '';
verificar(/provider\s*=\s*"postgresql"/.test(lock), '[migración] migration_lock.toml declara provider "postgresql"');

const initDir = readdirSync(migrationsDir).find((d) => /^\d{14}_init$/.test(d));
verificar(Boolean(initDir), `[migración] Existe la carpeta de migración inicial <timestamp>_init (${initDir ?? 'no encontrada'})`);
if (!initDir) terminar();

const sql = readFileSync(join(migrationsDir, initDir, 'migration.sql'), 'utf8');

const sqlEnums = new Map(
  [...sql.matchAll(/CREATE TYPE "(\w+)" AS ENUM \(([^)]*)\);/g)].map(([, n, v]) => [n, v.split(',').map((s) => s.trim().replace(/'/g, ''))]),
);
const sqlTables = new Map();
for (const [, tabla, cuerpo] of sql.matchAll(/CREATE TABLE "(\w+)" \(([\s\S]*?)\n\);/g)) {
  const cols = new Map();
  let pk = null;
  for (const linea of cuerpo.split('\n').map((l) => l.trim().replace(/,$/, '')).filter(Boolean)) {
    const pkm = linea.match(/^CONSTRAINT "(\w+)" PRIMARY KEY \(([^)]*)\)/);
    if (pkm) {
      pk = { name: pkm[1], cols: pkm[2].split(',').map((s) => s.trim().replace(/"/g, '')) };
      continue;
    }
    const cm = linea.match(/^"(\w+)" ("\w+"|[A-Z]+(?:\(\d+(?:,\d+)?\))?)(.*)$/);
    if (cm) cols.set(cm[1], { type: cm[2], notNull: /NOT NULL/.test(cm[3]), default: cm[3].match(/DEFAULT (.+)$/)?.[1]?.trim() ?? null });
  }
  sqlTables.set(tabla, { cols, pk });
}
const sqlIndices = [...sql.matchAll(/CREATE (UNIQUE )?INDEX "(\w+)"\s+ON "(\w+)"\s*\(([^)]*)\)\s*(WHERE[^;]*)?;/g)].map(([, u, name, table, cols, where]) => ({
  unique: Boolean(u),
  name,
  table,
  cols: cols.split(',').map((s) => s.trim().replace(/"/g, '')),
  where: where?.trim() ?? null,
}));
const sqlFks = [
  ...sql.matchAll(/ALTER TABLE "(\w+)" ADD CONSTRAINT "(\w+)" FOREIGN KEY \(([^)]*)\) REFERENCES "(\w+)"\(([^)]*)\) ON DELETE (RESTRICT|CASCADE|SET NULL|NO ACTION|SET DEFAULT) ON UPDATE (\w+);/g),
].map(([, table, name, cols, ref, refCols, onDelete, onUpdate]) => ({
  table,
  name,
  cols: cols.replace(/"/g, '').split(',').map((s) => s.trim()),
  ref,
  refCols: refCols.replace(/"/g, '').split(',').map((s) => s.trim()),
  onDelete,
  onUpdate,
}));
const sqlChecks = new Set([...sql.matchAll(/ADD CONSTRAINT "(\w+)"\s+CHECK/g)].map(([, n]) => n));

// --- Enums
let erroresEnum = 0;
for (const [nombre, valores] of enums) {
  const enSql = sqlEnums.get(nombre);
  if (!enSql || enSql.join() !== valores.join()) {
    erroresEnum++;
    fallo(`[migración] Enum ${nombre}: schema=[${valores}] sql=[${enSql ?? 'ausente'}]`);
  }
}
for (const nombre of sqlEnums.keys()) if (!enums.has(nombre)) (erroresEnum++, fallo(`[migración] Enum ${nombre} sobra en SQL`));
verificar(erroresEnum === 0, `[migración] ${enums.size} enums idénticos entre schema y SQL`);

// --- Tablas y columnas
const tipoEsperado = (f) => {
  if (esEnum(f)) return `"${f.type}"`;
  if (f.dbType) {
    const map = { VarChar: 'VARCHAR', Decimal: 'DECIMAL', Date: 'DATE', Text: 'TEXT', Timestamptz: 'TIMESTAMPTZ' };
    return `${map[f.dbType.name] ?? f.dbType.name.toUpperCase()}${f.dbType.args ? `(${f.dbType.args})` : ''}`;
  }
  if (f.type === 'Int' && f.default === 'autoincrement()') return 'SERIAL';
  return { Int: 'INTEGER', BigInt: 'BIGINT', String: 'TEXT', Boolean: 'BOOLEAN', DateTime: 'TIMESTAMP(3)', Json: 'JSONB', Decimal: 'DECIMAL(65,30)', Float: 'DOUBLE PRECISION' }[f.type];
};
const defaultEsperado = (f) => {
  if (f.default === undefined || f.default === 'autoincrement()') return null;
  if (f.default === 'now()') return 'CURRENT_TIMESTAMP';
  if (esEnum(f)) return `'${f.default}'`;
  return f.default;
};

let erroresTabla = 0;
const errTabla = (msg) => (erroresTabla++, fallo(msg));
for (const model of models.values()) {
  const t = sqlTables.get(model.table);
  if (!t) {
    errTabla(`[migración] Falta CREATE TABLE "${model.table}" (${model.name})`);
    continue;
  }
  const escalares = model.fields.filter((f) => !esRelacion(f));
  for (const f of escalares) {
    const c = t.cols.get(f.column);
    if (!c) {
      errTabla(`[migración] ${model.table}.${f.column}: columna ausente`);
      continue;
    }
    if (c.type !== tipoEsperado(f)) errTabla(`[migración] ${model.table}.${f.column}: tipo ${c.type}, esperado ${tipoEsperado(f)}`);
    if (c.notNull === f.optional) errTabla(`[migración] ${model.table}.${f.column}: NOT NULL=${c.notNull} no coincide con opcional=${f.optional}`);
    const d = defaultEsperado(f);
    const igual = d === null ? c.default === null : c.default !== null && (c.default === d || Number(c.default) === Number(d));
    if (!igual) errTabla(`[migración] ${model.table}.${f.column}: DEFAULT ${c.default}, esperado ${d}`);
  }
  for (const col of t.cols.keys()) if (!escalares.some((f) => f.column === col)) errTabla(`[migración] ${model.table}.${col}: columna sobrante`);

  const pkCols = model.compositeId ? model.compositeId.map((n) => columna(model, n)) : [model.fields.find((f) => f.id).column];
  if (!t.pk || t.pk.name !== `${model.table}_pkey` || t.pk.cols.join() !== pkCols.join()) {
    errTabla(`[migración] ${model.table}: PK esperada ${model.table}_pkey(${pkCols})`);
  }

  const buscarIndice = (unique, cols) => {
    const nombre = `${model.table}_${cols.join('_')}_${unique ? 'key' : 'idx'}`;
    const idx = sqlIndices.find((i) => i.name === nombre);
    if (!idx || idx.unique !== unique || idx.table !== model.table || idx.cols.join() !== cols.join() || idx.where) {
      errTabla(`[migración] Falta índice ${unique ? 'único ' : ''}${nombre}`);
    }
    if (nombre.length > 63) errTabla(`[migración] Nombre de índice > 63 caracteres: ${nombre}`);
  };
  for (const f of model.fields.filter((x) => x.unique)) buscarIndice(true, [f.column]);
  for (const u of model.uniques) buscarIndice(true, u.map((n) => columna(model, n)));
  for (const i of model.indexes) buscarIndice(false, i.map((n) => columna(model, n)));

  for (const f of model.fields.filter((x) => x.relation?.fields)) {
    const destino = models.get(f.type);
    const cols = f.relation.fields.map((n) => columna(model, n));
    const nombre = `${model.table}_${cols.join('_')}_fkey`;
    const accion = { Restrict: 'RESTRICT', Cascade: 'CASCADE', SetNull: 'SET NULL', NoAction: 'NO ACTION', SetDefault: 'SET DEFAULT' }[f.relation.onDelete] ?? (f.optional ? 'SET NULL' : 'RESTRICT');
    const fk = sqlFks.find((x) => x.name === nombre);
    if (!fk) {
      errTabla(`[migración] Falta FK ${nombre}`);
      continue;
    }
    const refCols = f.relation.references.map((n) => columna(destino, n));
    if (fk.table !== model.table || fk.ref !== destino.table || fk.cols.join() !== cols.join() || fk.refCols.join() !== refCols.join()) {
      errTabla(`[migración] FK ${nombre}: destino/columnas no coinciden`);
    }
    if (fk.onDelete !== accion) errTabla(`[migración] FK ${nombre}: ON DELETE ${fk.onDelete}, esperado ${accion}`);
    if (fk.onUpdate !== 'CASCADE') errTabla(`[migración] FK ${nombre}: ON UPDATE ${fk.onUpdate}, esperado CASCADE`);
  }
}
for (const tabla of sqlTables.keys()) if (![...models.values()].some((m) => m.table === tabla)) errTabla(`[migración] Tabla "${tabla}" sobra en SQL`);

const totalFkSchema = [...models.values()].reduce((n, m) => n + m.fields.filter((f) => f.relation?.fields).length, 0);
verificar(totalFkSchema === sqlFks.length, `[migración] Número de claves foráneas: schema=${totalFkSchema}, SQL=${sqlFks.length}`);
verificar(erroresTabla === 0, `[migración] ${models.size} tablas con columnas, tipos, NOT NULL, DEFAULT, PK, índices y FKs idénticos al schema`);

// -----------------------------------------------------------------------------
// 3. Reglas de negocio personalizadas y datos iniciales
// -----------------------------------------------------------------------------
const parcial = (nombre, tabla, cols, where) =>
  sqlIndices.some((i) => i.name === nombre && i.unique && i.table === tabla && i.cols.join() === cols.join() && i.where?.replace(/\s+/g, ' ') === where);

verificar(
  parcial('detalles_prestamo_recurso_activo_key', 'detalles_prestamo', ['recurso_id'], `WHERE "estado" = 'ACTIVO'`),
  '[reglas] Índice único parcial: un recurso no puede tener dos préstamos ACTIVOS',
);
verificar(
  parcial('laboratorios_encargados_vigente_key', 'laboratorios_encargados', ['laboratorio_id', 'usuario_id'], 'WHERE "fecha_fin" IS NULL'),
  '[reglas] Índice único parcial: una asignación vigente por laboratorio y encargado',
);

const CHECKS = {
  prestamos_revisor_distinto_solicitante_chk: 'Conflicto 1: revisor ≠ solicitante',
  prestamos_rol_solicitante_chk: 'Solo ESTUDIANTE/DOCENTE solicitan préstamos',
  prestamos_fecha_devolucion_esperada_chk: 'Fecha de devolución esperada > fecha de solicitud',
  prestamos_motivo_rechazo_chk: 'Rechazo exige motivo',
  detalles_prestamo_devolucion_chk: 'Detalle DEVUELTO exige condición y fecha',
  recursos_baja_chk: 'Recurso DADO_DE_BAJA exige fecha de baja',
  laboratorios_encargados_fechas_chk: 'Fin de asignación ≥ inicio',
  incidencias_cierre_chk: 'Incidencia CERRADA exige fecha de cierre',
  moras_valores_chk: 'Valores de mora coherentes',
  configuracion_sistema_valores_chk: 'Configuración de fila única y valores válidos',
};
for (const [nombre, desc] of Object.entries(CHECKS)) verificar(sqlChecks.has(nombre), `[reglas] CHECK ${nombre} (${desc})`);
verificar(/prestamos_revisor_distinto_solicitante_chk"\s+CHECK \("revisado_por_id" IS NULL OR "revisado_por_id" <> "solicitante_id"\)/.test(sql), '[reglas] El CHECK de segregación compara revisado_por_id con solicitante_id');

const insertRoles = sql.match(/INSERT INTO "roles"[\s\S]*?;/)?.[0] ?? '';
const rolesFaltantes = (enums.get('RolCodigo') ?? []).filter((r) => !insertRoles.includes(`('${r}'`));
verificar(insertRoles && rolesFaltantes.length === 0, `[datos] Se insertan los ${enums.get('RolCodigo')?.length} roles del sistema${rolesFaltantes.length ? ` (faltan: ${rolesFaltantes})` : ''}`);
verificar(/INSERT INTO "configuracion_sistema" \("id", "updated_at"\) VALUES \(1, CURRENT_TIMESTAMP\);/.test(sql), '[datos] Se inserta la fila de configuración por defecto (id = 1)');

// El orden importa: CREATE TYPE -> CREATE TABLE -> índices -> FKs -> reglas -> datos.
const pos = (re) => sql.search(re);
const PARTE2 = /-- Parte 2: SQL personalizado \(no representable/;
verificar(
  pos(PARTE2) > 0 &&
    pos(/CREATE TYPE/) < pos(/CREATE TABLE/) &&
    pos(/CREATE TABLE "configuracion_sistema"/) < pos(/CREATE (UNIQUE )?INDEX/) &&
    pos(/-- AddForeignKey/) < pos(PARTE2) &&
    pos(PARTE2) < pos(/INSERT INTO/),
  '[migración] Orden de sentencias: enums → tablas → índices → FKs → reglas → datos',
);

terminar();

function terminar() {
  const errores = resultados.filter((r) => !r.ok);
  for (const r of resultados) console.log(`${r.ok ? '  ✔' : '  ✘'} ${r.msg}`);
  console.log(`\n${resultados.length - errores.length}/${resultados.length} verificaciones superadas.`);
  process.exit(errores.length ? 1 : 0);
}
