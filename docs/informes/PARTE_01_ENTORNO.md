# Informe de Ejecución — Parte 01: Entorno

**Tareas:** A1.01, A1.02  **Agente:** `backend-developer`  **Fecha:** 08/12/2026
**Estado:** Completada con validación pendiente (no se pudieron ejecutar `npm`, `docker` ni tests)

## 1. Análisis previo

- **Estructura encontrada:** documentos de diseño en la raíz, `docs/` (Parte 0), `herramientas-claude/` y `backend/prisma/` de B2.01 (`schema.prisma`, migración `20261208000000_init`, `migration_lock.toml` y `scripts/verificar-esquema.mjs`). No existía ningún `package.json`, `.gitignore`, `README.md`, `.env.example` ni carpeta `docker/`.
- **Restricciones comprobadas:** el schema usa `prisma-client-js` y `url = env("DATABASE_URL")` (exige Prisma 6). El schema no declara `shadowDatabaseUrl`; `SHADOW_DATABASE_URL` se usa con `prisma migrate diff --shadow-database-url` (informe B2.01).
- **Estrategia:** crear la base del monorepo según `docs/CONVENCIONES.md` §2–§5, con un backend mínimo pero ejecutable (`GET /api/salud` + test) y un entorno Docker de desarrollo con etapas de producción preparadas para K11.03. No se toca nada de B2.01 ni se adelanta B2.02 (`prisma/prisma.ts`, `seed.ts`).

## 2. Archivos creados / modificados

| Archivo | Acción | Descripción |
|---|---|---|
| `.gitignore` | Creado | Ignora `node_modules/`, `dist/`, `build/`, `coverage/`, `.vite/`, `*.tsbuildinfo`, `.env` y `.env.*` (excepto `.env.example`), logs, archivos de SO y editores, `.claude/settings.local.json`. No ignora `herramientas-claude/`. |
| `README.md` | Creado | Descripción, stack, estructura, requisitos, arranque rápido con Docker, desarrollo sin Docker, scripts, enlace a `docs/HANDOFF.md` y a la instalación de la skill (`herramientas-claude/instalar.sh`). |
| `.env.example` | Creado | Las 16 variables de CONVENCIONES §5, comentadas y con valores de desarrollo. |
| `backend/package.json` | Creado | Dependencias y devDependencies de CONVENCIONES §3, scripts obligatorios (+ `test:watch`, `format:check`, `prisma:deploy`), bloque `"prisma": { "seed": "tsx prisma/seed.ts" }`, `engines.node >= 22`. |
| `backend/tsconfig.json` | Creado | CommonJS, `strict`, `rootDir "."`, `outDir "dist"`, include `src`, `prisma/*.ts`, `tests`. |
| `backend/vitest.config.ts` | Creado | Tests de `tests/**/*.test.ts` excepto `tests/integracion/`. |
| `backend/vitest.integracion.config.ts` | Creado | Tests de `tests/integracion/` en serie, `passWithNoTests`. |
| `backend/eslint.config.mjs` | Creado | ESLint 9 flat config: `@eslint/js` + `typescript-eslint` + `eslint-config-prettier`. |
| `backend/.prettierrc.json`, `backend/.prettierignore` | Creados | Comillas simples, punto y coma, ancho 100, `trailingComma: all`, LF. |
| `backend/src/app.ts` | Creado | `crearApp()` y `app` (sin `listen`): helmet, cors (`CORS_ORIGIN`), `express.json()`, router en `/api`. |
| `backend/src/server.ts` | Creado | `app.listen(PUERTO)`. |
| `backend/src/routes/index.ts` | Creado | `apiRouter`: punto único donde cada parte monta sus routers. |
| `backend/src/routes/salud.routes.ts` | Creado | `GET /api/salud` → `{ data: { estado: "ok" } }`. |
| `backend/tests/salud.test.ts` | Creado | 2 tests con Supertest (respuesta y cabeceras de seguridad). |
| `frontend/package.json` | Creado | Mínimo: scripts `dev`, `build`, `preview`, `test` y dependencias base de CONVENCIONES §4. |
| `docker-compose.yml` | Creado | Servicios `db`, `backend`, `frontend`, red `unihelp-red`, volumen `unihelp-db-datos`. |
| `docker/Dockerfile.backend` | Creado | Multi-stage: `base` (node:22-alpine + openssl), `dependencias`, `desarrollo`, `compilacion`, `produccion`. |
| `docker/Dockerfile.frontend` | Creado | Multi-stage: `dependencias`, `desarrollo` (Vite), `compilacion`, `produccion` (nginx 1.27). |
| `docker/nginx/frontend.conf` | Creado | SPA con `try_files` y proxy de `/api/` al backend (resolver de Docker). |
| `docker/init-db/01-crear-base-shadow.sql` | Creado | Crea `unihelp_shadow` de forma idempotente (`\gexec`). |
| `.dockerignore` | Creado | Excluye `node_modules`, `dist`, `.env*` (salvo `.env.example`), `.git`, `docs`, `.claude`, etc. |

No se modificó ningún archivo existente salvo `docs/HANDOFF.md`. `schema.prisma` y la migración de B2.01 están intactos.

## 3. Implementación

### A1.01 — Repositorio y estructura base
- Estructura `backend/`, `frontend/`, `docker/` creada según CONVENCIONES §2. Las subcarpetas vacías (`controllers/`, `services/`, etc.) no se crean: Git no versiona carpetas vacías y cada parte las creará con su primer archivo.
- **Backend mínimo ejecutable:** `app.ts` exporta la app sin `listen` (la usan los tests), `server.ts` arranca. `GET /api/salud` sirve a los tests, al healthcheck de Docker y a la comprobación manual. Las rutas siguen el patrón `routes/index.ts` → `/api`, para que las partes 3–6 solo añadan `apiRouter.use(...)`.
- **Tooling:** Vitest (unitarios / integración separados), ESLint flat config, Prettier y `tsc`. `start` = `node dist/src/server.js` es coherente con `rootDir "."` + `outDir "dist"` (`src/server.ts` → `dist/src/server.js`).

### A1.02 — Docker Compose y entornos
- **`db`:** `postgres:16-alpine`, puerto 5432, volumen persistente `unihelp-db-datos`, `docker/init-db` montado en `/docker-entrypoint-initdb.d`, healthcheck `pg_isready`. `POSTGRES_PASSWORD` es obligatoria (`${POSTGRES_PASSWORD:?...}`).
- **`backend`:** build `docker/Dockerfile.backend` (target `desarrollo`), espera a `db` *healthy*, puerto `${PUERTO:-3000}`, código montado en `/app` con `node_modules` en volumen anónimo. Al arrancar: `prisma migrate deploy && prisma generate && npm run dev`. Healthcheck con `wget` contra `/api/salud`.
- **`frontend`:** build `docker/Dockerfile.frontend` (target `desarrollo`), `vite --host 0.0.0.0 --port 5173`, código montado y `node_modules` en volumen anónimo.
- Los tres en la red `unihelp-red`.

## 4. Decisiones y supuestos

1. **Contexto de build = raíz del repo** para ambos Dockerfiles (permite copiar `docker/nginx/` en la imagen del frontend y usar un único `.dockerignore`).
2. **`DATABASE_URL` en dos sabores:** en `.env` apunta a `localhost` (herramientas desde el host); `docker-compose.yml` la **sobrescribe** para el backend con host `db`, construida a partir de `POSTGRES_*`. Igual con `SHADOW_DATABASE_URL`.
3. **`prisma` (CLI) en `dependencies`**, no en devDependencies: la imagen de producción ejecuta `prisma migrate deploy` al arrancar tras `npm prune --omit=dev`.
4. **El frontend no recibe el `.env` completo** (contendría `JWT_SECRET` y credenciales); solo `VITE_API_URL` y `VITE_PROXY_TARGET=http://backend:3000`. **La Parte 7 debe leer `process.env.VITE_PROXY_TARGET ?? 'http://localhost:3000'`** como destino del proxy `/api` en `vite.config.ts`.
5. **Volúmenes anónimos para `node_modules`:** tras cambiar dependencias hay que usar `docker compose up -d --build --renew-anon-volumes`.
6. **`CHOKIDAR_USEPOLLING=true`** en backend y frontend para que la recarga en caliente funcione con bind mounts de Windows.
7. **`npm ci` solo si existe `package-lock.json`**; mientras no exista, los Dockerfiles usan `npm install`.
8. **No se añade `dotenv`:** dentro de Docker las variables llegan por `env_file`. Fuera de Docker, la Prisma CLI lee `backend/.env` (el README indica `cp ../.env .env`). La lectura centralizada con zod (`src/config/env.ts`) queda para la parte que la necesite (JWT, Parte 3).
9. **`vitest.config.ts` y no `.mts`:** el paquete backend es CommonJS; `vitest/config` publica build CJS, así que funciona. Si aparece el aviso de Vite sobre la API CJS, renombrar a `vitest.config.mts` (y el de integración) y ajustar el script `test:integracion`.
10. **ESLint y Prettier ignoran `prisma/migrations/` y `prisma/scripts/`** (archivos de B2.01 que no deben reformatearse).
11. Versiones: mínimos conservadores con caret dentro de las mayores de CONVENCIONES (Express ^5.1, Prisma ^6.16, zod ^3.24, TypeScript ^5.8, Vitest ^3.2, ESLint ^9, Vite ^5.4, React ^18.3, Tailwind ^3.4). `bcryptjs ^2.4.3` + `@types/bcryptjs` y `nodemailer ^6` para evitar cambios de las mayores recientes.

## 5. Pruebas

| Prueba del plan | Test automatizado | Resultado |
|---|---|---|
| A1.01 — Las carpetas `backend/`, `frontend/`, `docker/` existen | Revisión de archivos (Glob) | ✔ |
| A1.01 — `.env.example` contiene las variables documentadas | Revisión contra CONVENCIONES §5 (16/16) | ✔ |
| A1.01 — Backend responde (`GET /api/salud`) | `backend/tests/salud.test.ts` (2 tests) | ⚠️ no ejecutada |
| A1.02 — `docker compose up -d` y `docker compose ps` con todo `Up` | Manual | ⚠️ no ejecutada |
| A1.02 — Acceso a PostgreSQL desde el contenedor del backend | `docker compose exec backend npx prisma migrate status` | ⚠️ no ejecutada |

`npm test` se intentó **una vez** y requiere aprobación manual (sesión no interactiva). Revisión estática realizada: imports relativos (`./routes` → `routes/index.ts`, `../src/app`), `esModuleInterop` para los imports por defecto de express/cors/helmet/supertest, tipos de Express 5, scripts de `package.json` frente a CONVENCIONES §3, ruta de `start` frente a `rootDir`/`outDir`, rutas `COPY` de los Dockerfiles frente al contexto raíz y `.dockerignore`, escape `$$` en los healthchecks de Compose.

**Comandos de validación:**

```bash
# A1.01 — backend
cd backend && npm install && npm run typecheck && npm run lint && npm test && npm run build && cd ..
# A1.01 — frontend (solo instalación; el build necesita la Parte 7)
cd frontend && npm install && cd ..

# A1.02 — Docker
cp .env.example .env
docker compose config --quiet
docker compose up -d --build
docker compose ps                                        # db y backend "healthy", frontend "Up"
curl http://localhost:3000/api/salud                     # {"data":{"estado":"ok"}}
docker compose exec backend npx prisma migrate status    # conexión a PostgreSQL desde el backend
docker compose exec db psql -U unihelp -d unihelp -c '\l'  # debe listar unihelp_shadow
```

## 6. Regresión

- `backend/prisma/schema.prisma`, `migrations/` y `scripts/verificar-esquema.mjs` no se modificaron.
- `tsconfig.json` incluye `prisma/*.ts` (no `prisma/scripts/*.mjs`), así que el script de B2.01 no entra en la compilación.
- La cola de commits previa de `docs/HANDOFF.md` se conserva íntegra.

## 7. Errores y advertencias

- ⚠️ **Nada se ha ejecutado** (`npm`, `docker`, tests): validación solo estática.
- ⚠️ **El backend en Docker ejecuta `prisma migrate deploy` al arrancar.** Si la migración manual de B2.01 tiene un error (W1), el contenedor `backend` fallará y se reiniciará en bucle: revisar `docker compose logs backend`.
- ⚠️ **Sin `package-lock.json`:** tras el primer `npm install` en `backend/` y `frontend/`, commitear los lockfiles (ver HANDOFF §6).
- ⚠️ **El frontend en Docker arranca Vite sin `index.html` ni `vite.config.ts`** (los crea la Parte 7): el contenedor está "Up" pero `http://localhost:5173` devuelve 404. La etapa `produccion` del frontend (`tsc -b && vite build`) no funcionará hasta la Parte 7.
- ⚠️ **`npm run prisma:seed` falla hasta B2.02** (no existe `prisma/seed.ts`).
- ⚠️ La recarga en caliente de `tsx watch` con bind mounts en Windows depende del polling; si no detecta cambios, reiniciar con `docker compose restart backend`.
- ⚠️ `init-db` solo se ejecuta con el volumen vacío. Si se creó antes, crear `unihelp_shadow` a mano (comando en el propio SQL).

## 8. Commits

| Hash o "pendiente" | Mensaje |
|---|---|
| pendiente | `chore(A1.01): agregar gitignore, README y .env.example` |
| pendiente | `feat(A1.01): agregar backend base con /api/salud y frontend mínimo` |
| pendiente | `build(A1.02): configurar Docker Compose con db, backend y frontend` |
| pendiente | `docs(parte-01): agregar informe de la parte 1 y actualizar handoff` |

| pendiente (tras `npm install`) | `build(A1.01): agregar package-lock de backend y frontend` |

Comandos exactos en `docs/HANDOFF.md` §6 (filas 6–10).

## 9. Traspaso a la siguiente parte

Para la **Parte 2 (B2.01 revisión + B2.02)**:

- `prisma` y `@prisma/client` ^6 ya están en `backend/package.json`, igual que `tsx` y el bloque `"prisma": { "seed": "tsx prisma/seed.ts" }`. Falta crear `backend/prisma/prisma.ts` (singleton) y `backend/prisma/seed.ts`; ambos entran en `tsconfig` por `prisma/*.ts`. Desde `src/` se importarán como `../prisma/prisma` (o `../../prisma/prisma` desde subcarpetas).
- La base `db` de Docker y `unihelp_shadow` permiten cerrar W1. Lo más simple es dentro del contenedor, donde `DATABASE_URL` y `SHADOW_DATABASE_URL` ya apuntan a `db`: `docker compose up -d --build` y luego `docker compose exec backend sh -c 'npx prisma validate && npx prisma migrate status && npx prisma migrate diff --from-migrations prisma/migrations --to-schema-datamodel prisma/schema.prisma --shadow-database-url "$SHADOW_DATABASE_URL" --exit-code'` (`--exit-code` devuelve 0 si no hay diferencias).
- Los tests de B2.02 que necesiten PostgreSQL van en `backend/tests/integracion/` (`npm run test:integracion`); los que no, mockeando Prisma, en `backend/tests/`.
- Para añadir rutas: `apiRouter.use('/<recurso>', router)` en `backend/src/routes/index.ts`. El middleware de errores (`AppError`) aún no existe: se añade en `app.ts` después de `app.use('/api', apiRouter)`.
