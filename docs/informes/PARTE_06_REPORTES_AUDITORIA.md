# Informe de Ejecución — Parte 6: Reportes, notificaciones y auditoría

**Tareas:** F6.01 (reportes), F6.02 (correo SMTP), F6.03 (auditoría inmutable)  **Agente:** `backend-developer`  **Fecha:** 09/12/2026
**Estado:** Completada con validación pendiente (no se ejecutaron `npm`, tests, `tsc`, ESLint, migraciones ni Docker; solo revisión estática)

> Este informe se reescribió el 09/12/2026 para ajustarlo a la plantilla de `docs/PLAN_POR_PARTES.md` §4. La versión original solo tenía cinco secciones (qué se implementó, tests, revisión estática, riesgos y comandos). Se conserva todo su contenido, reubicado, y se añaden las secciones que faltaban (análisis previo, archivos, decisiones, regresión, commits y traspaso), reconstruidas a partir del commit `4142db6` y del HANDOFF.

---

## 1. Análisis previo

- **Dependencias:** la Parte 5 (préstamos, devolución y mora) y la Parte 4 (inventario), porque los reportes leen `recursos`, `prestamos` y `moras`, y la auditoría debe engancharse a todas las escrituras anteriores.
- **Estructura encontrada:** la tabla `auditoria` ya existía en la migración inicial `20261208000000_init` (B2.01); faltaba hacerla inmutable (Decisión 5: con una migración **nueva**, sin editar la inicial). El servicio de correo no existía y el job de vencimientos (`jobs/vencimientos.job.ts`) solo cambiaba estados.
- **Advertencias heredadas que esta parte debía resolver:** W14 (login, usuarios, inventario y préstamos no se registraban en `auditoria`), Conflicto 7 (la bitácora debe ser inmutable también fuera de la API) y W23 (mora).
- **Estrategia:** servicios por tarea (`reporte.service.ts`, `notificacion.service.ts`, `auditoria.service.ts`), auditoría **dentro de la misma transacción** que el cambio de negocio, y pruebas unitarias con el Prisma falso más pruebas de integración contra PostgreSQL para el trigger.

## 2. Archivos creados / modificados

Todo en el commit `4142db6` (56 archivos, +4004 −229). Resumen por tarea:

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/routes/reporte.routes.ts`, `controllers/reporte.controller.ts`, `dto/reporte.dto.ts`, `services/reporte.service.ts`, `utils/csv.util.ts` | Creados | F6.01: reportes de inventario, préstamos y vencidos en JSON o CSV. |
| `backend/src/services/notificacion.service.ts`, `jobs/notificaciones.job.ts`, `templates/correo/{comun,recordatorio-devolucion,alerta-vencimiento,index}.ts` | Creados | F6.02: correo SMTP con Nodemailer, plantillas y job cada 15 minutos. |
| `backend/prisma/migrations/20261208120000_auditoria_inmutable/migration.sql` | Creado | F6.03: triggers que impiden `UPDATE`, `DELETE` y `TRUNCATE` sobre `auditoria`. |
| `backend/src/services/auditoria.service.ts`, `constants/auditoria.constants.ts`, `controllers/auditoria.controller.ts`, `routes/auditoria.routes.ts`, `dto/auditoria.dto.ts`, `middleware/auditoria.middleware.ts`, `utils/contexto-solicitud.util.ts` | Creados | F6.03: registro, API de solo lectura y contexto de IP y User-Agent. |
| `backend/src/services/{auth,user,categoria,laboratorio,recurso,prestamo,devolucion,mora,configuracion}.service.ts` y sus controladores | Modificados | Enganchan `registrarAuditoria(tx, …)` en las escrituras (W14). |
| `backend/src/app.ts`, `routes/index.ts`, `server.ts`, `config/env.ts`, `dto/comun.dto.ts`, `utils/fechas.util.ts`, `jobs/vencimientos.job.ts` | Modificados | Registro de rutas `/reportes` y `/auditoria`, middleware de contexto, arranque de jobs y variables `SMTP_*`. |
| `docker-compose.yml`, `.env.example` | Modificados | Servicio Mailpit (SMTP 1025, bandeja 8025) y variables de correo. |
| `backend/tests/{auditoria,notificaciones,reportes}.test.ts`, `tests/integracion/auditoria.test.ts` | Creados | 43 pruebas unitarias y 6 de integración. |
| `backend/tests/{categorias,laboratorios,recursos,usuarios,prestamos,devoluciones,mora}.test.ts`, `tests/helpers/prisma-falso.ts`, `tests/integracion/{inventario,prestamos}.test.ts` | Modificados | Adaptados a que las escrituras ahora auditan dentro de la transacción. |
| `docs/CONVENCIONES.md` | Modificado | Convenciones de auditoría y correo. |

## 3. Implementación

### F6.01 — Reportes (`GET /api/reportes/...`)
- `GET /api/reportes/inventario`: recursos con estado. Filtros: `laboratorioId`, `categoriaId`, `estado`, `incluirBajas`.
- `GET /api/reportes/prestamos`: préstamos activos e historial. Filtros: `laboratorioId`, `estado`, `desde`, `hasta`.
- `GET /api/reportes/vencidos`: préstamos vencidos (y activos con fecha ya pasada), con días de retraso y mora estimada.
- Exportación a CSV con el parámetro de formato (`utils/csv.util.ts`). Sin CSV la salida es JSON `{ data, meta }`.
- Los reportes no se paginan: el límite es `MAX_FILAS_REPORTE = 5000`; si se supera, `meta.truncado = true`.

**Permisos:**
- ADMINISTRADOR y AUDITOR: todos los laboratorios.
- ENCARGADO_LAB: solo sus laboratorios. Sin filtro se limita a los suyos; con un laboratorio ajeno responde 403 `LABORATORIO_FUERA_DE_ALCANCE`.
- Estudiante, Docente y Soporte Técnico: 403.

### F6.02 — Correo SMTP
- `enviarRecordatorioDevolucion(email, prestamo)` y `enviarAlertaVencimiento(email, prestamo)` (firmas del plan). Nunca lanzan: si SMTP falla devuelven `false` y registran el error en consola.
- Transporte Nodemailer (`nodemailer` y `@types/nodemailer` en `backend/package.json`).
- Plantillas en `backend/src/templates/correo/` (comunes, recordatorio y alerta).
- Job `jobs/notificaciones.job.ts`, cada 15 minutos, arrancado desde `server.ts`:
  - Recordatorios: préstamos activos que vencen dentro de la ventana configurada, acotada a 24–48 h.
  - Alertas: préstamos vencidos, al solicitante y a los Encargados vigentes de su laboratorio.
- Sin duplicados: cada envío correcto deja una fila en la bitácora (`NOTIFICACION_RECORDATORIO_ENVIADA` / `NOTIFICACION_VENCIMIENTO_ENVIADA`) y se excluyen los préstamos que ya la tienen. Si falla el envío, no se registra y se reintenta en la siguiente ejecución.
- Desarrollo: Mailpit en `docker-compose.yml` (SMTP `1025`, bandeja `http://localhost:8025`). Variables `SMTP_*` en `.env.example`.

### F6.03 — Bitácora de auditoría inmutable
- Modelo `Auditoria` en `schema.prisma` y migración nueva `20261208120000_auditoria_inmutable`. La migración inicial no se modificó (Decisión 5).
- La migración añade un trigger `BEFORE UPDATE OR DELETE ... FOR EACH ROW` y otro `BEFORE TRUNCATE ... FOR EACH STATEMENT`. Ambos lanzan excepción, así que la inmutabilidad vale también fuera de la API (Conflicto 7).
- Registro en la **misma transacción** que el cambio de negocio (`registrarAuditoria(tx, ...)`): si la operación se revierte, tampoco queda el registro. Para avisos que no deben fallar (p. ej. `LOGIN_FALLIDO`), `registrarAuditoriaSinFallar`.
- Acciones cubiertas (W14): login exitoso y fallido; alta, edición, roles y estado de usuarios; altas, ediciones y bajas de inventario; asignación de encargados; solicitud, aprobación, rechazo y devolución de préstamos; cambios de estado de recursos; incidencias; moras; vencimientos masivos.
- IP y User-Agent: `middleware/auditoria.middleware.ts` los guarda en un contexto asíncrono (`utils/contexto-solicitud.util.ts`).
- API de solo lectura: `GET /api/auditoria` (paginada, filtros por usuario, acción, entidad, fechas). Cualquier `POST`, `PUT`, `PATCH` o `DELETE` responde 403 `AUDITORIA_INMUTABLE` y queda registrado como `AUDITORIA_MODIFICACION_DENEGADA`.

## 4. Decisiones y supuestos

1. **Auditoría en los servicios y no en un middleware.** F6.03 pide "registrar automáticamente acciones en endpoints críticos" mediante middleware. Se registra en los servicios, dentro de la transacción, porque un middleware que escribe tras la respuesta no puede garantizar que solo se registren las operaciones confirmadas. El middleware solo captura el contexto de la petición.
2. **Inmutabilidad en la base de datos**, no solo en la API (Conflicto 7): los triggers valen incluso con acceso directo a PostgreSQL con un rol normal.
3. **Reportes sin paginación**, con tope de 5000 filas y la bandera `truncado`, para que la exportación CSV sea completa.
4. **Lectura de reportes:** el plan los reserva a Administradores y Encargados; la matriz da al Auditor lectura global. Se admiten los tres roles (Decisión implícita en `reporte.routes.ts`).
5. **El correo nunca interrumpe la operación**: los envíos devuelven `false` si fallan y se reintentan en la siguiente ejecución del job.
6. **La bitácora sirve también de registro de envíos** (acciones `NOTIFICACION_*_ENVIADA`) para evitar duplicados sin una tabla nueva.

## 5. Pruebas

| Prueba del plan | Test automatizado | Resultado (✔ / ✘ / ⚠️ no ejecutada) |
|---|---|---|
| F6.01: reportes por rol y filtros; CSV; alcance del Encargado | `backend/tests/reportes.test.ts` (12) | ⚠️ no ejecutada |
| F6.02: envío, plantillas, sin duplicados, reintento, fallo de SMTP | `backend/tests/notificaciones.test.ts` (15) | ⚠️ no ejecutada |
| F6.03: registro dentro de la transacción, API de solo lectura, 403 `AUDITORIA_INMUTABLE` | `backend/tests/auditoria.test.ts` (16) | ⚠️ no ejecutada |
| F6.03: `UPDATE`, `DELETE`, `deleteMany` y `TRUNCATE` fallan contra la BD real | `backend/tests/integracion/auditoria.test.ts` (6) | ⚠️ no ejecutada |

Total de la parte: **43 unitarias y 6 de integración**.

```bash
cd backend && npm install && npx prisma generate && npm run typecheck && npm run lint
npx vitest run tests/auditoria.test.ts tests/notificaciones.test.ts tests/reportes.test.ts  # 43 tests
npm test && cd ..                                          # regresión de unitarios
docker compose up -d db && cd backend && npx prisma migrate deploy
npx vitest run --config vitest.integracion.config.ts tests/integracion/auditoria.test.ts  # 6 tests
npm run test:integracion && cd ..
docker compose up -d                                       # Mailpit en http://localhost:8025
```

## 6. Regresión

Revisión estática, sin ejecutar nada:

- Los nombres de campos coinciden con `schema.prisma`. El tipo de `entidadId` (VARCHAR 60), `ip` (45) y `user_agent` (255) coincide con la migración.
- `schema.prisma` y la migración `init` son coherentes con la tabla `auditoria` (índices y FK `ON DELETE RESTRICT`).
- Ningún test ni seed hace `DELETE` ni `TRUNCATE` sobre `auditoria`, así que el trigger no rompe la limpieza de las pruebas de integración.
- Las rutas de `routes/index.ts` están registradas: `/reportes` y `/auditoria`.
- Los jobs están conectados en `server.ts`.
- Las pruebas de las Partes 3 a 5 se modificaron para convivir con la auditoría dentro de las transacciones (`tests/helpers/prisma-falso.ts` y otros siete archivos); no se ha comprobado que sigan pasando.
- **Efecto indirecto verificado con el frontend (09/12/2026):** la interfaz de las Partes 8 a 10 consume `/api/reportes` y `/api/recursos` con los contratos de esta parte; sus 176 pruebas pasan, pero con el backend simulado, así que no prueban la parte 6 real.

## 7. Errores y advertencias

1. **Validación pendiente:** `npm run typecheck`, `lint`, `npm test`, `prisma migrate deploy` y `npm run test:integracion` no se han ejecutado. En el backend no hay `node_modules` ni cliente Prisma generado (comprobado el 09/12/2026).
2. **Muestreo en el job de notificaciones:** `enviarRecordatoriosPendientes` y `enviarAlertasVencimientoPendientes` toman hasta 200 préstamos **antes** de filtrar los ya notificados. Si más de 200 préstamos ya notificados siguen en la ventana, los nuevos no se notifican nunca. Corrección sugerida: excluir los ya notificados en la consulta, no después.
3. **Superusuario de PostgreSQL:** puede desactivar el trigger. En producción la aplicación debe usar un rol sin esos privilegios (K11.03).
4. **Tope de 5000 filas** en reportes: si se trunca, hay que acotar los filtros.
5. **Incidencias sin cerrar (W16):** se abren, pero no hay endpoint para cerrarlas todavía.
6. **Sin interfaz de auditoría:** `GET /api/auditoria` existe, pero ninguna pantalla lo consume (el plan no la incluye).

## 8. Commits

| Hash o "pendiente" | Mensaje |
|---|---|
| `4142db6` | `plan 5, all backend changes on all modules of the proyect` (commit manual del usuario; contiene todo el código y las pruebas de la parte; no sigue Conventional Commits, como W19 y W22) |
| `6f42d61` | `part 6 and 7, changes  on the main view and back-end behaivor` (versión original de este informe, junto con la Parte 7) |
| pendiente | `docs(parte-10): agregar informe de la parte 10 y corregir handoff e informes` (reescritura de este informe) |

## 9. Traspaso a la siguiente parte

- **Para el frontend (Partes 8 a 10):** el contrato de `/api/reportes/*` (`{ data, meta: { total, truncado, generadoEn, laboratorios, … } }` y `formato=csv` con `separador`) está tipado en `frontend/src/types/api.ts` y lo usa la Parte 10.
- **Para la Parte 11:** validar el backend entero antes de integrar (§5); corregir el muestreo del job (§7.2); usar un rol de PostgreSQL sin privilegios para el trigger (§7.3) y un servidor SMTP real en `docker-compose.prod.yml` (K11.03: "los correos de notificación llegan en el entorno de prueba").
- **Cualquier escritura nueva** debe auditarse con `registrarAuditoria(tx, …)` dentro de su transacción (W14).
