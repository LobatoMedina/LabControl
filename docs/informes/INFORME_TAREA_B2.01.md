# Informe de Ejecución — Tarea B2.01

**Proyecto:** UniHelp — Sistema de Inventario y Control de Préstamos de Recursos de Laboratorios Universitarios  
**Tarea ejecutada:** B2.01 — Diseñar e implementar el esquema de base de datos (Prisma schema)  
**Posición en el plan:** Tarea n.º 3 (A1.01 → A1.02 → **B2.01**)  
**Fecha:** 08/12/2026  
**Estado:** Implementada — verificación contra PostgreSQL **pendiente** (ver §6)

---

## 1. Análisis previo

### 1.1 Estructura del proyecto antes de la tarea

```
Proyecto/
├── matriz_actores.md
├── PLAN_DESARROLLO.md
├── PROPUESTA_ARQUITECTURA.MD
└── PROPUESTA_STACK.MD
```

- Repositorio Git inicializado en `master`, **sin commits**; los 4 documentos están sin seguimiento (*untracked*).
- No existen `backend/`, `frontend/`, `docker/`, `package.json`, `docker-compose.yml` ni `.env.example`.

### 1.2 Dependencias

| Dependencia | Estado | Impacto |
|---|---|---|
| A1.01 — Estructura del repositorio | **No ejecutada** | Se crea solo `backend/prisma/` (lo exigido por B2.01). No se crean `package.json`, `.gitignore` ni `.env.example` para no invadir A1.01. |
| A1.02 — Docker + PostgreSQL | **No ejecutada** | No hay base de datos para ejecutar `prisma migrate dev/deploy`. |
| Paquetes npm (`prisma`, `@prisma/client`) | No instalados (se instalan en B2.02) | No es posible ejecutar `prisma validate` ni `prisma generate`. |
| Herramientas del entorno | Node.js v24.18.0 disponible. En esta sesión, `npm`, `npx`, `docker` y la ejecución de scripts de Node requieren aprobación manual. | No se pudo ejecutar ninguna prueba automatizada (ver §5). |

### 1.3 Estrategia de implementación

1. Modelar las entidades exigidas por B2.01 y las que derivan de los requisitos aprobados en `matriz_actores.md` y en tareas posteriores del plan (E5.03 exige mora e incidencias).
2. Escribir `schema.prisma` con relaciones, restricciones únicas, valores por defecto e índices.
3. Escribir la migración inicial en el formato exacto que genera `prisma migrate dev --name init` (enums → tablas → índices → FKs), más una sección de **SQL personalizado** para reglas que Prisma no puede expresar (índices parciales, CHECKs) y datos de catálogo.
4. Crear un verificador estático sin dependencias que compruebe la equivalencia schema ↔ SQL, para ejecutarlo en cuanto el entorno lo permita.

---

## 2. Archivos creados / modificados

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/prisma/schema.prisma` | Creado | Esquema Prisma: 9 enums, 13 modelos, 20 relaciones. |
| `backend/prisma/migrations/migration_lock.toml` | Creado | Bloqueo de proveedor `postgresql` (archivo estándar de Prisma Migrate). |
| `backend/prisma/migrations/20261208000000_init/migration.sql` | Creado | Migración inicial: DDL + reglas personalizadas + datos de catálogo. |
| `backend/prisma/scripts/verificar-esquema.mjs` | Creado | Verificador estático schema ↔ migración (Node puro, sin dependencias). |
| `docs/informes/INFORME_TAREA_B2.01.md` | Creado | Este informe. |

**No se modificó ningún archivo existente.** Los 4 documentos de diseño quedan intactos.

---

## 3. Modelo de datos implementado

### 3.1 Entidades (13 modelos → 13 tablas)

| Modelo | Tabla | Propósito | Origen |
|---|---|---|---|
| `Usuario` | `usuarios` | Cuentas (correo único, hash de contraseña, estado ACTIVO/INACTIVO/BLOQUEADO). | B2.01, C3.01, Conflicto 6 |
| `Rol` | `roles` | Catálogo de los 6 roles. | B2.01, matriz §1 |
| `UsuarioRol` | `usuarios_roles` | N:M usuario-rol (doble rol Estudiante + Docente). | Conflicto 3 |
| `Laboratorio` | `laboratorios` | Laboratorios (código y nombre únicos, baja lógica con `activo`). | B2.01, D4.01 |
| `LaboratorioEncargado` | `laboratorios_encargados` | Historial de asignación de encargados (`fecha_fin` nula = vigente). | Conflictos 2 y 8 |
| `Categoria` | `categorias` | Categorías de recurso. | B2.01, D4.01 |
| `Recurso` | `recursos` | Inventario: código interno, serie, estado, laboratorio, categoría, baja lógica. | B2.01, D4.02 |
| `Prestamo` | `prestamos` | Orden de préstamo: solicitante, rol del solicitante, laboratorio, revisor, motivo de rechazo, receptor de la devolución. | B2.01, E5.01–E5.03 |
| `DetallePrestamo` | `detalles_prestamo` | Recursos de cada préstamo y su condición al devolverse. | B2.01, Conflicto 4 |
| `Mora` | `moras` | Mora calculada por el sistema (1:1 con préstamo). | E5.01, E5.03, Conflicto 5 |
| `Incidencia` | `incidencias` | Daño/pérdida/mantenimiento: la reporta el Encargado y la cierra Soporte. | E5.03, Conflicto 9 |
| `Auditoria` | `auditoria` | Bitácora (solo inserción, sin `updated_at`). | B2.01, F6.03 |
| `ConfiguracionSistema` | `configuracion_sistema` | Parámetros globales en fila única: plazos, mora por día, días de gracia, recordatorios. | B2.01, matriz §2.4 |

### 3.2 Enumeraciones

`RolCodigo`, `EstadoUsuario`, `EstadoRecurso`, `EstadoPrestamo`, `EstadoDetallePrestamo`, `CondicionRecurso`, `EstadoMora`, `TipoIncidencia`, `EstadoIncidencia`.

### 3.3 Restricciones e integridad

- **Claves foráneas (20):** `ON DELETE RESTRICT` por defecto, porque los registros de negocio no se eliminan, solo se dan de baja lógica. Excepciones:
  - `usuarios_roles.usuario_id` → `CASCADE` (tabla de unión).
  - `detalles_prestamo.prestamo_id` → `CASCADE` (composición).
  - `configuracion_sistema.actualizado_por_id` → `SET NULL`.
- **Únicas (11):** `correo`, `codigo_institucional`, `roles.codigo`, `roles.nombre`, `laboratorios.codigo`, `laboratorios.nombre`, `categorias.nombre`, `codigo_interno`, `numero_serie`, `moras.prestamo_id`, `(prestamo_id, recurso_id)`.
- **Índices (17):** sobre FKs y filtros frecuentes (estado, laboratorio, vencimientos, auditoría por entidad y fecha).

### 3.4 Reglas de negocio en SQL personalizado (no representables en Prisma)

| Objeto | Regla | Fuente |
|---|---|---|
| `detalles_prestamo_recurso_activo_key` (índice único parcial) | Un recurso no puede estar en dos préstamos ACTIVOS a la vez. | PROPUESTA_STACK §5.4 |
| `laboratorios_encargados_vigente_key` (índice único parcial) | Una sola asignación vigente por (laboratorio, encargado). | Conflicto 8 |
| `prestamos_revisor_distinto_solicitante_chk` | Quien aprueba o rechaza no puede ser el solicitante. | Conflicto 1, E5.02 |
| `prestamos_rol_solicitante_chk` | Solo ESTUDIANTE o DOCENTE solicitan préstamos. | Matriz §3 |
| `prestamos_fecha_devolucion_esperada_chk` | La devolución esperada debe ser posterior a la solicitud. | E5.01 |
| `prestamos_motivo_rechazo_chk` | Un préstamo RECHAZADO exige motivo. | Matriz §2.3, E5.02 |
| `detalles_prestamo_devolucion_chk` | Un detalle DEVUELTO exige condición y fecha. | E5.03 |
| `recursos_baja_chk` | DADO_DE_BAJA exige `fecha_baja`. | D4.02 |
| `laboratorios_encargados_fechas_chk` | `fecha_fin` ≥ `fecha_asignacion`. | Conflicto 8 |
| `incidencias_cierre_chk` | Una incidencia CERRADA exige `fecha_cierre`. | Conflicto 9 |
| `moras_valores_chk` | Días > 0 y montos ≥ 0. | Conflicto 5 |
| `configuracion_sistema_valores_chk` | Fila única (`id = 1`) y parámetros válidos. | Matriz §2.4 |

### 3.5 Datos iniciales incluidos en la migración

- Los **6 roles** del sistema (`ESTUDIANTE`, `DOCENTE`, `ENCARGADO_LAB`, `ADMINISTRADOR`, `AUDITOR`, `SOPORTE_TECNICO`).
- La fila de **configuración por defecto**: 3 días estudiante, 7 días docente, 5 recursos por préstamo, 0 días de gracia, 1.00 de mora por día, recordatorio 24 h antes.

---

## 4. Decisiones de diseño y supuestos

1. **"Tarea número 3"** se interpretó como la tercera tarea en el orden del plan: **B2.01**.
2. **Un préstamo pertenece a un solo laboratorio** (`prestamos.laboratorio_id`), para que un único Encargado pueda aprobarlo (E5.02) y la bandeja se filtre por laboratorio (I9.01). El servicio de E5.01 deberá validar que todos los recursos de la orden son del mismo laboratorio.
3. **VENCIDO** se modela como estado de `Prestamo` para facilitar los reportes (F6.01). El cambio ACTIVO → VENCIDO lo hará el sistema (servicio o tarea programada en E5.03/F6.02).
4. **Se añadieron `Mora` e `Incidencia`**, aunque B2.01 no las nombra, porque E5.01 (bloqueo por mora activa) y E5.03 (se crea incidencia) las necesitan.
5. **RBAC por rol, no por permiso granular:** el plan (C3.02) usa `checkRole` por rol, así que no se creó tabla de permisos.
6. **IDs `Int autoincrement`** (no UUID) por simplicidad y coherencia con las rutas del plan (`/api/prestamos/:id`). `Auditoria.id` también es `Int` para evitar los problemas de serialización JSON de `BigInt` en Express.
7. **Fuera de alcance (pendiente para F6.03):** el trigger de inmutabilidad de `auditoria` (bloquear UPDATE/DELETE), el servicio y el middleware. Aquí solo se crea la tabla, para no adelantar otra tarea.
8. **Versión de Prisma:** el schema usa el generador clásico `prisma-client-js` y `url = env("DATABASE_URL")` en el `datasource` (Prisma 5/6). **Si en B2.02 se instala Prisma 7+**, la URL de conexión debe moverse a `prisma.config.ts` y el generador puede cambiar. Recomendación: fijar `prisma@6` y `@prisma/client@6` en B2.02, o adaptar estas dos líneas.

---

## 5. Pruebas ejecutadas y resultados

### 5.1 Pruebas que el plan exige para B2.01

| Prueba del plan | Resultado |
|---|---|
| Ejecutar `prisma migrate deploy` contra PostgreSQL en Docker y verificar que se crean las tablas | ⚠️ **No ejecutada.** No existe el entorno Docker (A1.02) ni Prisma instalado (B2.02), y en esta sesión `docker`/`npm`/`npx` requieren aprobación manual. |
| Verificar que las claves foráneas y restricciones están activas | ⚠️ **No ejecutada** contra la BD, por el mismo motivo. Se verificó estáticamente (§5.2). |

### 5.2 Verificación realizada (revisión estática)

Tampoco se permitió ejecutar el script `verificar-esquema.mjs`. Se hizo una revisión manual cruzada, respaldada por conteos con búsqueda de patrones en ambos archivos:

| Verificación | Schema | SQL | Resultado |
|---|---|---|---|
| Enums | 9 | 9 `CREATE TYPE` (mismos valores y orden) | ✔ |
| Modelos / tablas | 13 | 13 `CREATE TABLE` | ✔ |
| Columnas, tipos, NOT NULL y DEFAULT, por tabla | Revisión campo a campo | Coinciden | ✔ |
| Índices únicos (`@unique` + `@@unique`) | 10 + 1 = 11 | 11 | ✔ |
| Índices (`@@index`) | 17 | 17 | ✔ |
| Relaciones con FK (`fields: [...]`) | 20 | 20 `FOREIGN KEY` | ✔ |
| Acciones `ON DELETE` (2 CASCADE, 1 SET NULL, 17 RESTRICT) | Explícitas | Coinciden | ✔ |
| Total de elementos (índices + FKs) | 48 | 50 = 48 + 2 índices parciales personalizados | ✔ |
| Relaciones con nombre (Usuario↔Prestamo ×3, Usuario↔Incidencia ×2) emparejadas en ambos lados | ✔ | — | ✔ |
| Relación 1:1 `Prestamo`↔`Mora` con FK `@unique` | ✔ | `moras_prestamo_id_key` | ✔ |
| Nombres de índices/constraints ≤ 63 caracteres (límite de PostgreSQL) | — | Máximo 46 | ✔ |
| Archivos existentes no modificados | — | — | ✔ |

### 5.3 Defecto encontrado y corregido durante la verificación

- **`verificar-esquema.mjs`:** la comprobación de orden de sentencias buscaba el texto `Parte 2`, que también aparece en la cabecera del SQL, y habría dado un falso negativo. Se corrigió buscando el marcador completo de la sección.

### 5.4 Errores y advertencias

| Tipo | Descripción |
|---|---|
| ⚠️ Advertencia | Las dependencias A1.01 y A1.02 no están ejecutadas. B2.01 queda implementada pero **no se pudo aplicar a una BD real**. |
| ⚠️ Advertencia | Ni la herramienta oficial (`prisma validate`) ni el verificador propio se ejecutaron. La validación es solo por revisión. |
| ⚠️ Advertencia | Los índices parciales y los CHECKs no aparecen en `schema.prisma` (Prisma no los soporta), solo en la migración. Si en el futuro se regenera la migración desde cero, hay que conservar la "Parte 2" del SQL. |
| ⚠️ Advertencia | Compatibilidad con Prisma 7+ (ver §4, punto 8). |
| ✔ Errores | No se detectaron errores en la revisión. |

---

## 6. Pasos para completar la validación (cuando exista el entorno)

Desde `backend/`, con PostgreSQL levantado (A1.02) y Prisma instalado (B2.02):

```bash
# 1. Verificador estático (no necesita BD ni dependencias)
node prisma/scripts/verificar-esquema.mjs

# 2. Validación oficial del schema
npx prisma validate
npx prisma format --check

# 3. Aplicar la migración inicial a la BD de Docker
npx prisma migrate deploy

# 4. Confirmar que el schema y la migración no tienen diferencias (debe indicar "No difference detected")
npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url "$SHADOW_DATABASE_URL"
```

Comprobaciones SQL sugeridas (`psql`):

```sql
\dt                                               -- 13 tablas + _prisma_migrations
SELECT codigo FROM roles;                         -- 6 roles
SELECT * FROM configuracion_sistema;              -- 1 fila
SELECT conname, contype FROM pg_constraint
 WHERE conrelid = 'prestamos'::regclass;          -- FKs (f) y CHECKs (c)
-- Debe FALLAR (segregación de funciones):
-- UPDATE prestamos SET revisado_por_id = solicitante_id WHERE id = <id>;
```

---

## 7. Próxima tarea (no ejecutada)

Según el plan, la siguiente es **B2.02 — Configurar Prisma Client y conexión a la base de datos**. Las tareas **A1.01** y **A1.02** siguen pendientes y son prerrequisito para validar B2.01 contra PostgreSQL. **No se continuará sin autorización.**
