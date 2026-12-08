# HANDOFF — Estado vivo del proyecto UniHelp

> **Léelo primero.** Cada agente lo lee al empezar su parte y lo actualiza al terminar. Contiene el estado real, lo que debe hacer el siguiente agente y lo que quedó pendiente.

**Última actualización:** 08/12/2026 — Parte 3 (`backend-developer`)

---

## 1. Siguiente acción

**Siguiente parte:** **Parte 4 — Inventario (D4.01 categorías y laboratorios, D4.02 recursos)**
**Agente:** `backend-developer` (definición en `herramientas-claude/agents/backend-developer.md`)
**Leer antes:** `docs/CONVENCIONES.md` (§3.2 actualizado en la Parte 3), `docs/PLAN_POR_PARTES.md` §2, `matriz_actores.md` (Conflictos 2, 4 y 8), `docs/informes/PARTE_03_AUTH_USUARIOS.md` (§9 Traspaso).

---

## 2. Estado de las partes

| Parte | Tareas | Estado | Informe |
|---|---|---|---|
| 0 | Preparación | ✔ Completada | `informes/PARTE_00_PREPARACION.md` |
| 1 | A1.01, A1.02 | 🟡 Implementada; `npm`, tests y `docker compose` sin ejecutar | `informes/PARTE_01_ENTORNO.md` |
| 2 | B2.01, B2.02 | 🟡 Implementada; Prisma, migración, seed y tests sin ejecutar | `informes/INFORME_TAREA_B2.01.md`, `informes/PARTE_02_BASE_DATOS.md` |
| 3 | C3.01–C3.03 | 🟡 Implementada; tests (60 nuevos), `tsc` y ESLint sin ejecutar | `informes/PARTE_03_AUTH_USUARIOS.md` |
| 4 | D4.01–D4.02 | ⏳ Pendiente | — |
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

---

## 5. Advertencias abiertas

| # | Origen | Advertencia |
|---|---|---|
| W1 | B2.01 | Migración inicial escrita a mano. Falta validarla con `prisma validate`, `prisma migrate deploy` y `prisma migrate diff`. |
| W2 | Parte 0 | La skill `autocommit` y los agentes no están instalados en `.claude/`. Ejecutar `bash herramientas-claude/instalar.sh`. |
| W3 | Parte 0 | No se ha creado ningún commit. Ver §6. |
| W4 | Parte 1 | Nada de la Parte 1 se ha ejecutado (`npm install`, tests, `tsc`, ESLint, `docker compose`): solo revisión estática. Ver §8. |
| W5 | Parte 1 | El contenedor `backend` aplica la migración de B2.01 al arrancar: si W1 falla, el backend se reinicia en bucle (`docker compose logs backend`). |
| W6 | Parte 1 | No hay `package-lock.json`. Tras el primer `npm install` en `backend/` y `frontend/`, commitearlos (fila 10 de §6). |
| W7 | Parte 1 | El servicio `frontend` arranca Vite sin `index.html` ni `vite.config.ts` (404 en :5173) y la etapa `produccion` del frontend no compila hasta la Parte 7. |
| ~~W8~~ | Parte 1 | ~~`npm run prisma:seed` falla hasta B2.02~~ → **resuelta en la Parte 2** (`backend/prisma/seed.ts` existe). |
| W9 | Parte 2 | La skill `frontend-design` **no aparece** entre las skills de la sesión del 08/12 y no se pudo descargar (WebFetch/`curl` bloqueados). **Antes de la Parte 7**, ejecutar `bash herramientas-claude/instalar.sh` (la descarga de `github.com/anthropics/skills`) o `/plugin install frontend-design@claude-plugins-official`. |
| W10 | Parte 2 | Nada de la Parte 2 se ha ejecutado: `prisma generate`, `migrate deploy`, seed, tests unitarios (18) e integración (10). `tests/prisma-modelos.test.ts` y `typecheck` requieren `npx prisma generate`. |
| W11 | Parte 3 | Nada de la Parte 3 se ha ejecutado (60 tests nuevos, `typecheck`, `lint`). Además, `app.ts` ahora carga los servicios y por tanto `prisma/prisma.ts`: `tests/salud.test.ts` (que no mockea Prisma) necesita el cliente generado (`npx prisma generate`, que normalmente ejecuta el postinstall de `@prisma/client`). |
| W12 | Parte 3 | JWT sin estado: un usuario bloqueado o con los roles cambiados conserva su token hasta que expira (8 h). **E5.01 debe comprobar en la BD que `usuario.estado === 'ACTIVO'`** antes de crear un préstamo. |
| W13 | Parte 3 | La fila 7 de §6 commitea `backend/src backend/tests` completos y arrastraría los archivos de la Parte 3 al commit de A1.01. Ver la nota de la Parte 3 en §6. |
| W14 | Parte 3 | Login, cambio de roles y cambio de estado **no** se registran aún en `auditoria`: F6.03 debe engancharse a esos endpoints. Tampoco hay límite de intentos de login (proponerlo en K11). |

---

## 6. Commits pendientes (ejecutar EN ORDEN desde la raíz del repo)

El primer comando instala la skill. Los siguientes la usan.

| # | Parte | Comando |
|---|---|---|
| 1 | 0 | `bash herramientas-claude/instalar.sh` |
| 2 | 0 | `bash .claude/skills/autocommit/scripts/autocommit.sh docs parte-00 "agregar documentos de análisis, arquitectura, stack y plan" matriz_actores.md PROPUESTA_ARQUITECTURA.MD PROPUESTA_STACK.MD PLAN_DESARROLLO.md` |
| 3 | 2 | `bash .claude/skills/autocommit/scripts/autocommit.sh feat B2.01 "agregar esquema Prisma y migración inicial" backend/prisma docs/informes/INFORME_TAREA_B2.01.md` |
| 4 | 0 | `bash .claude/skills/autocommit/scripts/autocommit.sh chore parte-00 "agregar skill autocommit y agentes de desarrollo" herramientas-claude` |
| 5 | 0 | `bash .claude/skills/autocommit/scripts/autocommit.sh docs parte-00 "agregar plan por partes, convenciones y handoff" docs/PLAN_POR_PARTES.md docs/CONVENCIONES.md docs/HANDOFF.md docs/informes/PARTE_00_PREPARACION.md` |
| 6 | 1 | `bash .claude/skills/autocommit/scripts/autocommit.sh chore A1.01 "agregar gitignore, README y .env.example" .gitignore README.md .env.example` |
| 7 | 1 | `bash .claude/skills/autocommit/scripts/autocommit.sh feat A1.01 "agregar backend base con /api/salud y frontend mínimo" backend/package.json backend/tsconfig.json backend/vitest.config.ts backend/vitest.integracion.config.ts backend/eslint.config.mjs backend/.prettierrc.json backend/.prettierignore backend/src backend/tests frontend/package.json` |
| 8 | 1 | `bash .claude/skills/autocommit/scripts/autocommit.sh build A1.02 "configurar Docker Compose con db, backend y frontend" docker-compose.yml .dockerignore docker` |
| 9 | 1 | `bash .claude/skills/autocommit/scripts/autocommit.sh docs parte-01 "agregar informe de la parte 1 y actualizar handoff" docs/informes/PARTE_01_ENTORNO.md docs/HANDOFF.md` |
| 10 | 1 | *(solo después de `npm install` en backend y frontend)* `bash .claude/skills/autocommit/scripts/autocommit.sh build A1.01 "agregar package-lock de backend y frontend" backend/package-lock.json frontend/package-lock.json` |
| 11 | 2 | `bash .claude/skills/autocommit/scripts/autocommit.sh feat B2.02 "agregar cliente Prisma singleton, seed y prueba de conexión" backend/prisma/prisma.ts backend/prisma/seed.ts backend/prisma/probar-conexion.ts backend/src/server.ts backend/package.json` |
| 12 | 2 | `bash .claude/skills/autocommit/scripts/autocommit.sh test B2.02 "agregar tests del cliente Prisma, seed e integración con BD" backend/tests/prisma.test.ts backend/tests/seed.test.ts backend/tests/prisma-modelos.test.ts backend/tests/integracion` |
| 13 | 2 | `bash .claude/skills/autocommit/scripts/autocommit.sh chore parte-02 "descargar frontend-design en el instalador de skills" herramientas-claude/instalar.sh herramientas-claude/agents/frontend-designer.md docs/CONVENCIONES.md` |
| 14 | 2 | `bash .claude/skills/autocommit/scripts/autocommit.sh docs parte-02 "agregar informe de la parte 2 y actualizar handoff" docs/informes/PARTE_02_BASE_DATOS.md docs/HANDOFF.md` |
| 15 | 3 | `bash .claude/skills/autocommit/scripts/autocommit.sh feat C3.01 "agregar validación de entorno y middleware de errores" backend/src/config/env.ts backend/src/errors/app.error.ts backend/src/middleware/error.middleware.ts backend/src/dto/zod-es.ts backend/src/dto/comun.dto.ts backend/src/app.ts backend/src/server.ts backend/vitest.config.ts backend/vitest.integracion.config.ts backend/tests/setup.ts backend/tests/env.test.ts backend/tests/errores.test.ts` |
| 16 | 3 | `bash .claude/skills/autocommit/scripts/autocommit.sh feat C3.02 "agregar middlewares de autenticación JWT y RBAC" backend/src/constants/roles.constants.ts backend/src/types/auth.types.ts backend/src/types/express.d.ts backend/src/utils/jwt.util.ts backend/src/utils/rbac.util.ts backend/src/middleware/auth.middleware.ts backend/src/middleware/role.middleware.ts backend/tests/helpers/fabricas.ts backend/tests/rbac.test.ts` |
| 17 | 3 | `bash .claude/skills/autocommit/scripts/autocommit.sh feat C3.03 "agregar registro, login y gestión de usuarios" backend/src/utils/password.util.ts backend/src/dto/auth.dto.ts backend/src/dto/usuario.dto.ts backend/src/services/auth.service.ts backend/src/services/user.service.ts backend/src/controllers/auth.controller.ts backend/src/controllers/user.controller.ts backend/src/routes/auth.routes.ts backend/src/routes/user.routes.ts backend/src/routes/index.ts backend/tests/helpers/prisma-falso.ts backend/tests/auth.test.ts backend/tests/usuarios.test.ts` |
| 18 | 3 | `bash .claude/skills/autocommit/scripts/autocommit.sh docs parte-03 "agregar informe de la parte 3 y actualizar handoff" docs/informes/PARTE_03_AUTH_USUARIOS.md docs/HANDOFF.md docs/CONVENCIONES.md` |

> Nota (Parte 3, W13): la fila 7 usa `backend/src backend/tests` y, si se ejecuta tal cual, metería en el commit de A1.01 todos los archivos de la Parte 3. **Antes de ejecutarla**, sustituir esas dos rutas por `backend/src/app.ts backend/src/server.ts backend/src/routes/index.ts backend/src/routes/salud.routes.ts backend/tests/salud.test.ts`. Aun así, `app.ts`, `server.ts`, `routes/index.ts` y los `vitest*.config.ts` (fila 7) y `server.ts` (fila 11) se commitearán con su contenido actual, que ya incluye los cambios de la Parte 3, porque los cambios de varias partes están en el mismo archivo y sin commitear. Las filas 15 y 17 no fallan si esas rutas ya no tienen cambios. El registro y el login (C3.01) van en la fila 17 porque dependen de `user.service.ts` y sus tests usan `/api/usuarios/me`; así cada commit compila y deja sus tests en verde.

> Nota (Parte 2): las filas 1–10 aún no se han ejecutado, así que en la fila 3 (`backend/prisma`) entrarán también `prisma.ts`, `seed.ts` y `probar-conexion.ts`, y la fila 11 solo commiteará `server.ts` y `package.json` (ya incluido en la fila 7) si no quedan otros cambios. El script no falla si una ruta ya no tiene cambios. Si se prefiere un historial exacto por tarea, en la fila 3 sustituir `backend/prisma` por `backend/prisma/schema.prisma backend/prisma/migrations backend/prisma/scripts`.

> Nota: la fila 5 ya incluye `docs/HANDOFF.md` en su estado actual; si al llegar a la fila 9 no quedan cambios en él, el script solo commitea el informe (no es un error).

> Los agentes siguientes deben **añadir filas** a esta tabla, nunca borrar las anteriores. Cuando se ejecuten, mover las filas a la §7 con su hash.

---

## 7. Commits realizados

| Hash | Mensaje |
|---|---|
| — | (ninguno todavía) |

---

## 8. Validación pendiente acumulada

Comandos que alguien con permisos debe ejecutar para confirmar el trabajo hecho. Cada parte añade los suyos.

```bash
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
