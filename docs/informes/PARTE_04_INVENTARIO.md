# Informe de Ejecución — Parte 04: Inventario (categorías, laboratorios y recursos)

**Tareas:** D4.01, D4.02  **Agente:** `backend-developer`  **Fecha:** 08/12/2026
**Estado:** Completada con validación pendiente (no se pudieron ejecutar `npm`, tests, `tsc`, ESLint ni Docker)

## 1. Análisis previo

- **Origen del trabajo:** una sesión anterior de `backend-developer` implementó el código de la Parte 4, pero terminó antes de escribir este informe y actualizar el HANDOFF. El usuario lo commiteó junto con las Partes 0–3 en el commit manual `3d92c79`. En esta sesión se **auditó** ese código contra `PLAN_DESARROLLO.md` (D4.01 y D4.02), `matriz_actores.md` (§2, §3 y Conflictos 2, 4 y 8), `docs/CONVENCIONES.md` y el traspaso de la Parte 3, y se completó lo que faltaba.
- **Estructura encontrada:** Partes 1–3 implementadas (validación pendiente). Existían los middlewares `autenticar`, `checkRole`, `checkRoleEstricto` y `checkLaboratorio`, `tieneAlcanceLaboratorio()`, `AppError` y subclases, `zod-es`, `comun.dto.ts`, el cliente Prisma falso y las fábricas de tests.
- **Dependencias:** no hace falta ninguna nueva (`zod` ^3.24 incluye `z.string().date()`). No hay `node_modules`.
- **Esquema:** se usan `Categoria`, `Laboratorio`, `LaboratorioEncargado`, `Recurso`, `DetallePrestamo` y `Prestamo` tal como están en `schema.prisma`; se apoyan en el CHECK `recursos_baja_chk` y en los índices parciales `laboratorios_encargados_vigente_key` y `detalles_prestamo_recurso_activo_key` de la migración inicial. **No se modificó** el esquema ni se creó ninguna migración.
- **Permisos del entorno:** solo leer y escribir archivos y `git status`. `npm`, `npx`, `docker` y `git add/commit` requieren aprobación (ya comprobado por el orquestador en esta sesión; no se reintentó).

### Resultado de la auditoría

| Aspecto revisado | Resultado |
|---|---|
| Archivos que exige el plan (6 de D4.01 + 3 de D4.02) | ✔ Todos existen |
| Routers montados en `routes/index.ts` (`/categorias`, `/laboratorios`, `/recursos`) | ✔ |
| Capas (rutas → controlador sin lógica → servicio con Prisma), DTOs zod `.strict()` validados en el controlador | ✔ |
| Formato `{ data }` / `{ data, meta: { pagina, porPagina, total } }` y errores con subclases de `AppError` | ✔ |
| Nombres de modelos y campos contra `schema.prisma` (`codigoInterno`, `numeroSerie`, `fechaBaja`, `motivoBaja`, `fechaFin`, etc.) | ✔ Coinciden |
| Imports relativos (`../../prisma/prisma` desde `src/services`, `../prisma/prisma` desde `tests/`) | ✔ |
| Modelos añadidos a `tests/helpers/prisma-falso.ts` (`categoria`, `laboratorio`, `laboratorioEncargado`, `recurso`, `detallePrestamo.findMany`, `prestamo.count`, `$transaction`) | ✔ Cubren todas las llamadas de los servicios |
| `$transaction` en operaciones de varios registros (desactivar laboratorio + cerrar asignaciones, desasignar, sustituir, baja de recurso) | ✔ |
| Conflicto 2 (alcance por laboratorio): `tieneAlcanceLaboratorio` en crear, editar (origen y destino) y dar de baja recursos; lista de encargados | ✔ |
| Conflicto 4 (baja con préstamo activo) | ✔ 409 `RECURSO_CON_PRESTAMO_ACTIVO` dentro de la transacción |
| Conflicto 8 (último encargado, historial) | ✔ 409 `ULTIMO_ENCARGADO`; las asignaciones se cierran con `fechaFin`, nunca se borran |
| Pruebas del plan (7) | ✔ Todas tienen test unitario de API |
| **Faltaba** | Pruebas contra PostgreSQL real de las reglas de la matriz: los 58 tests usan Prisma falso y no comprueban que las consultas sean válidas en la BD. Se añadió `tests/integracion/inventario.test.ts` (5 tests). Además faltaban este informe y la actualización del HANDOFF. |
| **Errores encontrados** | Ninguno en el código. |

## 2. Archivos creados / modificados

Todos los archivos de código, salvo el test de integración, ya estaban en el commit `3d92c79`. En esta sesión se revisaron sin modificarlos.

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/dto/comun.dto.ts` | Modificado (en `3d92c79`) | Además de `idParamDto` y `paginacionDto`, que venían de la Parte 3, ahora tiene `idDto` (con coerción, para params y query), `idCuerpoDto` (sin coerción, para el cuerpo JSON), `booleanoQueryDto` (`true`/`false`), `busquedaDto`, `noVacio` y `MENSAJE_NO_VACIO`. `usuario.dto.ts` importa de aquí `busquedaDto`, `noVacio` y `MENSAJE_NO_VACIO`. |
| `backend/src/dto/categoria.dto.ts` | Creado (en `3d92c79`) | `crearCategoriaDto`, `actualizarCategoriaDto` y `listarCategoriasDto`. |
| `backend/src/dto/laboratorio.dto.ts` | Creado (en `3d92c79`) | `crearLaboratorioDto` (código en MAYÚSCULAS, `[A-Z0-9-]`), `actualizarLaboratorioDto`, `listarLaboratoriosDto`, `laboratorioParamDto`, `encargadoParamDto`, `listarEncargadosDto`, `asignarEncargadoDto` y `sustituirEncargadoDto`. |
| `backend/src/dto/recurso.dto.ts` | Creado (en `3d92c79`) | `ESTADOS_RECURSO`, `ESTADOS_RECURSO_ALTA` (`DISPONIBLE`, `EN_REPARACION`), `crearRecursoDto`, `actualizarRecursoDto` (sin `estado`), `darDeBajaRecursoDto` (`motivo`) y `listarRecursosDto`. |
| `backend/src/services/categoria.service.ts` | Creado (en `3d92c79`) | CRUD con baja lógica, nombre único sin distinguir mayúsculas y `asegurarCategoriaActiva`. |
| `backend/src/services/laboratorio.service.ts` | Creado (en `3d92c79`) | CRUD con baja lógica, y listar, asignar, sustituir y desasignar encargados (Conflictos 2 y 8). |
| `backend/src/services/recurso.service.ts` | Creado (en `3d92c79`) | Catálogo con filtros, alta, edición y baja lógica con alcance por laboratorio (Conflicto 2) y Conflicto 4. |
| `backend/src/controllers/{categoria,laboratorio,recurso}.controller.ts` | Creados (en `3d92c79`) | Validan con los DTOs, llaman al servicio y dan formato a la respuesta. |
| `backend/src/routes/{categoria,laboratorio,recurso}.routes.ts` | Creados (en `3d92c79`) | `autenticar` en todo el router; `checkRole` para escribir. |
| `backend/src/routes/index.ts` | Modificado (en `3d92c79`) | Monta `/categorias`, `/laboratorios` y `/recursos`. |
| `backend/tests/helpers/prisma-falso.ts` | Modificado (en `3d92c79`) | Modelos de la Parte 4 y `reiniciarPrismaFalso` (con `$transaction(fn)` → `fn(db)`). |
| `backend/tests/helpers/fabricas.ts` | Modificado (en `3d92c79`) | `filaCategoria`, `filaLaboratorio`, `filaAsignacion` y `filaRecurso`. |
| `backend/tests/categorias.test.ts` | Creado (en `3d92c79`) | 12 tests de API. |
| `backend/tests/laboratorios.test.ts` | Creado (en `3d92c79`) | 24 tests de API (12 de laboratorios y 12 de encargados). |
| `backend/tests/recursos.test.ts` | Creado (en `3d92c79`) | 22 tests de API. |
| `backend/tests/integracion/inventario.test.ts` | **Creado (esta sesión)** | 5 tests contra PostgreSQL real que llaman directamente a los servicios: alta y filtros, alcance (Conflicto 2), código duplicado, Conflicto 4 y Conflicto 8. Borra lo que crea. |
| `docs/informes/PARTE_04_INVENTARIO.md` | **Creado (esta sesión)** | Este informe. |
| `docs/HANDOFF.md` | **Modificado (esta sesión)** | Estado, decisiones 26–33, advertencias, commits y validación. |

## 3. Implementación

### Endpoints

Todas las rutas requieren `Authorization: Bearer <jwt>` (si falta → 401 `TOKEN_REQUERIDO`).

| Método y ruta | Quién | Respuesta y reglas |
|---|---|---|
| `GET /api/categorias?pagina&porPagina&activo&busqueda` | Cualquier rol | `{ data, meta }`, ordenado por nombre |
| `GET /api/categorias/:id` | Cualquier rol | 404 `CATEGORIA_NO_ENCONTRADA` |
| `POST /api/categorias` | ADMINISTRADOR | 201. 409 `CATEGORIA_DUPLICADA` (sin distinguir mayúsculas) |
| `PUT /api/categorias/:id` | ADMINISTRADOR | Edición parcial (`descripcion: null` la borra; `activo` reactiva) |
| `DELETE /api/categorias/:id` | ADMINISTRADOR | Baja lógica (`activo = false`), idempotente |
| `GET /api/laboratorios?pagina&porPagina&activo&busqueda` | Cualquier rol | `{ data, meta }`, ordenado por código |
| `GET /api/laboratorios/:id` | Cualquier rol | 404 `LABORATORIO_NO_ENCONTRADO` |
| `POST /api/laboratorios` | ADMINISTRADOR | 201. 409 `LABORATORIO_CODIGO_DUPLICADO` / `LABORATORIO_NOMBRE_DUPLICADO` |
| `PUT /api/laboratorios/:id` | ADMINISTRADOR | Con `activo: false`, igual que DELETE |
| `DELETE /api/laboratorios/:id` | ADMINISTRADOR | Baja lógica. 409 `LABORATORIO_CON_PRESTAMOS_ABIERTOS` (PENDIENTE, ACTIVO o VENCIDO). En una transacción cierra las asignaciones de encargado vigentes |
| `GET /api/laboratorios/:laboratorioId/encargados?historial=true` | ADMINISTRADOR, AUDITOR, Encargado de ese laboratorio | Vigentes por defecto; 403 `LABORATORIO_FUERA_DE_ALCANCE` |
| `POST /api/laboratorios/:laboratorioId/encargados` | ADMINISTRADOR | `{ usuarioId }` → 201. 404 usuario, 409 `USUARIO_NO_ACTIVO`, 400 `USUARIO_SIN_ROL_ENCARGADO`, 409 `LABORATORIO_INACTIVO`, 409 `ENCARGADO_YA_ASIGNADO` |
| `PUT /api/laboratorios/:laboratorioId/encargados/:usuarioId` | ADMINISTRADOR | `{ sustitutoId }`: en una transacción cierra la asignación del saliente y crea la del sustituto → `{ saliente, entrante }` |
| `DELETE /api/laboratorios/:laboratorioId/encargados/:usuarioId` | ADMINISTRADOR | Cierra la asignación con `fechaFin`. 409 `ULTIMO_ENCARGADO` si el laboratorio está activo y es el último vigente; 404 `ASIGNACION_NO_ENCONTRADA` |
| `GET /api/recursos?pagina&porPagina&laboratorioId&categoriaId&estado&busqueda&incluirBajas` | Cualquier rol | Catálogo `{ data, meta }` con `laboratorio` y `categoria`. Sin `DADO_DE_BAJA` salvo con `estado=DADO_DE_BAJA` o `incluirBajas=true`. `busqueda` en código, nombre, serie, marca y modelo |
| `GET /api/recursos/:id` | Cualquier rol | 404 `RECURSO_NO_ENCONTRADO` |
| `POST /api/recursos` | ENCARGADO_LAB (su laboratorio) y ADMINISTRADOR | 201. Campos: `codigoInterno` (MAYÚSCULAS), `nombre`, `numeroSerie`, `estado` (`DISPONIBLE` por defecto o `EN_REPARACION`), `laboratorioId`, `categoriaId`, más `descripcion`, `marca`, `modelo`, `imagenUrl` y `fechaAdquisicion` (`AAAA-MM-DD`, no futura). 403 `LABORATORIO_FUERA_DE_ALCANCE` (antes de consultar la BD), 404/409 si el laboratorio o la categoría no existen o están inactivos, 409 `RECURSO_CODIGO_DUPLICADO` / `RECURSO_SERIE_DUPLICADA` |
| `PUT /api/recursos/:id` | ENCARGADO_LAB (su laboratorio) y ADMINISTRADOR | Edición parcial; `estado` no se admite (400). 409 `RECURSO_DADO_DE_BAJA`. Cambiar de laboratorio exige alcance también sobre el destino y que no haya préstamos PENDIENTES o ACTIVOS (409 `RECURSO_CON_PRESTAMO_EN_CURSO`) |
| `PATCH /api/recursos/:id/baja` | ENCARGADO_LAB (su laboratorio) y ADMINISTRADOR | `{ motivo }`. En una transacción: 409 `RECURSO_CON_PRESTAMO_ACTIVO` (Conflicto 4), 409 `RECURSO_CON_SOLICITUD_PENDIENTE`, 409 `RECURSO_YA_DADO_DE_BAJA`. Guarda `estado = DADO_DE_BAJA`, `fechaBaja` y `motivoBaja` |

### Reglas de negocio cubiertas

- **D4.01, criterios:** `POST /api/categorias` y `POST /api/laboratorios` solo los puede usar el Administrador (`checkRole(ROLES.ADMINISTRADOR)`). Los `GET` están abiertos a cualquier usuario autenticado.
- **D4.02, criterios:** el alta guarda código interno, nombre, serie, estado, `laboratorioId` y `categoriaId`; `GET` filtra por laboratorio y categoría; un Encargado no crea recursos en laboratorios que no gestiona (403).
- **Conflicto 2:** el JWT lleva `laboratorios[]` y el servicio llama a `tieneAlcanceLaboratorio()` en cada escritura, porque el laboratorio del recurso sale de la BD.
- **Conflicto 4:** la baja se bloquea si el recurso tiene un `DetallePrestamo` ACTIVO (o está PRESTADO). También si tiene solicitudes PENDIENTES.
- **Conflicto 8:** no se desasigna al último encargado de un laboratorio activo (hay que sustituirlo) y `laboratorios_encargados` funciona como historial.
- **Baja lógica en todo:** categorías y laboratorios usan `activo`; los recursos, `DADO_DE_BAJA`. No hay borrado físico.

## 4. Decisiones y supuestos

1. **Lectura de laboratorios para todos los roles.** El plan (D4.01) dice que cualquier rol autenticado puede leer laboratorios, mientras que la matriz §3 pone "—" a Estudiante, Docente y Soporte. Prevalece el plan, porque el catálogo (H8.01) necesita filtrar por laboratorio. La lista de **encargados** sí queda restringida a ADMINISTRADOR, AUDITOR y el Encargado de ese laboratorio.
2. **Asignación de encargados dentro de D4.01.** El plan no fija estos endpoints; se añadieron porque el traspaso de la Parte 3 y la matriz §2.4 (`LABORATORIO_ASIGNAR_ENCARGADO`) los piden y porque sin ellos no se puede cumplir el Conflicto 8. Rutas: `/api/laboratorios/:laboratorioId/encargados[/:usuarioId]`.
3. **Desactivar un laboratorio** cierra sus asignaciones vigentes; por eso el Conflicto 8 solo se aplica a laboratorios **activos**. Al reactivarlo hay que asignarle encargado de nuevo.
4. **El estado del recurso no se edita con PUT.** PRESTADO y DISPONIBLE los gestiona la Parte 5, DADO_DE_BAJA la baja lógica y PERDIDO la devolución (E5.03). En el alta solo se admite `DISPONIBLE` o `EN_REPARACION`. El cambio a "En reparación" y de vuelta a "Disponible" por Soporte Técnico (Conflicto 9) **no está en el plan** y queda pendiente (W16).
5. **Baja con solicitudes PENDIENTES** también se bloquea (409 `RECURSO_CON_SOLICITUD_PENDIENTE`), para que no se apruebe después un préstamo de un recurso dado de baja.
6. **Cambiar de laboratorio un recurso con préstamos PENDIENTES o ACTIVOS** se bloquea, porque un préstamo pertenece a un solo laboratorio (decisión 3).
7. **Unicidad:** nombres de categoría y laboratorio sin distinguir mayúsculas (el servicio da 409 antes que el índice); el código de laboratorio y el código interno se guardan en MAYÚSCULAS. Los índices únicos de la BD son la garantía final (P2002 → 409 `REGISTRO_DUPLICADO`).
8. **Alcance del Encargado según su JWT (sin estado, decisión 18):** si el Administrador lo desasigna, conserva el alcance hasta que el token expire (8 h). Ver W15.
9. **Test de integración por servicios (sin HTTP):** comprueba las consultas contra la BD real sin depender de los tokens; los permisos por rol ya los cubren los tests de API.

## 5. Pruebas

| Prueba del plan | Test automatizado | Resultado |
|---|---|---|
| D4.01 — Creación de categoría por Admin | `tests/categorias.test.ts` › "el Administrador crea una categoría (201)" | ⚠️ no ejecutada |
| D4.01 — Creación de laboratorio por Admin | `tests/laboratorios.test.ts` › "el Administrador crea un laboratorio con el código en mayúsculas (201)" | ⚠️ no ejecutada |
| D4.01 — Denegación a Estudiante para crear laboratorio (403) | `tests/laboratorios.test.ts` › "un Estudiante no puede crear laboratorios (403)" | ⚠️ no ejecutada |
| D4.01 — Listado exitoso de categorías | `tests/categorias.test.ts` › "lista las categorías a cualquier usuario autenticado (200)" | ⚠️ no ejecutada |
| D4.02 — Creación de recurso exitosa | `tests/recursos.test.ts` › "crea un recurso con código interno, nombre, serial, estado, laboratorio y categoría (201)" + `tests/integracion/inventario.test.ts` › "el Encargado crea un recurso en su laboratorio…" | ⚠️ no ejecutada |
| D4.02 — Filtro de recursos por laboratorio | `tests/recursos.test.ts` › "filtra recursos por laboratorio (200)" + integración (mismo test) | ⚠️ no ejecutada |
| D4.02 — Encargado de Lab A no crea recurso en Lab B (403) | `tests/recursos.test.ts` › "un Encargado de Lab A no puede crear recurso en Lab B (403)" + integración › "un Encargado de LAB-COMP no puede crear recursos en LAB-ELEC (403)…" | ⚠️ no ejecutada |
| D4.02 — Baja lógica de recurso con préstamo activo debe fallar | `tests/recursos.test.ts` › "la baja lógica de un recurso con préstamo activo falla (409, Conflicto 4)" + integración › "Conflicto 4: no da de baja un recurso con préstamo activo…" | ⚠️ no ejecutada |
| Adicional — Conflicto 8 (último encargado) | `tests/laboratorios.test.ts` › "no deja un laboratorio activo sin encargado (409 ULTIMO_ENCARGADO…)" + integración › "Conflicto 8: no desasigna al único encargado vigente…" | ⚠️ no ejecutada |

**Totales de la Parte 4:** 58 tests unitarios de API (12 de categorías, 24 de laboratorios y encargados, 22 de recursos) y 5 de integración. Además de las pruebas del plan, cubren: 401 sin token, 403 de cada rol de solo lectura, validación 400 (campos extra, vacíos, fechas, filtros), duplicados 409, 404, paginación y filtros, baja lógica de categorías y laboratorios, préstamos abiertos al desactivar un laboratorio, asignación y sustitución de encargados en transacción, cambio de laboratorio de un recurso y la respuesta sin `contrasenaHash`.

Comandos (desde la raíz del repo):

```bash
cd backend && npm install && npx prisma generate && npm run typecheck && npm run lint
npx vitest run tests/categorias.test.ts tests/laboratorios.test.ts tests/recursos.test.ts   # 58 tests
npm test                                                                                   # todos los unitarios (regresión)
cd .. && docker compose up -d db && cd backend && npx prisma migrate deploy
npx vitest run --config vitest.integracion.config.ts tests/integracion/inventario.test.ts   # 5 tests
npm run test:integracion && cd ..                                                          # todas las de integración
```

Prueba manual con la API levantada (`docker compose up -d` y `docker compose exec backend npm run prisma:seed`):

```bash
TOKEN_ENC=$(curl -s -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"correo":"encargado.computacion@unihelp.edu","contrasena":"UniHelp2026!"}' | jq -r .data.token)
curl -s "http://localhost:3000/api/recursos?laboratorioId=1" -H "Authorization: Bearer $TOKEN_ENC"   # { data, meta }
curl -s -X POST http://localhost:3000/api/recursos -H "Authorization: Bearer $TOKEN_ENC" -H 'Content-Type: application/json' \
  -d '{"codigoInterno":"ELEC-X-1","nombre":"Prueba","laboratorioId":2,"categoriaId":1}'           # 403 LABORATORIO_FUERA_DE_ALCANCE
```

## 6. Regresión

- `routes/index.ts` mantiene `/salud`, `/auth` y `/usuarios`. Los nuevos routers usan prefijos distintos y `app.ts` sigue registrando `rutaNoEncontrada` y `manejarErrores` después de `apiRouter`.
- `comun.dto.ts` conserva `idParamDto` y `paginacionDto` con la misma forma. `usuario.dto.ts` importa `busquedaDto`, `noVacio` y `MENSAJE_NO_VACIO` desde `comun.dto.ts`, y no hay definiciones duplicadas.
- `tests/helpers/prisma-falso.ts` conserva los modelos de la Parte 3 (`usuario`, `rol`, `usuarioRol`, `$transaction`). `reiniciarPrismaFalso` hace `vi.resetAllMocks()` y vuelve a implementar `$transaction`, igual que esperan `auth.test.ts` y `usuarios.test.ts`.
- `fabricas.ts` mantiene `USUARIOS`, `bearer()` y `filaUsuario()` sin cambios de forma.
- `user.service.ts` (Parte 3) sigue impidiendo quitar ENCARGADO_LAB a quien tiene asignaciones vigentes. Es coherente con D4.01: primero se sustituye al encargado y luego se le quita el rol.
- El nuevo test de integración usa sus propios códigos (`IT-D4-<sufijo>-n`), borra préstamos y recursos al terminar y no modifica datos del seed, así que no altera `base-datos.test.ts` (los archivos de integración se ejecutan en serie).

## 7. Errores y advertencias

- Nada se ha ejecutado (W17 del HANDOFF): ni los 58 tests unitarios, ni los 5 de integración, ni `typecheck` ni `lint`.
- **W15 — JWT sin estado y alcance del Encargado:** un Encargado desasignado o sustituido conserva `laboratorios[]` en su token hasta que caduca (8 h) y puede seguir gestionando recursos de ese laboratorio. Lo mismo afectará a aprobar y devolver en la Parte 5. Mitigación propuesta: en E5.02/E5.03 (y, si se quiere, en las escrituras de recursos) comprobar en la BD que la asignación sigue vigente (`laboratorioEncargado.findFirst({ where: { laboratorioId, usuarioId, fechaFin: null } })`) cuando el usuario no es ADMINISTRADOR.
- **W16 — Conflicto 9 sin implementar:** no hay endpoint para que Soporte Técnico cambie el estado entre `EN_REPARACION` y `DISPONIBLE` ni para incidencias. El plan no tiene una tarea para esto; habría que añadirla (después de E5.03, que abre incidencias al devolver un recurso dañado).
- **W18 — Encargado bloqueado o inactivo:** `PATCH /api/usuarios/:id/estado` (Parte 3) no comprueba si el usuario es el último encargado de un laboratorio. El laboratorio queda con una asignación "vigente" de alguien que no puede iniciar sesión. El Administrador puede sustituirlo con `PUT …/encargados/:usuarioId`, que no exige que el saliente esté activo, y también puede aprobar préstamos de cualquier laboratorio.
- Las comprobaciones de unicidad y de préstamos abiertos se hacen antes de escribir. Ante una carrera, la última defensa son los índices únicos (P2002 → 409). La baja de recursos sí comprueba y escribe dentro de la misma transacción.

## 8. Commits

| Hash o "pendiente" | Mensaje |
|---|---|
| `3d92c79` | `development of the part of the PARTE01 and PARTE003 of the plament` (commit manual del usuario; incluye todo el código y los tests unitarios de la Parte 4) |
| pendiente | `test(D4.02): agregar tests de integración del inventario` (fila 19 del HANDOFF) |
| pendiente | `docs(parte-04): agregar informe de la parte 4 y actualizar handoff` (fila 20 del HANDOFF) |

## 9. Traspaso a la siguiente parte

Para la **Parte 5 (E5.01 solicitud, E5.02 aprobación/rechazo, E5.03 devolución y mora)**:

- **Recursos y laboratorios:** importar `asegurarLaboratorioActivo` (`services/laboratorio.service.ts`) y `SELECT_RECURSO` / `RecursoApi` (`services/recurso.service.ts`) en vez de duplicarlos. Un préstamo solo puede incluir recursos de **un** laboratorio **activo**, en estado `DISPONIBLE` (no `DADO_DE_BAJA`, `EN_REPARACION`, `PERDIDO` ni `PRESTADO`).
- **Estados que debe mantener la Parte 5:** al aprobar, `recurso.estado = PRESTADO` y `detalle.estado = ACTIVO` (el índice parcial `detalles_prestamo_recurso_activo_key` impide dos ACTIVOS por recurso → P2002). Al devolver, `detalle.estado = DEVUELTO` con `condicionDevolucion` y `fechaDevolucion` (CHECK `detalles_prestamo_devolucion_chk`) y `recurso.estado` = `DISPONIBLE`, `EN_REPARACION` (DANADO) o `PERDIDO`. Todo dentro de `prisma.$transaction`.
- **Coherencia con D4.02:** la baja lógica se bloquea con detalles PENDIENTES o ACTIVOS, y `PUT /api/recursos/:id` no cambia el `estado`. La Parte 5 es la única que pone `PRESTADO`.
- **Alcance:** aprobar, rechazar y devolver con `tieneAlcanceLaboratorio(usuario, prestamo.laboratorioId)` (el laboratorio sale de la BD) y 403 `LABORATORIO_FUERA_DE_ALCANCE`. Ver W15 para reforzarlo con una consulta a la BD.
- **Desactivar un laboratorio** ya bloquea préstamos PENDIENTE, ACTIVO o VENCIDO (`ESTADOS_PRESTAMO_ABIERTO` en `laboratorio.service.ts`). Si la Parte 5 añade estados, hay que actualizar esa constante.
- **Tests:** añadir a `crearPrismaFalso()` los métodos que falten. Hoy `prestamo` solo tiene `count` y `detallePrestamo` solo `findMany`; se puede usar `modeloFalso()` para ambos, junto con `mora` y `configuracionSistema`. Fábricas: `filaRecurso()` y `filaLaboratorio()`. Para tokens: `bearer(USUARIOS.encargadoComputacion)` (laboratorio 1) y `bearer(USUARIOS.dobleRol)` (Conflicto 3).
- Siguen vigentes los avisos de la Parte 3: `checkRoleEstricto(...ROLES_SOLICITANTES)` para solicitar y comprobar en la BD que el solicitante está ACTIVO (W12).
