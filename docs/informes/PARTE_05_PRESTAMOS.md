# Informe de Ejecución — Parte 05: Préstamos (solicitud, aprobación/rechazo, devolución y mora)

**Tareas:** E5.01, E5.02, E5.03  **Agente:** `backend-developer`  **Fecha:** 08/12/2026
**Estado:** Completada con validación pendiente (no se pudieron ejecutar `npm`, tests, `tsc`, ESLint ni Docker)

## 1. Análisis previo

- **Lectura:** `docs/HANDOFF.md` (decisiones 1–33; W12, W14, W15, W16, W18), `docs/CONVENCIONES.md`, `docs/PLAN_POR_PARTES.md` §2 y §4, `PLAN_DESARROLLO.md` (E5.01–E5.03 y, para no dejar huecos, H8.02–H8.03 e I9.01–I9.03, que consumen esta API), `matriz_actores.md` (§2, §3 y Conflictos 1, 3, 4, 5, 6, 8 y 9) y `docs/informes/PARTE_04_INVENTARIO.md` §9.
- **Esquema:** `schema.prisma` ya tenía todo lo necesario: `Prestamo` (con `rolSolicitante`, `revisadoPorId`, `recibidoPorId`, `motivoRechazo`, `fechaDevolucionReal`), `DetallePrestamo` (con `condicionDevolucion`), `Mora` (1:1 con el préstamo), `Incidencia` y `ConfiguracionSistema` (plazos por rol, máximo de recursos, días de gracia y monto por día). La migración inicial aporta los CHECK `prestamos_revisor_distinto_solicitante_chk` (Conflicto 1), `prestamos_rol_solicitante_chk`, `prestamos_fecha_devolucion_esperada_chk`, `prestamos_motivo_rechazo_chk`, `detalles_prestamo_devolucion_chk` y `moras_valores_chk`, y el índice parcial `detalles_prestamo_recurso_activo_key`. **No se modificó el esquema ni se creó ninguna migración** (por eso `tests/integracion/base-datos.test.ts`, que cuenta 10 CHECK y 2 índices parciales, sigue siendo válido).
- **Código reutilizado:** `asegurarLaboratorioActivo` (laboratorio.service), `tieneAlcanceLaboratorio`, `tieneAlgunRol` y `esAdministrador` (rbac.util), `checkRole` / `checkRoleEstricto` + `ROLES_SOLICITANTES`, `AppError` y subclases, `idDto`, `idCuerpoDto`, `idParamDto`, `paginacionDto` y `booleanoQueryDto` (comun.dto), `modeloFalso()` del Prisma falso y las fábricas `filaRecurso`, `filaLaboratorio` y `filaUsuario`.
- **Dependencias:** ninguna nueva. El job de vencimientos usa `setInterval` de Node.
- **Permisos del entorno:** solo leer y escribir archivos y `git status`/`git log`/`git show`. `npm test` se intentó una vez y requiere aprobación; no se reintentó.
- **Commit del usuario durante la sesión:** mientras se trabajaba, el usuario creó el commit `a59f60d` ("PART 4, generation of the part of devolution, and lending section"), que incluye **todo el código de `backend/src` de esta parte** (en su versión final), los cambios de `tests/helpers/`, los pendientes de la Parte 4 (filas 19 y 20) y `frontend/package-lock.json`. Quedaron fuera los tests nuevos, `docs/CONVENCIONES.md`, este informe y el HANDOFF (ver §8).

## 2. Archivos creados / modificados

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/dto/prestamo.dto.ts` | Creado (en `a59f60d`) | `ESTADOS_PRESTAMO`, `crearPrestamoDto` (recursos únicos 1–20, fecha ISO con zona, `proposito`, `rolSolicitante`), `aprobarPrestamoDto` (vacío), `rechazarPrestamoDto` (`motivo` ≤ 500) y `listarPrestamosDto` (`estado`, `laboratorioId`, `propios`). |
| `backend/src/dto/devolucion.dto.ts` | Creado (en `a59f60d`) | `registrarDevolucionDto` (un elemento por recurso con `condicion` BUENO/DANADO/PERDIDO; `observaciones` obligatoria si no es BUENO) y `resolverMoraDto` (PAGADA/CONDONADA; condonar exige motivo). |
| `backend/src/services/configuracion.service.ts` | Creado (en `a59f60d`) | `obtenerConfiguracion()`: lee la fila 1 de `configuracion_sistema` (con valores por defecto si falta) y convierte el `Decimal` a número. |
| `backend/src/services/mora.service.ts` | Creado (en `a59f60d`) | `calcularMora` (pura), `marcarPrestamosVencidos`, `obtenerMorosidad`, `resolverMora`, `SELECT_MORA` y `MS_POR_DIA`. |
| `backend/src/services/prestamo.service.ts` | Creado (en `a59f60d`) | `crearPrestamo`, `listarPrestamos`, `obtenerPrestamo`, `aprobarPrestamo`, `rechazarPrestamo`; exporta `SELECT_PRESTAMO`, `PrestamoApi`, `buscarPrestamo`, `asegurarGestionLaboratorio` (W15), `estaEnCurso` y `ESTADOS_PRESTAMO_EN_CURSO`. |
| `backend/src/services/devolucion.service.ts` | Creado (en `a59f60d`) | `registrarDevolucion` (transacción: préstamo, detalles, recursos, incidencias y mora), `ESTADO_RECURSO_POR_CONDICION` y `SELECT_INCIDENCIA`. |
| `backend/src/controllers/prestamo.controller.ts` | Creado (en `a59f60d`) | Valida con los DTOs y da formato `{ data }` / `{ data, meta }`. |
| `backend/src/controllers/devolucion.controller.ts` | Creado (en `a59f60d`) | Devolución y resolución de mora. |
| `backend/src/routes/prestamo.routes.ts` | Creado (en `a59f60d`) | `POST /`, `GET /`, `GET /:id`, `PUT /:id/aprobar`, `PUT /:id/rechazar`. |
| `backend/src/routes/devolucion.routes.ts` | Creado (en `a59f60d`) | `POST /:id/devolucion` y `PATCH /:id/mora`, con `autenticar` por ruta. |
| `backend/src/routes/index.ts` | Modificado (en `a59f60d`) | Monta `devolucionRouter` y `prestamoRouter` en `/prestamos` (en ese orden). |
| `backend/src/jobs/vencimientos.job.ts` | Creado (en `a59f60d`) | `revisarVencimientos` (nunca lanza) e `iniciarRevisionVencimientos(intervaloMs)` (cada 15 min, `unref()`, devuelve la función para detenerlo). |
| `backend/src/server.ts` | Modificado (en `a59f60d`) | Arranca el job de vencimientos después de `listen`. |
| `backend/tests/helpers/prisma-falso.ts` | Modificado (en `a59f60d`) | `modeloFalso()` añade `findUniqueOrThrow`; `prestamo` y `detallePrestamo` pasan a `modeloFalso()` (siguen teniendo `count` y `findMany`); nuevos `mora`, `incidencia` y `configuracionSistema`. |
| `backend/tests/helpers/fabricas.ts` | Modificado (en `a59f60d`) | `FECHA_FUTURA`, `filaPrestamo` (forma de `SELECT_PRESTAMO`, detalles coherentes con el estado) y `filaMora`. |
| `backend/tests/prestamos.test.ts` | **Creado (pendiente de commit)** | 31 tests de API: E5.01, consulta y E5.02. |
| `backend/tests/devoluciones.test.ts` | **Creado (pendiente de commit)** | 12 tests de API: E5.03 y resolución de mora. |
| `backend/tests/mora.test.ts` | **Creado (pendiente de commit)** | 6 tests: cálculo de mora, `marcarPrestamosVencidos` y job. |
| `backend/tests/integracion/prestamos.test.ts` | **Creado (pendiente de commit)** | 8 tests contra PostgreSQL, 2 de ellos de concurrencia. |
| `docs/CONVENCIONES.md` | **Modificado (pendiente de commit)** | §2: nueva carpeta `src/jobs/`. |
| `docs/informes/PARTE_05_PRESTAMOS.md` | **Creado (pendiente de commit)** | Este informe. |
| `docs/HANDOFF.md` | **Modificado (pendiente de commit)** | Estado, decisiones 34–45, advertencias, commits y validación. |

## 3. Implementación

### Endpoints

Todas las rutas requieren `Authorization: Bearer <jwt>` (si falta → 401 `TOKEN_REQUERIDO`).

| Método y ruta | Quién | Respuesta y reglas |
|---|---|---|
| `POST /api/prestamos` | ESTUDIANTE o DOCENTE (`checkRoleEstricto`; el ADMINISTRADOR **no**) | 201 `{ data: prestamo }` PENDIENTE. Cuerpo: `recursos: number[]`, `fechaDevolucionEsperada` (ISO 8601 con zona), `proposito?`, `rolSolicitante?`. Errores: 403 `USUARIO_NO_ACTIVO` (W12), 403 `ROL_INSUFICIENTE` / `ROL_SOLICITANTE_NO_ASIGNADO`, 400 `ROL_SOLICITANTE_REQUERIDO`, 400 `USUARIO_CON_PRESTAMOS_VENCIDOS` / `USUARIO_CON_MORA`, 400 `PRESTAMO_DEMASIADOS_RECURSOS`, `FECHA_DEVOLUCION_INVALIDA`, `PRESTAMO_PLAZO_EXCEDIDO`, 404 `RECURSO_NO_ENCONTRADO`, 400 `PRESTAMO_VARIOS_LABORATORIOS`, 400 `PRESTAMO_RECURSO_NO_DISPONIBLE`, 409 `LABORATORIO_INACTIVO`, 409 `SOLICITUD_DUPLICADA` |
| `GET /api/prestamos?pagina&porPagina&estado&laboratorioId&propios` | ESTUDIANTE, DOCENTE, ENCARGADO_LAB, AUDITOR, ADMINISTRADOR (Soporte → 403) | `{ data, meta }`, más recientes primero. Alcance: Admin y Auditor todos; Encargado los de sus laboratorios (JWT) y los suyos; Estudiante/Docente los suyos. `propios=true` → solo los suyos. Antes marca los vencidos |
| `GET /api/prestamos/:id` | Mismos roles | `{ data }` con `detalles[].recurso`, `solicitante`, `revisadoPor`, `recibidoPor`, `laboratorio`, `mora` y `moraEstimada` (si está ACTIVO o VENCIDO). 403 `PRESTAMO_FUERA_DE_ALCANCE`, 404 `PRESTAMO_NO_ENCONTRADO` |
| `PUT /api/prestamos/:id/aprobar` | ENCARGADO_LAB del laboratorio (asignación vigente en la BD) y ADMINISTRADOR | `{ data: prestamo }` ACTIVO. Cuerpo vacío. 403 `REVISION_PROPIA_PROHIBIDA` (Conflicto 1), 403 `LABORATORIO_FUERA_DE_ALCANCE`, 403 `ENCARGADO_NO_VIGENTE` (W15), 409 `PRESTAMO_NO_PENDIENTE`, 409 `PRESTAMO_FECHA_VENCIDA`, 409 `SOLICITANTE_NO_ACTIVO` / `SOLICITANTE_CON_MORA`, 409 `RECURSO_YA_NO_DISPONIBLE` |
| `PUT /api/prestamos/:id/rechazar` | Ídem | `{ motivo }` obligatorio → RECHAZADO con `motivoRechazo`; detalles RECHAZADOS. Mismos 403/409 de revisión |
| `POST /api/prestamos/:id/devolucion` | ENCARGADO_LAB del laboratorio (asignación vigente) y ADMINISTRADOR | `{ detalles: [{ recursoId, condicion, observaciones? }], observaciones? }` → `{ data: { prestamo, retraso, mora, incidencias } }`. 403 `DEVOLUCION_PROPIA_PROHIBIDA`, 403 de alcance/W15, 409 `PRESTAMO_NO_DEVOLVIBLE`, 400 `DEVOLUCION_INCOMPLETA`, 400 `RECURSO_NO_PERTENECE_AL_PRESTAMO` |
| `PATCH /api/prestamos/:id/mora` | ADMINISTRADOR | `{ estado: PAGADA \| CONDONADA, observaciones? }` (condonar exige motivo) → `{ data: mora }`. 404 `MORA_NO_ENCONTRADA`, 409 `MORA_YA_RESUELTA` |

### E5.01 — Solicitud (`prestamo.service.ts › crearPrestamo`)

Orden de comprobaciones: (1) **W12**: lee el usuario en la BD; si no está ACTIVO → 403; (2) **Conflicto 3**: el rol se resuelve con los roles **actuales de la BD** (no los del JWT); (3) **morosidad** (matriz §2.1/§2.2): préstamos VENCIDOS o ACTIVOS fuera de plazo (no depende del job) y moras PENDIENTES → 400; (4) **límites de `configuracion_sistema`**: máximo de recursos, fecha futura y plazo máximo según el rol (3 días Estudiante, 7 Docente por defecto); (5) **recursos**: existen, son de **un solo laboratorio** (decisión 3) y están **DISPONIBLES** (lo que excluye PRESTADO, EN_REPARACION, PERDIDO y DADO_DE_BAJA); (6) laboratorio activo (`asegurarLaboratorioActivo`); (7) sin solicitud PENDIENTE repetida del mismo recurso por el mismo usuario. Se crea con un solo INSERT con detalles anidados; `fechaSolicitud` se fija en el servicio para que el CHECK de fechas use la misma hora que la validación.

### E5.02 — Aprobación y rechazo

- **Revisor:** primero la segregación (Conflicto 1, sin consultar la BD); después `asegurarGestionLaboratorio`: el ADMINISTRADOR pasa; el Encargado necesita el laboratorio en su JWT (403 `LABORATORIO_FUERA_DE_ALCANCE`) **y** una asignación vigente en la BD con la cuenta ACTIVA: `laboratorioEncargado.findFirst({ where: { laboratorioId, usuarioId, fechaFin: null, usuario: { estado: 'ACTIVO' } } })` (W15, y de paso W18 para Encargados bloqueados).
- **Antes de la transacción:** PENDIENTE (409), fecha esperada aún futura (409) y solicitante ACTIVO y sin morosidad (matriz §2.3: "solo si el solicitante no está moroso").
- **Transacción de aprobación** con UPDATE condicionados: (1) `prestamo.updateMany({ id, estado: PENDIENTE } → ACTIVO, revisadoPorId, fechaRevision)` → si `count = 0` otra revisión se adelantó (409); (2) relectura de los recursos: si alguno no está DISPONIBLE → 409 con detalles; (3) `recurso.updateMany({ id in, estado: DISPONIBLE } → PRESTADO)` → si `count` no coincide, otra aprobación concurrente se llevó un recurso (409, se revierte todo); (4) detalles PENDIENTE → ACTIVO (el índice parcial `detalles_prestamo_recurso_activo_key` es la última defensa: P2002 → 409 `REGISTRO_DUPLICADO`).
- **Rechazo:** misma validación de revisor; en una transacción, `updateMany` condicionado → RECHAZADO con `motivoRechazo` y detalles RECHAZADOS. No toca los recursos.

### E5.03 — Devolución y mora

- **Devolución total** (`devolucion.service.ts`): hay que indicar la condición de **cada** detalle ACTIVO del préstamo, ni más ni menos (400). Nadie registra la devolución de su propio préstamo (403). Solo ACTIVO o VENCIDO (409 si ya está COMPLETADO).
- **Transacción:** préstamo → COMPLETADO con `fechaDevolucionReal` y `recibidoPorId` (UPDATE condicionado al estado: una devolución simultánea recibe 409); cada detalle → DEVUELTO con condición, fecha y observaciones (CHECK `detalles_prestamo_devolucion_chk`); cada recurso → DISPONIBLE (BUENO), EN_REPARACION (DANADO) o PERDIDO (PERDIDO) (decisión 30); una **incidencia** ABIERTA de tipo DANO o PERDIDA por cada recurso dañado o perdido (con `detallePrestamoId` y `reportadoPorId`); y la **mora** si hay días cobrables.
- **Cálculo de mora (Conflicto 5, `calcularMora`):** cada día o fracción de retraso cuenta como un día; se descuentan `diasGracia`; importe = días cobrables × `montoMoraPorDia`, en céntimos para evitar errores de coma flotante. La mora guarda `diasRetraso` (reales), `montoPorDia` y `montoTotal`; si hubo días de gracia lo explica en `observaciones`.
- **Vencidos:** `marcarPrestamosVencidos()` pasa a VENCIDO los ACTIVOS fuera de plazo. Lo ejecutan el job (al arrancar y cada 15 minutos) y los dos GET de préstamos (Conflicto 5: "al consultar préstamos vencidos"). `GET /api/prestamos/:id` devuelve además `moraEstimada` (lo que costaría devolverlo ahora), útil para I9.03.
- **Resolución de mora:** `PATCH /api/prestamos/:id/mora` (solo ADMINISTRADOR) la marca como PAGADA o CONDONADA con `fechaResolucion`. Sin esto, una mora PENDIENTE bloquearía para siempre las solicitudes del usuario.

## 4. Decisiones y supuestos

1. **Devolución total, no por detalle.** El plan habla de "registrar la devolución" y de "cerrar el préstamo" (I9.03) y el esquema tiene una sola `Mora` por préstamo. Si un recurso no vuelve, se registra como PERDIDO. Una devolución parcial obligaría a llevar la mora por detalle.
2. **Códigos HTTP:** el plan fija 400 para "recurso ya prestado" y "mora activa" en la solicitud. En la **aprobación**, esos mismos problemas son un conflicto de estado (otra solicitud se adelantó o el solicitante pasó a ser moroso después de pedir) y devuelven **409** con códigos distintos (`RECURSO_YA_NO_DISPONIBLE`, `SOLICITANTE_CON_MORA`). Solicitar con una cuenta no activa es 403 (`USUARIO_NO_ACTIVO`, "cuenta no habilitada").
3. **Conflicto 1 en 403** (el plan admite 400/403) y aplicado también al **rechazo** (el CHECK de la BD lo exige para cualquier revisión) y a la **devolución** (la matriz no lo exige, pero así quien recibe no puede ocultar daños de su propio préstamo).
4. **W15:** además de `fechaFin: null`, la consulta exige `usuario.estado = ACTIVO`, así que un Encargado bloqueado con el token vigente tampoco revisa (mitiga W18 en préstamos). Se mantiene también la comprobación del JWT (403 sin consultar la BD), coherente con la decisión 18: un Encargado recién asignado debe volver a iniciar sesión.
5. **Doble rol (Conflicto 3):** `rolSolicitante` es opcional si el usuario solo tiene uno de los dos roles y obligatorio si tiene ambos. Se verifica contra los roles de la BD. El plazo máximo depende del rol elegido.
6. **Fecha de devolución esperada:** ISO 8601 con zona horaria obligatoria (`...Z` o `...-05:00`) para que no haya ambigüedad entre el navegador y el servidor. El frontend (H8.02) debe convertir el selector de fecha a ISO.
7. **Una solicitud del mismo recurso por usuario:** un usuario no puede tener dos solicitudes PENDIENTES del mismo recurso (409). Varios usuarios sí pueden pedir el mismo recurso: gana la primera aprobación y las demás reciben 409 al aprobarse (hay que rechazarlas).
8. **No se aprueba con la fecha esperada ya pasada** (409 `PRESTAMO_FECHA_VENCIDA`): nacería vencida. Hay que rechazarla.
9. **Mora:** se crea solo si hay días cobrables (CHECK `dias_retraso > 0`). Con `montoMoraPorDia = 0` se crearía una mora de importe 0 que también bloquea; el Administrador la resolvería con PATCH. **El bloqueo automático de la cuenta por mora (Conflicto 6) no se implementa:** la mora ya impide solicitar, que es el efecto que pide la matriz, y cambiar `usuario.estado` desde aquí invadiría la gestión de usuarios de la Parte 3.
10. **Resolución de moras (`PATCH /api/prestamos/:id/mora`) solo por el ADMINISTRADOR.** No está en el plan, pero sin ella la regla de E5.01 bloquearía al usuario para siempre. Pagar o condonar es una decisión administrativa (Conflicto 6: lo "efectivo" lo ejecuta el Admin).
11. **Vencimientos:** job con `setInterval` (sin dependencias) en `src/jobs/` + marcado al consultar. La comprobación de E5.01 no depende de ninguno de los dos (cuenta también los ACTIVOS fuera de plazo).
12. **Lectura de préstamos:** el Encargado ve los de sus laboratorios **según el JWT** (sin consultar la BD); W15 se aplica solo a las escrituras. SOPORTE_TECNICO no accede a préstamos (matriz §3).
13. **No hay endpoint para cancelar** una solicitud por el solicitante (estado CANCELADO): no lo pide el plan. El Encargado puede rechazarla.
14. **Las incidencias se crean pero no se gestionan:** el cambio EN_REPARACION → DISPONIBLE por Soporte Técnico sigue sin tarea en el plan (W16).

## 5. Pruebas

| Prueba del plan | Test automatizado | Resultado |
|---|---|---|
| E5.01 — Creación de préstamo con múltiples recursos | `tests/prestamos.test.ts` › "crea un préstamo PENDIENTE con múltiples recursos (201)" + integración › "crea un préstamo PENDIENTE con varios recursos…" | ⚠️ no ejecutada |
| E5.01 — Rechazo si un recurso ya está prestado (400) | `prestamos.test.ts` › "rechaza la solicitud si un recurso ya está prestado (400)" + integración › "W15: … y el recurso queda PRESTADO" (parte final) | ⚠️ no ejecutada |
| E5.01 — Rechazo si el usuario tiene mora activa (400) | `prestamos.test.ts` › "…tiene mora activa (400)" y "…préstamos vencidos sin devolver (400)" + integración › "devolución tardía: VENCIDO y mora bloquean…" | ⚠️ no ejecutada |
| E5.02 — Aprobación exitosa por Encargado del laboratorio correcto | `prestamos.test.ts` › "aprobación exitosa por el Encargado del laboratorio correcto…" + integración › "W15: …el Encargado vigente sí…" | ⚠️ no ejecutada |
| E5.02 — Rechazo con motivo | `prestamos.test.ts` › "rechaza con motivo…" + integración › "rechaza con motivo (CHECK prestamos_motivo_rechazo_chk)…" | ⚠️ no ejecutada |
| E5.02 — Un Estudiante no puede aprobar (403) | `prestamos.test.ts` › "un Estudiante (ni Docente, Auditor o Soporte) puede aprobar o rechazar (403)" | ⚠️ no ejecutada |
| E5.02 — Un Encargado no aprueba su propio préstamo (400/403) | `prestamos.test.ts` › "Conflicto 1: un Encargado no aprueba su propio préstamo (403)" | ⚠️ no ejecutada |
| E5.03 — Devolución a tiempo (sin mora) | `devoluciones.test.ts` › "devolución a tiempo…" + integración › "devolución a tiempo con daño…" | ⚠️ no ejecutada |
| E5.03 — Devolución tardía (con mora calculada) | `devoluciones.test.ts` › "devolución tardía…" y "descuenta los días de gracia…" + `mora.test.ts` + integración › "devolución tardía…" | ⚠️ no ejecutada |
| E5.03 — Devolución con daño (EN_REPARACION) | `devoluciones.test.ts` › "devolución con daño…" + integración › "devolución a tiempo con daño…" | ⚠️ no ejecutada |
| E5.03 — No se puede devolver un préstamo ya completado | `devoluciones.test.ts` › "no se puede devolver un préstamo ya completado (409)" + integración (segunda devolución → 409) | ⚠️ no ejecutada |
| Adicional — W12 (usuario bloqueado con token vigente) | `prestamos.test.ts` › "W12: un usuario bloqueado…" | ⚠️ no ejecutada |
| Adicional — W15 (Encargado desasignado con token vigente) | `prestamos.test.ts` › "W15: …" + `devoluciones.test.ts` (desasignado) + integración › "W15: sin asignación vigente no aprueba (403)…" | ⚠️ no ejecutada |
| Adicional — Concurrencia en la aprobación | `prestamos.test.ts` (UPDATE condicionados con `count` 0 o parcial) + integración › "concurrencia: dos solicitudes del mismo recurso…" y "concurrencia: la misma solicitud aprobada dos veces…" | ⚠️ no ejecutada |
| Adicional — Conflicto 3, decisión 3, plazos, duplicados, alcance de lectura, mora PATCH, job | resto de `prestamos.test.ts`, `devoluciones.test.ts` y `mora.test.ts` | ⚠️ no ejecutada |

**Totales de la Parte 5:** 49 tests unitarios (31 en `prestamos.test.ts`, 12 en `devoluciones.test.ts`, 6 en `mora.test.ts`) y 8 de integración (`tests/integracion/prestamos.test.ts`, 2 de concurrencia).

Comandos (desde la raíz del repo):

```bash
cd backend && npm install && npx prisma generate && npm run typecheck && npm run lint
npx vitest run tests/prestamos.test.ts tests/devoluciones.test.ts tests/mora.test.ts   # 49 tests
npm test                                                                               # regresión de todos los unitarios
cd .. && docker compose up -d db && cd backend && npx prisma migrate deploy
npx vitest run --config vitest.integracion.config.ts tests/integracion/prestamos.test.ts   # 8 tests
npm run test:integracion && cd ..                                                      # todas las de integración
```

Prueba manual con la API levantada (`docker compose up -d` y `docker compose exec backend npm run prisma:seed`):

```bash
login() { curl -s -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d "{\"correo\":\"$1\",\"contrasena\":\"UniHelp2026!\"}" | jq -r .data.token; }
TOKEN_EST=$(login estudiante@unihelp.edu); TOKEN_ENC=$(login encargado.computacion@unihelp.edu)
FECHA=$(date -u -d '+2 days' +%Y-%m-%dT%H:%M:%SZ)
curl -s -X POST http://localhost:3000/api/prestamos -H "Authorization: Bearer $TOKEN_EST" \
  -H 'Content-Type: application/json' -d "{\"recursos\":[1,2],\"fechaDevolucionEsperada\":\"$FECHA\"}"  # 201 PENDIENTE
curl -s -X PUT http://localhost:3000/api/prestamos/1/aprobar -H "Authorization: Bearer $TOKEN_ENC"  # ACTIVO
curl -s -X POST http://localhost:3000/api/prestamos/1/devolucion -H "Authorization: Bearer $TOKEN_ENC" \
  -H 'Content-Type: application/json' \
  -d '{"detalles":[{"recursoId":1,"condicion":"BUENO"},{"recursoId":2,"condicion":"DANADO","observaciones":"Tecla rota"}]}'
```

## 6. Regresión

- `routes/index.ts` conserva `/salud`, `/auth`, `/usuarios`, `/categorias`, `/laboratorios` y `/recursos`. `devolucionRouter` no usa `router.use(autenticar)` (lleva `autenticar` en cada ruta), así que no afecta al resto de `/api/prestamos`; las rutas inexistentes siguen llegando a `rutaNoEncontrada`.
- `tests/helpers/prisma-falso.ts`: `prestamo` y `detallePrestamo` pasan a `modeloFalso()`, que **mantiene** `count` y `findMany` (usados por `laboratorios.test.ts` y `recursos.test.ts`). Añadir `findUniqueOrThrow` a `modeloFalso()` no cambia los demás métodos. `usuario` conserva sus métodos de la Parte 3.
- `fabricas.ts` solo añade exportaciones; no cambian `USUARIOS`, `bearer`, `filaUsuario`, `filaRecurso`, etc.
- `server.ts` arranca el job después de `listen`; ningún test importa `server.ts`. `app.ts` no cambia.
- No hay migración nueva: `base-datos.test.ts` (10 CHECK, 2 índices parciales, 13 tablas) sigue válido.
- `laboratorio.service.ts` (`ESTADOS_PRESTAMO_ABIERTO` = PENDIENTE, ACTIVO, VENCIDO) sigue siendo correcto: no se añadieron estados de préstamo.
- `recurso.service.ts` (Conflicto 4) es coherente: la baja se bloquea con detalles ACTIVOS (que pone E5.02) y PENDIENTES (que crea E5.01); E5.03 devuelve los recursos a DISPONIBLE/EN_REPARACION/PERDIDO y deja los detalles DEVUELTOS.
- El test de integración usa recursos propios `IT-E5-…` y borra al empezar y al terminar incidencias, moras, préstamos y recursos; no modifica datos del seed.
- **Revisión estática:** imports relativos comprobados (`../../prisma/prisma` desde `src/services`, `../prisma/prisma` desde `tests/`, `../../src/...` desde `tests/integracion/`); nombres de campos contra `schema.prisma` (`rolSolicitante`, `fechaDevolucionEsperada`, `revisadoPorId`, `fechaRevision`, `motivoRechazo`, `fechaDevolucionReal`, `recibidoPorId`, `condicionDevolucion`, `fechaDevolucion`, `observacionesDevolucion`, `detallePrestamoId`, `reportadoPorId`, `diasRetraso`, `montoPorDia`, `montoTotal`, `fechaResolucion`, `diasGracia`, `montoMoraPorDia`, `maxRecursosPorPrestamo`, `diasMaxPrestamo*`); todos los métodos de Prisma usados en los servicios existen en el Prisma falso (`findUnique`, `findUniqueOrThrow`, `findFirst`, `findMany`, `count`, `create`, `update`, `updateMany`, `$transaction`).

## 7. Errores y advertencias

- Nada se ha ejecutado (W20 del HANDOFF): ni los 49 tests unitarios, ni los 8 de integración, ni `typecheck` ni `lint`.
- **Semántica de `updateMany` en Prisma:** el control de concurrencia supone que Prisma 6 traduce `updateMany({ where: { id, estado } })` a un único `UPDATE … WHERE id = … AND estado = …` (PostgreSQL vuelve a evaluar el `WHERE` tras esperar el bloqueo de fila, así que la segunda transacción actualiza 0 filas). Los tests de integración de concurrencia lo comprueban; si fallaran, la defensa restante es el índice parcial (P2002 → 409) y habría que pasar a `SELECT … FOR UPDATE` con `$queryRaw` o a `isolationLevel: Serializable`.
- **Interbloqueo posible** (poco probable) si dos aprobaciones concurrentes comparten varios recursos en distinto orden: PostgreSQL abortaría una (error de Prisma → 500). Mitigación futura: ordenar los IDs o reintentar.
- **Formato:** algunas líneas de los tests superan los 100 caracteres de Prettier (`npm run format` las reajusta; ESLint no las marca porque usa `eslint-config-prettier`).
- **Auditoría (W14):** crear, aprobar, rechazar, devolver y resolver moras **no** se registran aún en `auditoria`; lo hará F6.03.
- **W16 sigue abierta:** se abren incidencias DANO/PERDIDA, pero nadie puede cerrarlas ni volver un recurso de EN_REPARACION a DISPONIBLE.
- El commit `a59f60d` del usuario mezcla los pendientes de la Parte 4 con el código de la Parte 5 y no sigue Conventional Commits (como W19).

## 8. Commits

| Hash o "pendiente" | Mensaje |
|---|---|
| `a59f60d` | `PART 4, generation of the part of devolution, and lending section` (commit manual del usuario: todo `backend/src` de la Parte 5, `tests/helpers/`, filas 19 y 20 de la Parte 4 y `frontend/package-lock.json`) |
| pendiente | `test(E5.01): agregar tests de solicitud, consulta, aprobación y rechazo` (fila 21 del HANDOFF) |
| pendiente | `test(E5.03): agregar tests de devolución, mora y job de vencimientos` (fila 22) |
| pendiente | `test(E5.02): agregar tests de integración de préstamos y concurrencia` (fila 23) |
| pendiente | `docs(parte-05): agregar informe de la parte 5 y actualizar handoff` (fila 24) |

## 9. Traspaso a la siguiente parte

Para la **Parte 6 (F6.01 reportes, F6.02 correo SMTP, F6.03 auditoría inmutable)**:

- **Reportes (F6.01):** `GET /api/reportes/vencidos` puede llamar primero a `marcarPrestamosVencidos()` (`services/mora.service.ts`) y luego filtrar `estado = VENCIDO`; o, sin depender del job, `estado = VENCIDO OR (estado = ACTIVO AND fechaDevolucionEsperada < ahora)` (igual que `obtenerMorosidad`). Reutilizar `SELECT_PRESTAMO`/`PrestamoApi` (`services/prestamo.service.ts`) y `SELECT_RECURSO` (inventario). El alcance del Encargado se resuelve como en `filtroAlcance` (laboratorios del JWT) y el ADMINISTRADOR/AUDITOR ven todo. Para el CSV no hay librerías en `package.json`: generarlo a mano (escapando comillas) o justificar una dependencia.
- **Correo (F6.02):** `src/jobs/vencimientos.job.ts` es el punto natural para las alertas: `revisarVencimientos()` sabe cuántos préstamos pasaron a VENCIDO; para saber cuáles, cambiar `marcarPrestamosVencidos` para que devuelva los IDs (por ejemplo, `findMany` + `updateMany` en una transacción) y enviar `enviarAlertaVencimiento`. Los recordatorios previos (`horasRecordatorioDevolucion`, `notificacionesActivas` de `configuracion_sistema`) pueden ir en el mismo job; ampliar `obtenerConfiguracion()` con esos campos. Datos del préstamo para las plantillas: `SELECT_PRESTAMO` incluye `solicitante.correo`, `laboratorio`, `detalles[].recurso` y `fechaDevolucionEsperada`.
- **Auditoría (F6.03, W14):** enganchar las acciones de préstamos: `POST /api/prestamos` (crear), `PUT …/aprobar`, `PUT …/rechazar`, `POST …/devolucion` (incluye cambios de estado de recursos, incidencias y mora) y `PATCH …/mora`, además de las ya listadas de las Partes 3 y 4. Si la auditoría se escribe en el servicio, conviene hacerlo **dentro** de la misma transacción (`tx.auditoria.create`) para que no quede registro de algo revertido.
- **Errores y códigos nuevos** que el frontend (Partes 8 y 9) debe tratar: ver la tabla de §3. Los 409 de aprobación (`RECURSO_YA_NO_DISPONIBLE`, `PRESTAMO_NO_PENDIENTE`) significan "actualiza la bandeja".
- **Frontend (Partes 8 y 9):** la fecha de devolución se envía en ISO 8601 con zona; `GET /api/prestamos?propios=true` es "Mis préstamos"; `GET /api/prestamos?estado=PENDIENTE` es la bandeja del Encargado; `GET /api/prestamos/:id` trae `moraEstimada` para mostrar el retraso antes de registrar la devolución; con doble rol hay que enviar `rolSolicitante`.
- **Pendientes fuera del plan:** cancelar una solicitud por el propio solicitante, gestión de incidencias por Soporte Técnico (W16) y aplicar W15 a las escrituras de recursos (Parte 4).
