# HANDOFF — Estado vivo del proyecto UniHelp

> **Léelo primero.** Cada agente lo lee al empezar su parte y lo actualiza al terminar. Contiene el estado real, lo que debe hacer el siguiente agente y lo que quedó pendiente.

**Última actualización:** 08/12/2026 — Parte 4 (`backend-developer`, cierre: auditoría, test de integración, informe y handoff)

---

## 1. Siguiente acción

**Siguiente parte:** **Parte 5 — Préstamos (E5.01 solicitud, E5.02 aprobación/rechazo, E5.03 devolución y mora)**
**Agente:** `backend-developer` (definición en `.claude/agents/backend-developer.md`; copia fuente en `herramientas-claude/agents/`)
**Leer antes:** `docs/CONVENCIONES.md`, `docs/PLAN_POR_PARTES.md` §2, `PLAN_DESARROLLO.md` (E5.01–E5.03), `matriz_actores.md` (Conflictos 1, 3, 4, 5 y 8), `docs/informes/PARTE_04_INVENTARIO.md` (§9 Traspaso) y, de la Parte 3, W12 (comprobar `estado === 'ACTIVO'` en la BD).
**Antes de empezar:** ejecutar las filas pendientes de §6 si hay permisos.

---

## 2. Estado de las partes

| Parte | Tareas | Estado | Informe |
|---|---|---|---|
| 0 | Preparación | ✔ Completada | `informes/PARTE_00_PREPARACION.md` |
| 1 | A1.01, A1.02 | 🟡 Implementada; `npm`, tests y `docker compose` sin ejecutar | `informes/PARTE_01_ENTORNO.md` |
| 2 | B2.01, B2.02 | 🟡 Implementada; Prisma, migración, seed y tests sin ejecutar | `informes/INFORME_TAREA_B2.01.md`, `informes/PARTE_02_BASE_DATOS.md` |
| 3 | C3.01–C3.03 | 🟡 Implementada; tests (60 nuevos), `tsc` y ESLint sin ejecutar | `informes/PARTE_03_AUTH_USUARIOS.md` |
| 4 | D4.01–D4.02 | 🟡 Implementada; tests (58 unitarios + 5 de integración), `tsc` y ESLint sin ejecutar | `informes/PARTE_04_INVENTARIO.md` |
| 5 | E5.01–E5.03 | ⏳ Pendiente | — |
| 6 | F6.01–F6.03 | ⏳ Pendiente | — |
| 7 | G7.01–G7.04 | ⏳ Pendiente | — |
| 8 | H8.01–H8.03 | ⏳ Pendiente | — |
| 9 | I9.01–I9.03 | ⏳ Pendiente | — |
| 10 | J10.01–J10.02 | ⏳ Pendiente | — |
| 11 | K11.01–K11.03 | ⏳ Pendiente | — |

Leyenda: ✔ completada y validada · 🟡 implementada con validación pendiente · ⏳ pendiente · ⛔ bloqueada.

---

## 3. Restricciones del entorno (leer antes de intentar comandos)

En la sesión del 08/12/2026, que no es interactiva, **solo se permite leer y escribir archivos**, además de `node --version` y `git status`. Requieren aprobación manual y **no están disponibles**:

- `npm`, `npx` (no se pueden instalar dependencias ni ejecutar tests, `tsc` ni Prisma).
- `docker`, `docker compose`.
- `git add`, `git commit`, `git config`.
- `node <script>`.
- Escribir en `.claude/` (por eso la skill y los agentes están en `herramientas-claude/`).
- (Parte 2) `curl`, `sed`, WebFetch y leer `~/.claude/`. Para reemplazos en archivos usa la herramienta Edit.
- (Parte 3) `npm test` desde `backend/` y `git -C <ruta> status` también requieren aprobación (solo funciona `git status` sin `-C`).
- (Parte 4) Igual que en la Parte 3: solo lectura y escritura de archivos y `git status`. `.claude/` ya existe en el repositorio (skills `autocommit` y `frontend-design` y agentes, incluidos en el commit `3d92c79`).

**Consecuencia:** hasta que alguien con permisos ejecute la validación, todo el código se verifica **solo por revisión estática**. Inténtalo una vez; si falla, no insistas y documenta los comandos de validación en tu informe.

---

## 4. Decisiones vigentes

1. Stack y versiones fijadas en `docs/CONVENCIONES.md` (Express 5, Prisma 6, React 18, Tailwind 3, Vitest).
2. El esquema de BD de B2.01 (`backend/prisma/schema.prisma` y la migración `20261208000000_init`) es la **fuente de verdad** de los nombres de modelos y campos. Si una parte necesita cambiarlo, debe crear una **migración nueva**, no editar la inicial.
3. Un préstamo pertenece a un solo laboratorio (`prestamos.laboratorio_id`).
4. Los roles se guardan en `usuarios_roles` (N:M). El JWT lleva `roles[]` y `laboratorios[]`.
5. La inmutabilidad de `auditoria` (trigger) se implementa en F6.03 con una migración nueva.
6. (Parte 1) `backend/src/app.ts` exporta `crearApp()` y `app` sin `listen`; las rutas se montan en `backend/src/routes/index.ts` (`apiRouter`, montado en `/api`). Ya existe `GET /api/salud` → `{ data: { estado: "ok" } }`.
7. (Parte 1) Los Dockerfiles usan como contexto la **raíz del repo** y tienen etapas `desarrollo` (la que usa `docker-compose.yml`) y `produccion` (para K11.03).
8. (Parte 1) `.env` usa `localhost` en `DATABASE_URL`/`SHADOW_DATABASE_URL`; `docker-compose.yml` las **sobrescribe** para el backend con host `db`. El backend en Docker ejecuta `prisma migrate deploy` + `prisma generate` al arrancar.
9. (Parte 1) `prisma` (CLI) está en `dependencies` (lo necesita la imagen de producción). No se usa `dotenv`: fuera de Docker, copiar `.env` a `backend/.env`.
10. (Parte 1) El frontend en Docker solo recibe `VITE_API_URL` y `VITE_PROXY_TARGET=http://backend:3000`; **la Parte 7 debe usar `process.env.VITE_PROXY_TARGET ?? 'http://localhost:3000'`** como destino del proxy `/api` en `vite.config.ts`.
11. (Parte 1) Tests unitarios en `backend/tests/` (`npm test`, config `vitest.config.ts`); tests con PostgreSQL en `backend/tests/integracion/` (`npm run test:integracion`, config `vitest.integracion.config.ts`).
12. (Parte 2) Cliente Prisma único: `import { prisma } from '../prisma/prisma'` (desde `src/`) o `'../../prisma/prisma'` (desde subcarpetas de `src/`). Nunca `new PrismaClient()` en otro sitio. En tests unitarios se mockea ese módulo (ejemplo: `backend/tests/seed.test.ts`).
13. (Parte 2) `server.ts` verifica la conexión (`SELECT 1`) antes de `listen` y termina con código 1 si falla. `GET /api/salud` no consulta la BD.
14. (Parte 2) Seed de desarrollo idempotente (`npm run prisma:seed`): 8 usuarios (uno por rol, 2 encargados, `doble.rol@unihelp.edu` Estudiante+Docente), contraseña `UniHelp2026!`, laboratorios `LAB-COMP`/`LAB-ELEC`, 4 categorías y 10 recursos. Exporta sus constantes para usarlas en tests.
15. (Parte 2) Skill de diseño: `frontend-design` (Anthropic). Nombre `frontend-design:frontend-design` si está como plugin, o `frontend-design` en `.claude/skills/` (la descarga `instalar.sh`).
16. (Parte 3) Errores: `AppError` y subclases en `src/errors/app.error.ts`; `manejarErrores` y `rutaNoEncontrada` se registran en `app.ts` **después** de `app.use('/api', apiRouter)`. ZodError → 400 `VALIDACION_ERROR` con `detalles: [{ campo, mensaje }]`; Prisma P2002 → 409 y P2025 → 404; el resto → 500 `ERROR_INTERNO`.
17. (Parte 3) `src/config/env.ts` (zod) se lee de forma perezosa con `obtenerEnv()`: `JWT_SECRET` es obligatorio (≥ 16 caracteres) y `JWT_EXPIRES_IN` vale `8h` por defecto. `server.ts` lo valida al arrancar. En los tests, `tests/setup.ts` (`setupFiles`) fija un `JWT_SECRET` de prueba y `JWT_EXPIRES_IN=1h`.
18. (Parte 3) El JWT (HS256) lleva `{ sub, roles, laboratorios }`. `laboratorios` = asignaciones con `fechaFin = null`, solo si el usuario tiene ENCARGADO_LAB. `autenticar` es **sin estado** (no consulta la BD), así que los cambios de rol o estado se aplican en el siguiente login.
19. (Parte 3) RBAC: `checkRole` (el ADMINISTRADOR pasa siempre), `checkRoleEstricto` (sin esa excepción; para solicitar préstamo en E5.01 con `ROLES_SOLICITANTES`), `checkLaboratorio('laboratorioId')` y, en servicios, `tieneAlcanceLaboratorio()` de `src/utils/rbac.util.ts`.
20. (Parte 3) El registro público (`POST /api/auth/register`) crea siempre cuentas ACTIVAS con rol ESTUDIANTE y devuelve `{ token, usuario }`. Los demás roles los asigna el ADMINISTRADOR con `PUT /api/usuarios/:id/rol` (`{ roles: [...] }`, reemplaza el conjunto completo).
21. (Parte 3) Login de cuentas BLOQUEADO o INACTIVO → 403 `USUARIO_BLOQUEADO` (con `detalles.motivo`) o `USUARIO_INACTIVO`. Solo se revela si la contraseña es correcta; si no, 401 `CREDENCIALES_INVALIDAS` genérico (también con correos inexistentes).
22. (Parte 3) Gestión de usuarios solo por el ADMINISTRADOR. Baja lógica y bloqueo con `PATCH /api/usuarios/:id/estado` (motivo obligatorio para BLOQUEADO; Conflicto 6). Nunca puede quedar el sistema sin ADMINISTRADOR activo, nadie puede desactivarse a sí mismo y no se quita ENCARGADO_LAB a quien tiene laboratorios vigentes (Conflicto 8).
23. (Parte 3) El AUDITOR puede leer su perfil pero **no editarlo** (matriz §3, "R propio"); lo controla `ROLES_EDITAN_PERFIL_PROPIO`.
24. (Parte 3) La validación zod se hace en el controlador (`dto.parse(req.body ?? {})`), porque en Express 5 `req.query` es de solo lectura. Los DTOs de entrada son `.strict()`. Los mensajes de zod están en español (`src/dto/zod-es.ts`) y se reutilizan `idParamDto` y `paginacionDto` (`src/dto/comun.dto.ts`).
25. (Parte 3) Tests de API: cliente Prisma falso en `tests/helpers/prisma-falso.ts` (las partes siguientes añaden sus modelos) y fábricas en `tests/helpers/fabricas.ts` (`USUARIOS`, `bearer()`, `filaUsuario()`).
26. (Parte 4) Inventario en `/api/categorias`, `/api/laboratorios` (con `/:laboratorioId/encargados[/:usuarioId]`) y `/api/recursos`. **Leer:** cualquier rol autenticado; esto incluye los laboratorios, porque el plan prevalece sobre la matriz §3. **Escribir:** categorías, laboratorios y encargados solo el ADMINISTRADOR; recursos el ENCARGADO_LAB (solo en sus laboratorios, con `tieneAlcanceLaboratorio` en el servicio) y el ADMINISTRADOR. Los encargados de un laboratorio los ven el ADMINISTRADOR, el AUDITOR y el Encargado de ese laboratorio.
27. (Parte 4) Baja lógica en todo el inventario: `DELETE` de categorías y laboratorios pone `activo = false`; los recursos se dan de baja con `PATCH /api/recursos/:id/baja` (`{ motivo }`), que guarda `estado = DADO_DE_BAJA`, `fechaBaja` y `motivoBaja`. `GET /api/recursos` oculta las bajas salvo con `estado=DADO_DE_BAJA` o `incluirBajas=true`. No se crean recursos en laboratorios o categorías inactivos (409).
28. (Parte 4) Conflicto 4: la baja de un recurso se bloquea, dentro de la transacción, si tiene un `DetallePrestamo` ACTIVO (409 `RECURSO_CON_PRESTAMO_ACTIVO`) o PENDIENTE (409 `RECURSO_CON_SOLICITUD_PENDIENTE`). Un recurso con detalles PENDIENTES o ACTIVOS tampoco puede cambiar de laboratorio.
29. (Parte 4) Conflicto 8: `laboratorios_encargados` es un historial. Desasignar cierra la asignación con `fechaFin` y nunca se borra. No se desasigna al último encargado vigente de un laboratorio activo (409 `ULTIMO_ENCARGADO`); hay que usar `PUT …/encargados/:usuarioId` con `{ sustitutoId }`, que en una transacción cierra la asignación anterior y crea la nueva. Para asignar, el usuario debe estar ACTIVO y tener el rol ENCARGADO_LAB. Desactivar un laboratorio está prohibido si tiene préstamos PENDIENTE, ACTIVO o VENCIDO, y cierra sus asignaciones vigentes.
30. (Parte 4) El `estado` del recurso **no** se edita con `PUT /api/recursos/:id`. En el alta solo se admite `DISPONIBLE` (por defecto) o `EN_REPARACION`. `PRESTADO` y la vuelta a `DISPONIBLE` o `PERDIDO` son responsabilidad de la Parte 5.
31. (Parte 4) Utilidades para reutilizar: `asegurarLaboratorioActivo` y `ESTADOS_PRESTAMO_ABIERTO` (`laboratorio.service.ts`), `asegurarCategoriaActiva` (`categoria.service.ts`), `SELECT_RECURSO` y `RecursoApi` (`recurso.service.ts`). En `comun.dto.ts`: `idDto` (con coerción, para params y query), `idCuerpoDto` (sin coerción, para el cuerpo JSON), `booleanoQueryDto`, `busquedaDto`, `noVacio` y `MENSAJE_NO_VACIO`.
32. (Parte 4) Códigos guardados en MAYÚSCULAS (`Laboratorio.codigo`, `Recurso.codigoInterno`). Los nombres de categoría y laboratorio son únicos sin distinguir mayúsculas (lo comprueba el servicio).
33. (Parte 4) Tests: `prisma-falso.ts` incluye `modeloFalso()` para añadir modelos completos y `fabricas.ts` incluye `filaCategoria`, `filaLaboratorio`, `filaAsignacion` y `filaRecurso`. Las pruebas de reglas de negocio contra la BD real van en `tests/integracion/` y llaman directamente a los servicios (ejemplo: `inventario.test.ts`).

---

## 5. Advertencias abiertas

| # | Origen | Advertencia |
|---|---|---|
| W1 | B2.01 | Migración inicial escrita a mano. Falta validarla con `prisma validate`, `prisma migrate deploy` y `prisma migrate diff`. |
| ~~W2~~ | Parte 0 | ~~La skill `autocommit` y los agentes no están instalados en `.claude/`~~ → **resuelta**: `.claude/skills/autocommit`, `.claude/skills/frontend-design` y `.claude/agents/` existen y están en el commit `3d92c79`. |
| ~~W3~~ | Parte 0 | ~~No se ha creado ningún commit~~ → **resuelta**: el usuario creó el commit `3d92c79` (ver §7 y W19). |
| W4 | Parte 1 | Nada de la Parte 1 se ha ejecutado (`npm install`, tests, `tsc`, ESLint, `docker compose`): solo revisión estática. Ver §8. |
| W5 | Parte 1 | El contenedor `backend` aplica la migración de B2.01 al arrancar: si W1 falla, el backend se reinicia en bucle (`docker compose logs backend`). |
| W6 | Parte 1 | Falta `backend/package-lock.json` (en `backend/` no se ha ejecutado `npm install`). `frontend/package-lock.json` ya existe, pero **sin seguimiento en git**. Tras el `npm install` del backend, commitear los dos (fila 10 de §6). |
| W7 | Parte 1 | El servicio `frontend` arranca Vite sin `index.html` ni `vite.config.ts` (404 en :5173) y la etapa `produccion` del frontend no compila hasta la Parte 7. |
| ~~W8~~ | Parte 1 | ~~`npm run prisma:seed` falla hasta B2.02~~ → **resuelta en la Parte 2** (`backend/prisma/seed.ts` existe). |
| ~~W9~~ | Parte 2 | ~~La skill `frontend-design` no está instalada~~ → **resuelta**: está en `.claude/skills/frontend-design/SKILL.md` (commit `3d92c79`). |
| W10 | Parte 2 | Nada de la Parte 2 se ha ejecutado: `prisma generate`, `migrate deploy`, seed, tests unitarios (18) e integración (10). `tests/prisma-modelos.test.ts` y `typecheck` requieren `npx prisma generate`. |
| W11 | Parte 3 | Nada de la Parte 3 se ha ejecutado (60 tests nuevos, `typecheck`, `lint`). Además, `app.ts` ahora carga los servicios y por tanto `prisma/prisma.ts`: `tests/salud.test.ts` (que no mockea Prisma) necesita el cliente generado (`npx prisma generate`, que normalmente ejecuta el postinstall de `@prisma/client`). |
| W12 | Parte 3 | JWT sin estado: un usuario bloqueado o con los roles cambiados conserva su token hasta que expira (8 h). **E5.01 debe comprobar en la BD que `usuario.estado === 'ACTIVO'`** antes de crear un préstamo. |
| ~~W13~~ | Parte 3 | ~~La fila 7 de §6 arrastraría los archivos de la Parte 3 al commit de A1.01~~ → **ya no aplica**: las filas 1–9 y 11–18 quedaron cubiertas por el commit único `3d92c79` (ver W19). |
| W14 | Parte 3 | Login, cambio de roles y cambio de estado **no** se registran aún en `auditoria`: F6.03 debe engancharse a esos endpoints. Tampoco hay límite de intentos de login (proponerlo en K11). F6.03 debe auditar también las escrituras del inventario (Parte 4): alta, edición y baja de recursos, y asignación y sustitución de encargados. |
| W15 | Parte 4 | JWT sin estado y alcance del Encargado: un Encargado desasignado o sustituido conserva `laboratorios[]` en su token hasta que caduca (8 h) y puede seguir gestionando recursos de ese laboratorio. **E5.02/E5.03** (aprobar y devolver) deberían comprobar en la BD que la asignación sigue vigente (`laboratorioEncargado.findFirst({ where: { laboratorioId, usuarioId, fechaFin: null } })`) cuando el usuario no es ADMINISTRADOR. Conviene aplicar lo mismo a las escrituras de recursos. |
| W16 | Parte 4 | Conflicto 9 sin implementar: no hay endpoint para que Soporte Técnico cambie un recurso entre `EN_REPARACION` y `DISPONIBLE`, ni para gestionar incidencias. El plan no tiene una tarea para esto; hay que decidir en qué parte se hace (después de E5.03, que abre incidencias por daño). |
| W17 | Parte 4 | Nada de la Parte 4 se ha ejecutado: 58 tests unitarios (`categorias`, `laboratorios`, `recursos`), 5 de integración (`tests/integracion/inventario.test.ts`), `typecheck` y `lint`. Solo hubo revisión estática. Ver §8. |
| W18 | Parte 4 | `PATCH /api/usuarios/:id/estado` (Parte 3) no comprueba si el usuario es el último encargado de un laboratorio. Si se bloquea o desactiva, el laboratorio se queda con una asignación "vigente" inoperante. Solución actual: el Administrador lo sustituye con `PUT /api/laboratorios/:laboratorioId/encargados/:usuarioId`. Valorar avisar o bloquear en la Parte 3 o en K11. |
| W19 | Parte 4 | El commit `3d92c79` ("development of the part of the PARTE01 and PARTE003 of the plament") agrupa **todo** el trabajo de las Partes 0–3, la instalación de `.claude/` y el código y los tests unitarios de la Parte 4. **No sigue** el formato Conventional Commits de CONVENCIONES §6 (`<tipo>(<ID>): <descripción>`) ni la regla de un commit por cambio funcional, así que el historial no permite ver el avance tarea por tarea. No se reescribe el historial (reescribirlo es decisión del usuario). A partir de ahora, usar siempre la skill `autocommit`. |

---

## 6. Commits pendientes (ejecutar EN ORDEN desde la raíz del repo)

La skill ya está instalada en `.claude/skills/autocommit/` (W2 resuelta). Las filas 1–9 y 11–18 se cubrieron con el commit `3d92c79` y están en la §7.

| # | Parte | Comando |
|---|---|---|
| 10 | 1 | *(solo después de `npm install` en `backend/`; `frontend/package-lock.json` ya existe sin seguimiento)* `bash .claude/skills/autocommit/scripts/autocommit.sh build A1.01 "agregar package-lock de backend y frontend" backend/package-lock.json frontend/package-lock.json` |
| 19 | 4 | `bash .claude/skills/autocommit/scripts/autocommit.sh test D4.02 "agregar tests de integración del inventario" backend/tests/integracion/inventario.test.ts` |
| 20 | 4 | `bash .claude/skills/autocommit/scripts/autocommit.sh docs parte-04 "agregar informe de la parte 4 y actualizar handoff" docs/informes/PARTE_04_INVENTARIO.md docs/HANDOFF.md` |

> Nota (Parte 4): las filas 19 y 20 son independientes de la 10. Se pueden ejecutar ya; la 10 espera al `npm install` del backend. Si la fila 10 se ejecuta antes de que exista `backend/package-lock.json`, `git add` falla por la ruta inexistente; en ese caso, commitear de momento solo `frontend/package-lock.json`.

> Los agentes siguientes deben **añadir filas** a esta tabla, nunca borrar las anteriores. Cuando se ejecuten, mover las filas a la §7 con su hash.

---

## 7. Commits realizados

| Hash | Mensaje |
|---|---|
| `3d92c79` | `development of the part of the PARTE01 and PARTE003 of the plament` (commit manual del usuario en `dev`; no sigue Conventional Commits, ver W19). Contiene las Partes 0–3, `.claude/` (skills `autocommit` y `frontend-design` y agentes) y el código y los tests unitarios de la Parte 4. |

Filas de la antigua §6 que quedaron cubiertas por `3d92c79` (se conservan como registro de lo que incluía cada unidad de trabajo):

| # | Parte | Comando previsto | Hash |
|---|---|---|---|
| 1 | 0 | `bash herramientas-claude/instalar.sh` | `3d92c79` (`.claude/` commiteado) |
| 2 | 0 | `… docs parte-00 "agregar documentos de análisis, arquitectura, stack y plan" matriz_actores.md PROPUESTA_ARQUITECTURA.MD PROPUESTA_STACK.MD PLAN_DESARROLLO.md` | `3d92c79` |
| 3 | 2 | `… feat B2.01 "agregar esquema Prisma y migración inicial" backend/prisma docs/informes/INFORME_TAREA_B2.01.md` | `3d92c79` |
| 4 | 0 | `… chore parte-00 "agregar skill autocommit y agentes de desarrollo" herramientas-claude` | `3d92c79` |
| 5 | 0 | `… docs parte-00 "agregar plan por partes, convenciones y handoff" docs/PLAN_POR_PARTES.md docs/CONVENCIONES.md docs/HANDOFF.md docs/informes/PARTE_00_PREPARACION.md` | `3d92c79` |
| 6 | 1 | `… chore A1.01 "agregar gitignore, README y .env.example" .gitignore README.md .env.example` | `3d92c79` |
| 7 | 1 | `… feat A1.01 "agregar backend base con /api/salud y frontend mínimo" backend/package.json backend/tsconfig.json … backend/src backend/tests frontend/package.json` | `3d92c79` |
| 8 | 1 | `… build A1.02 "configurar Docker Compose con db, backend y frontend" docker-compose.yml .dockerignore docker` | `3d92c79` |
| 9 | 1 | `… docs parte-01 "agregar informe de la parte 1 y actualizar handoff" docs/informes/PARTE_01_ENTORNO.md docs/HANDOFF.md` | `3d92c79` |
| 11 | 2 | `… feat B2.02 "agregar cliente Prisma singleton, seed y prueba de conexión" backend/prisma/prisma.ts backend/prisma/seed.ts backend/prisma/probar-conexion.ts backend/src/server.ts backend/package.json` | `3d92c79` |
| 12 | 2 | `… test B2.02 "agregar tests del cliente Prisma, seed e integración con BD" backend/tests/prisma.test.ts backend/tests/seed.test.ts backend/tests/prisma-modelos.test.ts backend/tests/integracion` | `3d92c79` |
| 13 | 2 | `… chore parte-02 "descargar frontend-design en el instalador de skills" herramientas-claude/instalar.sh herramientas-claude/agents/frontend-designer.md docs/CONVENCIONES.md` | `3d92c79` |
| 14 | 2 | `… docs parte-02 "agregar informe de la parte 2 y actualizar handoff" docs/informes/PARTE_02_BASE_DATOS.md docs/HANDOFF.md` | `3d92c79` |
| 15 | 3 | `… feat C3.01 "agregar validación de entorno y middleware de errores" backend/src/config/env.ts backend/src/errors/app.error.ts backend/src/middleware/error.middleware.ts …` | `3d92c79` |
| 16 | 3 | `… feat C3.02 "agregar middlewares de autenticación JWT y RBAC" backend/src/constants/roles.constants.ts … backend/tests/rbac.test.ts` | `3d92c79` |
| 17 | 3 | `… feat C3.03 "agregar registro, login y gestión de usuarios" backend/src/utils/password.util.ts … backend/tests/usuarios.test.ts` | `3d92c79` |
| 18 | 3 | `… docs parte-03 "agregar informe de la parte 3 y actualizar handoff" docs/informes/PARTE_03_AUTH_USUARIOS.md docs/HANDOFF.md docs/CONVENCIONES.md` | `3d92c79` |
| — | 4 | (sin fila previa) código y tests unitarios de D4.01 y D4.02: `backend/src/{controllers,dto,routes,services}/{categoria,laboratorio,recurso}.*`, `backend/src/dto/comun.dto.ts`, `backend/src/routes/index.ts`, `backend/tests/{categorias,laboratorios,recursos}.test.ts` y `backend/tests/helpers/{fabricas,prisma-falso}.ts` | `3d92c79` |

Un `…` al inicio del comando equivale a `bash .claude/skills/autocommit/scripts/autocommit.sh`; entre rutas, indica rutas omitidas (el comando completo está en el historial de este archivo dentro de `3d92c79`).

---

## 8. Validación pendiente acumulada

Comandos que alguien con permisos debe ejecutar para confirmar el trabajo hecho. Cada parte añade los suyos.

```bash
# Parte 4 / D4.01–D4.02 — inventario (requiere Partes 1–3; desde la raíz)
cd backend && npm install && npx prisma generate && npm run typecheck && npm run lint
npx vitest run tests/categorias.test.ts tests/laboratorios.test.ts tests/recursos.test.ts  # 58 tests
npm test && cd ..                                          # regresión de todos los unitarios
docker compose up -d db && cd backend && npx prisma migrate deploy
npx vitest run --config vitest.integracion.config.ts tests/integracion/inventario.test.ts  # 5 tests (BD real)
npm run test:integracion && cd ..                          # todas las de integración
docker compose up -d && docker compose exec backend npm run prisma:seed
# token de encargado.computacion@unihelp.edu (POST /api/auth/login) → $TOKEN_ENC
curl -s "http://localhost:3000/api/recursos?laboratorioId=1" -H "Authorization: Bearer $TOKEN_ENC"  # { data, meta }
curl -s -X POST http://localhost:3000/api/recursos -H "Authorization: Bearer $TOKEN_ENC" \
  -H 'Content-Type: application/json' \
  -d '{"codigoInterno":"ELEC-X-1","nombre":"Prueba","laboratorioId":2,"categoriaId":1}'          # 403 LABORATORIO_FUERA_DE_ALCANCE
curl -s http://localhost:3000/api/categorias -H "Authorization: Bearer $TOKEN_ENC"               # { data: [...4], meta }

# Parte 3 / C3.01–C3.03 — auth, RBAC y usuarios (requiere Partes 1 y 2; desde la raíz)
cd backend && npm install && npx prisma generate && npm run typecheck && npm run lint
npx vitest run tests/env.test.ts tests/errores.test.ts tests/auth.test.ts tests/rbac.test.ts tests/usuarios.test.ts  # 60 tests
npm test && cd ..                                          # todos los unitarios (incluye salud.test.ts: W11)
docker compose up -d && docker compose exec backend npm run prisma:seed
curl -s -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"correo":"admin@unihelp.edu","contrasena":"UniHelp2026!"}'          # { data: { token, usuario } }
curl -s http://localhost:3000/api/usuarios -H "Authorization: Bearer <token>" # { data: [...8], meta }
curl -s http://localhost:3000/api/usuarios                                    # 401 TOKEN_REQUERIDO

# Parte 2 / B2.01 + B2.02 — esquema, cliente, seed y tests (requiere Parte 1; desde la raíz)
cp .env.example .env && cp .env backend/.env && docker compose up -d db
cd backend && npm install && npx prisma generate && npx prisma validate && npx prisma migrate deploy
npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma \
  --shadow-database-url "$SHADOW_DATABASE_URL" --exit-code          # 0 = cierra W1
node prisma/scripts/verificar-esquema.mjs
npm run prisma:probar && npm run prisma:seed && npm test && npm run test:integracion && cd ..

# Parte 1 / A1.01 — backend y frontend (desde la raíz del repo)
cd backend && npm install && npm run typecheck && npm run lint && npm test && npm run build && cd ..
cd frontend && npm install && cd ..          # el build del frontend requiere la Parte 7

# Parte 1 / A1.02 — Docker (desde la raíz del repo)
cp .env.example .env
docker compose config --quiet
docker compose up -d --build
docker compose ps                                          # db y backend "healthy", frontend "Up"
curl http://localhost:3000/api/salud                       # {"data":{"estado":"ok"}}
docker compose exec backend npx prisma migrate status      # acceso a PostgreSQL desde el backend
docker compose exec db psql -U unihelp -d unihelp -c '\l'  # debe listar unihelp_shadow
```
