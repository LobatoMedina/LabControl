# Informe — Parte 6: Reportes, notificaciones y auditoría

**Tareas:** F6.01 (reportes), F6.02 (correo SMTP), F6.03 (auditoría inmutable)
**Commit de implementación:** `4142db6` ("plan 5, all backend changes on all modules of the proyect")
**Estado:** 🟡 Implementada y revisada leyendo el código. **Tests y `tsc` sin ejecutar** (sin permiso para `npm` ni `docker` en esta sesión).

---

## 1. Qué se implementó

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

**Nota sobre el plan:** F6.03 pide "registrar automáticamente acciones en endpoints críticos" mediante middleware. Se optó por registrar en los servicios, dentro de la transacción, porque un middleware que escribe tras la respuesta no puede garantizar que solo se registren las operaciones confirmadas. El middleware solo captura el contexto de la petición.

---

## 2. Tests escritos (sin ejecutar)

| Archivo | Tipo | Casos |
|---|---|---|
| `backend/tests/auditoria.test.ts` | Unitario | 16 |
| `backend/tests/notificaciones.test.ts` | Unitario | 15 |
| `backend/tests/reportes.test.ts` | Unitario | 12 |
| `backend/tests/integracion/auditoria.test.ts` | Integración (PostgreSQL real) | 6 |

Total de la parte: **43 unitarios y 6 de integración**. Incluyen la comprobación de que `update`, `delete`, `deleteMany` y `TRUNCATE` fallan contra la BD real.

---

## 3. Revisión estática realizada

- Los nombres de campos coinciden con `schema.prisma`. El tipo de `entidadId` (VARCHAR 60), `ip` (45) y `user_agent` (255) coincide con la migración.
- `schema.prisma` y la migración `init` son coherentes con la tabla `auditoria` (índices y FK `ON DELETE RESTRICT`).
- Ningún test ni seed hace `DELETE` ni `TRUNCATE` sobre `auditoria`, así que el trigger no rompe la limpieza de tests de integración.
- Las rutas de `routes/index.ts` están registradas: `/reportes` y `/auditoria`.
- Los jobs están conectados en `server.ts`.

---

## 4. Riesgos y limitaciones conocidas

1. **Validación pendiente:** `npm run typecheck`, `lint`, `npm test`, `prisma migrate deploy` y `npm run test:integracion` no se han ejecutado. Es el primer paso de la siguiente sesión con permisos.
2. **Muestreo en el job de notificaciones:** `enviarRecordatoriosPendientes` y `enviarAlertasVencimientoPendientes` toman hasta 200 préstamos **antes** de filtrar los ya notificados. Si más de 200 préstamos ya notificados siguen en la ventana, los nuevos no se notifican nunca. Corrección sugerida: excluir los ya notificados en la consulta, no después.
3. **Superusuario de PostgreSQL:** puede desactivar el trigger. En producción la aplicación debe usar un rol sin esos privilegios (K11.03).
4. **Tope de 5000 filas** en reportes: si se trunca, hay que acotar los filtros.
5. **Incidencias sin cerrar (W16):** se abren, pero no hay endpoint para cerrarlas todavía.

---

## 5. Comandos de validación

```bash
cd backend && npm install && npx prisma generate && npm run typecheck && npm run lint
npx vitest run tests/auditoria.test.ts tests/notificaciones.test.ts tests/reportes.test.ts  # 43 tests
npm test && cd ..                                          # regresión de unitarios
docker compose up -d db && cd backend && npx prisma migrate deploy
npx vitest run --config vitest.integracion.config.ts tests/integracion/auditoria.test.ts  # 6 tests
npm run test:integracion && cd ..
docker compose up -d                                       # Mailpit en http://localhost:8025
```
