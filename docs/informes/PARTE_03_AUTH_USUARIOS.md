# Informe de Ejecución — Parte 03: Autenticación, roles y usuarios

**Tareas:** C3.01, C3.02, C3.03  **Agente:** `backend-developer`  **Fecha:** 08/12/2026
**Estado:** Completada con validación pendiente (no se pudieron ejecutar `npm`, tests, `tsc` ni ESLint)

## 1. Análisis previo

- **Estructura encontrada:** Partes 1 y 2 implementadas (validación pendiente). Existían `src/app.ts` (`crearApp()` sin `listen`), `src/routes/index.ts` (`apiRouter` con `/salud`), `src/server.ts` (verifica la conexión con PostgreSQL), `prisma/prisma.ts` (singleton), `prisma/seed.ts` (8 usuarios de prueba) y los tests `salud`, `prisma`, `seed` y `prisma-modelos`. **No existían** `src/config/`, `src/errors/`, middlewares, DTOs ni servicios.
- **Dependencias:** `backend/package.json` ya tenía `bcryptjs`, `jsonwebtoken`, `zod`, `express` 5, `supertest`, `vitest` y sus tipos. **No se añadió ninguna dependencia.** No hay `node_modules` (no se ha ejecutado `npm install`).
- **Esquema:** se usaron `Usuario` (`correo` único, `contrasenaHash`, `estado`, `motivoBloqueo`, `ultimoAcceso`), `Rol` (`codigo` único), `UsuarioRol` (N:M) y `LaboratorioEncargado` (`fechaFin IS NULL` = vigente). **No se modificó** `schema.prisma` ni la migración: no hizo falta ninguna migración nueva.
- **Permisos del entorno (probados una vez):** `npm test` ✘ y `git -C … status` ✘ (requieren aprobación). Solo lectura y escritura de archivos.
- **Estrategia:** capas estrictas (rutas → controlador → servicio), errores centralizados con `AppError` y un middleware de errores, DTOs zod, JWT sin estado, tests de API con Supertest y Prisma mockeado (un cliente falso común en `tests/helpers/`).

## 2. Archivos creados / modificados

| Archivo | Acción | Descripción |
|---|---|---|
| `backend/src/config/env.ts` | Creado | Variables validadas con zod (`JWT_SECRET` obligatorio ≥ 16 caracteres, `JWT_EXPIRES_IN` por defecto `8h`, `PUERTO`, `NODE_ENV`). Lectura perezosa y en caché (`obtenerEnv`), `cargarEnv(fuente)` pura y `reiniciarEnv()` para tests. |
| `backend/src/errors/app.error.ts` | Creado | `AppError(estado, codigo, mensaje, detalles?)` y subclases `ErrorValidacion` (400), `ErrorNoAutenticado` (401), `ErrorProhibido` (403), `ErrorNoEncontrado` (404) y `ErrorConflicto` (409). |
| `backend/src/middleware/error.middleware.ts` | Creado | `manejarErrores` (AppError, ZodError → 400 `VALIDACION_ERROR`, JSON inválido → 400, Prisma P2002 → 409 y P2025 → 404, resto → 500 genérico), `rutaNoEncontrada` (404) y `traducirError`. |
| `backend/src/middleware/auth.middleware.ts` | Creado | `autenticar` (Bearer JWT → `req.usuario`) y `obtenerUsuarioAutenticado(req)`. |
| `backend/src/middleware/role.middleware.ts` | Creado | `checkRole`, `checkRoleEstricto` y `checkLaboratorio`. |
| `backend/src/constants/roles.constants.ts` | Creado | `ROLES`, `CODIGOS_ROL`, `ROLES_SOLICITANTES`, `ROLES_EDITAN_PERFIL_PROPIO` y `ROL_AUTORREGISTRO`. |
| `backend/src/types/auth.types.ts` | Creado | `PayloadJwt` y `UsuarioAutenticado`. |
| `backend/src/types/express.d.ts` | Creado | Amplía `Express.Request` con `usuario?: UsuarioAutenticado`. |
| `backend/src/utils/password.util.ts` | Creado | `hashearContrasena` y `compararContrasena` (bcryptjs, 10 rondas) y `compararConHashFicticio` (mismo tiempo de respuesta si el correo no existe). |
| `backend/src/utils/jwt.util.ts` | Creado | `firmarToken` y `verificarToken` (HS256, payload validado con zod; `TOKEN_EXPIRADO` / `TOKEN_INVALIDO`). |
| `backend/src/utils/rbac.util.ts` | Creado | `esAdministrador`, `tieneAlgunRol` y `tieneAlcanceLaboratorio` (funciones puras reutilizables por los servicios). |
| `backend/src/dto/zod-es.ts` | Creado | Mapa global de mensajes de zod en español. |
| `backend/src/dto/comun.dto.ts` | Creado | `idParamDto` y `paginacionDto` (`pagina` ≥ 1, `porPagina` de 1 a 100, por defecto 20). |
| `backend/src/dto/auth.dto.ts` | Creado | `registroDto` (`.strict()`), `loginDto` y los campos de usuario reutilizables. |
| `backend/src/dto/usuario.dto.ts` | Creado | `crearUsuarioDto`, `actualizarUsuarioDto`, `actualizarPerfilPropioDto`, `cambiarRolesDto`, `cambiarEstadoDto` y `listarUsuariosDto`. |
| `backend/src/services/auth.service.ts` | Creado | `registrar` e `iniciarSesion`. |
| `backend/src/services/user.service.ts` | Creado | `SELECT_PERFIL`, `aPerfil`, `normalizarCorreo`, `asegurarDatosUnicos` y el CRUD de usuarios, roles y estado. |
| `backend/src/controllers/auth.controller.ts` | Creado | `registrar` e `iniciarSesion`. |
| `backend/src/controllers/user.controller.ts` | Creado | Perfil propio, listar, obtener, crear, actualizar, roles y estado. |
| `backend/src/routes/auth.routes.ts` | Creado | `/api/auth/register` y `/api/auth/login`. |
| `backend/src/routes/user.routes.ts` | Creado | `/api/usuarios/*`. |
| `backend/src/routes/index.ts` | Modificado | Monta `/auth` y `/usuarios`. |
| `backend/src/app.ts` | Modificado | Registra `rutaNoEncontrada` y `manejarErrores` **después** de `app.use('/api', apiRouter)`. |
| `backend/src/server.ts` | Modificado | Valida el entorno con `obtenerEnv()` antes de conectar con la BD; el puerto sale de `env.ts`. |
| `backend/vitest.config.ts`, `backend/vitest.integracion.config.ts` | Modificados | `setupFiles: ['tests/setup.ts']`. |
| `backend/tests/setup.ts` | Creado | Fija `JWT_SECRET` y `JWT_EXPIRES_IN=1h` de prueba. |
| `backend/tests/helpers/prisma-falso.ts` | Creado | Cliente Prisma falso (`usuario`, `rol`, `usuarioRol`, `$transaction`) y `reiniciarPrismaFalso`. |
| `backend/tests/helpers/fabricas.ts` | Creado | `USUARIOS` (mismos perfiles que el seed), `bearer(usuario)` y `filaUsuario(opciones)`. |
| `backend/tests/env.test.ts` | Creado | 4 tests. |
| `backend/tests/errores.test.ts` | Creado | 7 tests. |
| `backend/tests/auth.test.ts` | Creado | 13 tests (C3.01). |
| `backend/tests/rbac.test.ts` | Creado | 13 tests (C3.02). |
| `backend/tests/usuarios.test.ts` | Creado | 23 tests (C3.03). |
| `docs/CONVENCIONES.md` | Modificado | §3.2: middlewares, `checkRoleEstricto`, `tieneAlcanceLaboratorio` y clases de error. |
| `docs/informes/PARTE_03_AUTH_USUARIOS.md` | Creado | Este informe. |
| `docs/HANDOFF.md` | Modificado | Estado, decisiones 16–25, advertencias W11–W14, commits 15–18 y validación. |

## 3. Implementación

### Endpoints

| Método y ruta | Acceso | Respuesta |
|---|---|---|
| `POST /api/auth/register` | Público | 201 `{ data: { token, usuario } }` · 400 · 409 `CORREO_DUPLICADO` / `CODIGO_INSTITUCIONAL_DUPLICADO` |
| `POST /api/auth/login` | Público | 200 `{ data: { token, usuario } }` · 400 · 401 `CREDENCIALES_INVALIDAS` · 403 `USUARIO_BLOQUEADO` / `USUARIO_INACTIVO` |
| `GET /api/usuarios/me` | Cualquier rol autenticado | 200 perfil · 401 · 404 |
| `PUT /api/usuarios/me` | Todos menos AUDITOR (ADMINISTRADOR sí) | 200 · 400 (`CONTRASENA_ACTUAL_INCORRECTA`, campos no permitidos) · 403 |
| `GET /api/usuarios?pagina&porPagina&estado&rol&busqueda` | ADMINISTRADOR | 200 `{ data, meta: { pagina, porPagina, total } }` · 403 |
| `GET /api/usuarios/:id` | ADMINISTRADOR | 200 · 404 |
| `POST /api/usuarios` | ADMINISTRADOR | 201 · 400 (rol inválido) · 409 |
| `PUT /api/usuarios/:id` | ADMINISTRADOR | 200 · 404 · 409 |
| `PUT /api/usuarios/:id/rol` (`{ roles: RolCodigo[] }`) | ADMINISTRADOR | 200 · 400 · 409 `ULTIMO_ADMINISTRADOR` / `ENCARGADO_CON_LABORATORIOS` |
| `PATCH /api/usuarios/:id/estado` (`{ estado, motivo? }`) | ADMINISTRADOR | 200 · 400 (motivo obligatorio para bloquear) · 409 `OPERACION_SOBRE_SI_MISMO` / `ULTIMO_ADMINISTRADOR` |

`usuario` (perfil) = `{ id, nombre, apellido, correo, telefono, codigoInstitucional, estado, motivoBloqueo, ultimoAcceso, createdAt, updatedAt, roles: RolCodigo[], laboratorios: number[] }`. **Nunca** incluye `contrasenaHash`: `aPerfil()` copia los campos uno a uno.

### C3.01 — Registro y autenticación
- Registro: el correo se normaliza (`trim` + minúsculas) en el servicio. Se comprueba que el correo y el código institucional estén libres (409) y la contraseña se guarda con bcryptjs de 10 rondas (mínimo 8 caracteres, máximo 72, al menos una letra y un número). La cuenta se crea ACTIVA y con rol ESTUDIANTE.
- Login: si el correo no existe se compara contra un hash ficticio y se responde el mismo 401 que con una contraseña incorrecta. Solo con la contraseña correcta se revela si la cuenta está BLOQUEADA o INACTIVA (403). Si todo va bien, actualiza `ultimoAcceso` y firma el JWT.
- JWT: `{ sub, roles, laboratorios }`, HS256 y `JWT_EXPIRES_IN`. `laboratorios` son las asignaciones vigentes (`fechaFin: null`), y solo si el usuario tiene el rol ENCARGADO_LAB.
- `autenticar`: exige `Authorization: Bearer <jwt>` (401 `TOKEN_REQUERIDO`, `TOKEN_INVALIDO` o `TOKEN_EXPIRADO`) y valida con zod el payload del token.

### C3.02 — RBAC
- `checkRole(...roles)`: deja pasar si el usuario tiene **alguno** de los roles; el ADMINISTRADOR pasa siempre. Si no, 403 `ROL_INSUFICIENTE`.
- `checkRoleEstricto(...roles)`: igual pero **sin** la excepción del ADMINISTRADOR. Queda preparado para E5.01 (`checkRoleEstricto(...ROLES_SOLICITANTES)`); **no se implementaron préstamos**.
- `checkLaboratorio('laboratorioId')` (Conflicto 2): pasan el ADMINISTRADOR y el Encargado que tenga ese laboratorio en su JWT. Si no, 403 `LABORATORIO_FUERA_DE_ALCANCE`; si el id no es válido, 400.
- Doble rol (Conflicto 3): `roles[]` lleva todos los roles y `checkRole` acepta cualquiera de ellos. Elegir `rolSolicitante` al pedir un préstamo es de E5.01.

### C3.03 — Gestión de usuarios
- El perfil propio se puede leer con cualquier rol. Pueden editarlo (nombre, apellido, teléfono y contraseña con la actual) todos los roles menos el AUDITOR, que en la matriz §3 solo tiene "R (propio)".
- El ADMINISTRADOR lista (paginado y con filtros), consulta, crea con roles, edita (incluido restablecer la contraseña), reemplaza roles (en `prisma.$transaction`, conservando la fecha de los roles que se mantienen) y cambia el estado: ACTIVO, INACTIVO (baja lógica) o BLOQUEADO con motivo.
- Reglas: el bloqueo manual es solo del ADMINISTRADOR (Conflicto 6). El sistema no puede quedarse sin ningún ADMINISTRADOR activo. Nadie puede desactivarse ni bloquearse a sí mismo. No se quita ENCARGADO_LAB a quien tiene laboratorios vigentes (Conflicto 8). Todos los DTOs son `.strict()`.

## 4. Decisiones y supuestos

1. **El registro público siempre crea ESTUDIANTE.** Si se pudiera elegir DOCENTE, cualquiera obtendría plazos de préstamo más largos. Los demás roles los asigna el ADMINISTRADOR (matriz §2.4, `ROL_ASIGNAR`). El registro devuelve también el token para que el frontend inicie sesión directamente.
2. **BLOQUEADO e INACTIVO no pueden iniciar sesión** (403 con `USUARIO_BLOQUEADO` + `detalles.motivo`, o `USUARIO_INACTIVO`). La matriz exige "cuenta activa" para cada actor. Se usa 403 y no 401 porque las credenciales son correctas y así el interceptor del frontend no lo confunde con una sesión expirada.
3. **JWT sin estado.** `autenticar` no consulta la BD. Un bloqueo o un cambio de roles se aplica en el siguiente login o cuando expira el token (8 h). Ver W12.
4. **El AUDITOR no puede editar su perfil** (matriz §3: "R (propio)"). Si se quiere permitir que cambie su contraseña, basta con añadir `ROLES.AUDITOR` a `ROLES_EDITAN_PERFIL_PROPIO`.
5. **`PUT /api/usuarios/:id/rol` recibe `{ roles: [...] }`** y reemplaza el conjunto completo, porque un usuario puede tener varios roles (Conflicto 3).
6. **La baja de usuarios es lógica** (`PATCH /:id/estado` con INACTIVO); no hay `DELETE`. `motivoBloqueo` solo se guarda con BLOQUEADO y se borra al reactivar.
7. **La validación zod se hace en el controlador** (`dto.parse`). En Express 5 `req.query` es de solo lectura, así que un middleware no podría sustituirlo por los datos ya validados.
8. **`env.ts` lee las variables de forma perezosa**, para que `tests/salud.test.ts` y cualquier import de `app.ts` funcionen sin variables. `server.ts` llama a `obtenerEnv()` al arrancar y termina con código 1 si falta `JWT_SECRET`.
9. **Los errores de Prisma se detectan por `code`** y no con `instanceof`, para no cargar `@prisma/client` en el middleware.
10. **`.strict()` en los DTOs de entrada:** un campo no previsto (p. ej. `roles` en el registro o en `/me`) devuelve 400 en vez de ignorarse, para que nadie pueda escalar privilegios.

## 5. Pruebas

| Prueba del plan | Test automatizado | Resultado |
|---|---|---|
| C3.01 — Registro de usuario exitoso | `auth.test.ts` → "registra al usuario con contraseña hasheada, correo en minúsculas y rol ESTUDIANTE (201)" | ⚠️ no ejecutada |
| C3.01 — Fallo por correo duplicado | `auth.test.ts` → "rechaza un correo ya registrado (409 CORREO_DUPLICADO)" (+ código institucional duplicado, validación 400) | ⚠️ no ejecutada |
| C3.01 — Login con credenciales correctas | `auth.test.ts` → "con credenciales correctas devuelve un JWT { sub, roles, laboratorios } y el perfil" | ⚠️ no ejecutada |
| C3.01 — Login con credenciales incorrectas | `auth.test.ts` → contraseña incorrecta (401), correo inexistente (401), cuentas BLOQUEADO/INACTIVO (403), campos obligatorios (400) | ⚠️ no ejecutada |
| C3.01 — Ruta protegida sin token → 401 | `auth.test.ts` → "una ruta protegida sin token devuelve 401 TOKEN_REQUERIDO" (+ token inválido, expirado y válido) | ⚠️ no ejecutada |
| C3.02 — Estudiante no accede a ruta de Admin (403) | `rbac.test.ts` → "un Estudiante no puede acceder a una ruta de Administrador (403)"; `usuarios.test.ts` → "un usuario no-Admin no puede listar usuarios (403)" | ⚠️ no ejecutada |
| C3.02 — Administrador accede a rutas de cualquier rol | `rbac.test.ts` → "un Administrador puede acceder a rutas de cualquier rol" | ⚠️ no ejecutada |
| C3.02 — Encargado accede a rutas de su laboratorio | `rbac.test.ts` → "un Encargado de Laboratorio puede acceder a las rutas de su laboratorio" (+ 403 en otro laboratorio, otros roles, parámetro inválido) | ⚠️ no ejecutada |
| C3.02 — Rutas con varios roles permitidos | `rbac.test.ts` → "admite rutas con varios roles permitidos…", doble rol, `checkRoleEstricto` | ⚠️ no ejecutada |
| C3.03 — No-Admin no puede listar usuarios (403) | `usuarios.test.ts` → "un usuario no-Admin no puede listar usuarios (403)" (5 roles) | ⚠️ no ejecutada |
| C3.03 — Creación de usuario con rol inválido (400) | `usuarios.test.ts` → "rechaza la creación de un usuario con rol inválido (400)" (+ lista vacía, `PUT /:id/rol` con rol inválido) | ⚠️ no ejecutada |
| C3.03 — Actualización de perfil propio exitosa | `usuarios.test.ts` → "actualiza el perfil propio (200)" (+ cambio de contraseña, campos no permitidos, Auditor 403) | ⚠️ no ejecutada |
| C3.03 — `GET /me`, `GET /usuarios`, `PUT /:id/rol` (criterios de finalización) | `usuarios.test.ts` → perfil sin hash, lista paginada con `meta`, cambio de roles en transacción, último admin, Encargado con laboratorios, estado | ⚠️ no ejecutada |
| Config y errores (soporte) | `env.test.ts` (4) y `errores.test.ts` (7) | ⚠️ no ejecutada |

**Total:** 60 tests nuevos (env 4, errores 7, auth 13, rbac 13, usuarios 23). Ninguno necesita PostgreSQL.

**Comandos** (desde la raíz del repo):

```bash
cd backend
npm install                 # también genera el cliente Prisma (postinstall); si no: npx prisma generate
npm run typecheck           # tsc --noEmit (incluye src/types/express.d.ts)
npm run lint
npm test                    # unitarios: salud, prisma, seed, prisma-modelos + los 5 archivos de la Parte 3
npx vitest run tests/auth.test.ts tests/rbac.test.ts tests/usuarios.test.ts tests/env.test.ts tests/errores.test.ts
# Prueba manual con la BD y el seed (Docker):
docker compose up -d && docker compose exec backend npm run prisma:seed
curl -s -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"correo":"admin@unihelp.edu","contrasena":"UniHelp2026!"}'
curl -s http://localhost:3000/api/usuarios -H "Authorization: Bearer <token>"
```

**Revisión estática realizada:**
- Imports relativos: los servicios usan `'../../prisma/prisma'`, y los tests mockean `'../prisma/prisma'`, que resuelve al **mismo** archivo `backend/prisma/prisma.ts`. Los helpers de tests se importan con `./helpers/...` y desde ahí `../../src/...`.
- En `src/` solo hay `import type` de `@prisma/client`, así que en los tests con Prisma mockeado no se carga el cliente generado.
- Express 5: los handlers `async` propagan los errores al middleware sin envoltorios y los middlewares síncronos lanzan errores que Express captura. `manejarErrores` tiene 4 parámetros y `rutaNoEncontrada` 1. No se reasigna `req.query`.
- Nombres de campos comprobados contra `schema.prisma`: `contrasenaHash`, `codigoInstitucional`, `motivoBloqueo`, `ultimoAcceso`, `roles → rol.codigo`, `laboratoriosAsignados.fechaFin/laboratorioId`, `usuarioRol.usuarioId/rolId` y `Rol.codigo` (único, sirve para `connect`).
- `@types/jsonwebtoken` ≥ 9.0.8 tipa `expiresIn` como `StringValue`: se hace un cast a `SignOptions['expiresIn']` (el formato ya lo valida `env.ts`).
- `vitest.config.ts` tiene `restoreMocks: true`. Además, cada archivo llama a `vi.resetAllMocks()` en `beforeEach` (desde `reiniciarPrismaFalso`), así que las implementaciones de un test no pasan al siguiente.

## 6. Regresión

- `tests/salud.test.ts` no cambió. `GET /api/salud` responde igual, porque el middleware de errores va después de las rutas. Ahora `app.ts` carga los servicios, que importan `prisma/prisma.ts`: el test **crea** un `PrismaClient` (no se conecta). Hace falta el cliente generado (ver W11).
- `tests/prisma.test.ts`, `seed.test.ts` y `prisma-modelos.test.ts` no se tocaron. `tests/setup.ts` solo fija variables JWT.
- `schema.prisma`, `migrations/`, `seed.ts` y `prisma.ts` sin cambios. `server.ts` mantiene la verificación de conexión de la Parte 2 y ahora valida antes el entorno.
- `docker-compose.yml` ya pasa `.env` completo al backend (`env_file`), incluido `JWT_SECRET` de `.env.example` (45 caracteres, ≥ 16).
- La cola de commits del HANDOFF solo crece; no se borró ninguna fila.

## 7. Errores y advertencias

- ⚠️ **No se ejecutó nada** (`npm`, `tsc`, ESLint, Vitest): la validación es solo estática.
- ⚠️ **W11:** `salud.test.ts` y cualquier otro test que importe `app.ts` **sin** mockear `prisma/prisma` necesitan ahora el cliente generado (`npx prisma generate`). El postinstall de `@prisma/client` normalmente lo ejecuta. Los tests de la Parte 3 mockean Prisma y no dependen de él.
- ⚠️ **W12:** con el JWT sin estado, un usuario bloqueado o con los roles cambiados conserva su token hasta que expira (8 h). E5.01 debe comprobar `usuario.estado === 'ACTIVO'` en la BD al solicitar un préstamo. Si se quiere revocación inmediata, `autenticar` puede consultar el estado (con coste de una consulta por petición).
- ⚠️ **W13:** la fila 7 del HANDOFF (Parte 1) commitea `backend/src backend/tests` completos. Si se ejecuta tal cual, **se llevará los archivos de la Parte 3** al commit de A1.01. Hay que sustituir esas rutas (ver la nota en HANDOFF §6).
- ⚠️ **W14:** no se registra en `auditoria` el login, los cambios de rol ni los de estado. Es tarea de F6.03 (middleware de auditoría), que debe engancharse a estos endpoints.
- ℹ️ No hay límite de intentos de login (rate limiting); se propone para K11.

## 8. Commits

| Hash o "pendiente" | Mensaje |
|---|---|
| pendiente | `feat(C3.01): agregar validación de entorno y middleware de errores` |
| pendiente | `feat(C3.02): agregar middlewares de autenticación JWT y RBAC` |
| pendiente | `feat(C3.03): agregar registro, login y gestión de usuarios` |
| pendiente | `docs(parte-03): agregar informe de la parte 3 y actualizar handoff` |

Comandos exactos en `docs/HANDOFF.md` §6 (filas 15–18). El registro y el login (C3.01) van en el commit de C3.03 porque `auth.service` reutiliza la proyección de perfil de `user.service` y `auth.test.ts` usa `/api/usuarios/me` como ruta protegida. Así cada commit compila y deja sus tests en verde.

## 9. Traspaso a la siguiente parte

Para la **Parte 4 (D4.01 categorías y laboratorios, D4.02 recursos)**:

- **Proteger rutas:** `router.use(autenticar)` y después `checkRole(ROLES.ADMINISTRADOR)` para escribir. La lectura queda abierta a cualquier rol autenticado (basta con `autenticar`). Imports: `../middleware/auth.middleware`, `../middleware/role.middleware` y `../constants/roles.constants`.
- **Alcance del Encargado (Conflicto 2):** en rutas con `:laboratorioId`, usar `checkLaboratorio('laboratorioId')`. Cuando el laboratorio sale de la BD (editar o dar de baja un recurso por `:id`), el **servicio** debe llamar a `tieneAlcanceLaboratorio(usuario, recurso.laboratorioId)` (`src/utils/rbac.util.ts`) y lanzar `ErrorProhibido('LABORATORIO_FUERA_DE_ALCANCE', …)`. Para eso el controlador pasa `obtenerUsuarioAutenticado(req)` al servicio.
- **Asignar encargados (D4.01):** el `laboratorios[]` del JWT sale de `laboratorios_encargados` con `fechaFin = null` y solo si el usuario tiene ENCARGADO_LAB. Al asignar hay que verificar que el usuario tenga ese rol. Al desasignar, cerrar con `fechaFin` y no dejar el laboratorio sin encargado (Conflicto 8). El Encargado verá el cambio en su siguiente login.
- **Errores y respuestas:** lanzar las subclases de `src/errors/app.error.ts`. Validar con DTOs zod en `src/dto/` (importan `./zod-es`) y reutilizar `idParamDto` y `paginacionDto` de `comun.dto.ts`. Las listas devuelven `{ data, meta: { pagina, porPagina, total } }`.
- **Tests:** copiar el patrón de `tests/usuarios.test.ts`. Para el mock: `vi.mock('../prisma/prisma', async () => ({ prisma: (await import('./helpers/prisma-falso')).crearPrismaFalso() }))`. Para los tokens: `bearer(USUARIOS.encargadoComputacion)` (laboratorio 1) o `bearer(USUARIOS.administrador)`. **Añadir a `crearPrismaFalso()`** los modelos que se usen (`categoria`, `laboratorio`, `recurso`, `laboratorioEncargado`…).
- **Parte 5:** `checkRoleEstricto(...ROLES_SOLICITANTES)` para solicitar préstamo. Comprobar en la BD que el usuario esté ACTIVO (W12).
