# UniHelp

Sistema de **inventario y control de préstamos de recursos de laboratorios universitarios**. Permite a estudiantes y docentes consultar el catálogo de recursos y solicitar préstamos; a los encargados de laboratorio aprobarlos, registrar devoluciones y gestionar el inventario; y a la administración consultar reportes y la auditoría del sistema.

| Capa | Tecnología |
|---|---|
| Backend | Node.js 22 + Express 5 + TypeScript (CommonJS) |
| Persistencia | PostgreSQL 16 + Prisma 6 |
| Frontend | React 18 + TypeScript + Vite 5 + Tailwind CSS 3 |
| Seguridad | JWT + roles (RBAC) |
| Infraestructura | Docker + Docker Compose, nginx |
| Pruebas | Vitest + Supertest / Testing Library |

Las decisiones técnicas obligatorias están en [`docs/CONVENCIONES.md`](docs/CONVENCIONES.md).

---

## Estado del proyecto

El desarrollo avanza por partes secuenciales (ver [`docs/PLAN_POR_PARTES.md`](docs/PLAN_POR_PARTES.md)). El estado real, la siguiente tarea y las validaciones pendientes están en **[`docs/HANDOFF.md`](docs/HANDOFF.md)**: léelo antes de empezar a trabajar.

---

## Estructura del repositorio

```
Proyecto/
├── backend/                 API REST (Express + Prisma)
│   ├── prisma/              schema.prisma, migrations/ (y seed.ts, prisma.ts en B2.02)
│   ├── src/                 app.ts, server.ts, routes/, controllers/, services/, ...
│   └── tests/               tests Vitest + Supertest (tests/integracion/ usa PostgreSQL)
├── frontend/                SPA React + Vite (se completa en la Parte 7)
├── docker/
│   ├── Dockerfile.backend   etapas desarrollo / produccion
│   ├── Dockerfile.frontend  etapas desarrollo (Vite) / produccion (nginx)
│   ├── nginx/               configuración de nginx para producción
│   └── init-db/             scripts de inicialización de PostgreSQL (base unihelp_shadow)
├── docs/                    HANDOFF, convenciones, plan por partes, informes
├── herramientas-claude/     skill autocommit y agentes de Claude Code (versionados)
├── docker-compose.yml       entorno de desarrollo: db + backend + frontend
├── .env.example             plantilla de variables de entorno
├── PLAN_DESARROLLO.md       plan de desarrollo por fases (A–K)
├── PROPUESTA_ARQUITECTURA.MD, PROPUESTA_STACK.MD, matriz_actores.md
└── README.md
```

---

## Requisitos

- **Docker Desktop** (o Docker Engine) con **Docker Compose v2** (`docker compose`).
- **Node.js 22 LTS** y npm 10 (solo si vas a ejecutar el backend, los tests o el frontend fuera de Docker).
- Git.

---

## Arranque rápido (Docker)

```bash
# 1. Variables de entorno
cp .env.example .env          # revisa POSTGRES_PASSWORD y JWT_SECRET

# 2. Levantar los servicios (db, backend, frontend)
docker compose up -d --build
docker compose ps             # db y backend deben aparecer "healthy"

# 3. Comprobar la API
curl http://localhost:3000/api/salud
# {"data":{"estado":"ok"}}
```

| Servicio | URL / puerto | Notas |
|---|---|---|
| `db` | `localhost:5432` | PostgreSQL 16; datos en el volumen `unihelp-db-datos` |
| `backend` | `http://localhost:3000/api` | Aplica las migraciones de Prisma al arrancar y recarga en caliente |
| `frontend` | puerto `80` del contenedor | Build estático servido por nginx, que reenvía `/api` al backend. En Dokploy el dominio apunta a `frontend:80` por `dokploy-network`. Recarga en caliente: `cd frontend && npm run dev` (Vite, `http://localhost:5173`) |

Comandos útiles:

```bash
docker compose logs -f backend                         # ver logs
docker compose exec backend npx prisma migrate status  # estado de migraciones
docker compose exec db psql -U unihelp -d unihelp      # consola SQL
docker compose up -d --build --renew-anon-volumes      # tras cambiar package.json
docker compose down                                    # parar (conserva los datos)
docker compose down -v                                 # parar y BORRAR la base de datos
```

Cuentas de desarrollo: con `SEED_DESARROLLO=true` en `.env` (viene así en `.env.example`) el backend ejecuta `prisma db seed` en cada arranque. También se puede lanzar a mano: `docker compose exec backend npm run prisma:seed`. Todas usan la contraseña `UniHelp2026!` (`admin@unihelp.edu`, `estudiante@unihelp.edu`, `docente@unihelp.edu`, `encargado.computacion@unihelp.edu`, `auditor@unihelp.edu`, `soporte@unihelp.edu`...).

> El script `docker/init-db/01-crear-base-shadow.sql` (crea `unihelp_shadow`) solo se ejecuta cuando el volumen de PostgreSQL está vacío.

---

## Desarrollo sin Docker (backend)

Necesitas una PostgreSQL accesible (por ejemplo, solo la de Docker: `docker compose up -d db`).

```bash
cd backend
npm install
cp ../.env .env               # Prisma CLI lee backend/.env (DATABASE_URL con host localhost)
npm run prisma:deploy         # aplica las migraciones
npm run dev                   # http://localhost:3000/api/salud
```

Scripts del backend:

| Script | Qué hace |
|---|---|
| `npm run dev` | Servidor con recarga (`tsx watch src/server.ts`) |
| `npm run build` / `npm start` | Compila a `dist/` y arranca `dist/src/server.js` |
| `npm test` | Tests unitarios y de API (sin base de datos) |
| `npm run test:integracion` | Tests de `tests/integracion/` (requieren PostgreSQL) |
| `npm run lint` / `npm run format` | ESLint y Prettier |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run prisma:generate` / `prisma:migrate` / `prisma:deploy` / `prisma:seed` | Prisma |

---

## Herramientas de Claude Code

La skill `autocommit` (un commit por cambio funcional) y los agentes `backend-developer` y `frontend-designer` se versionan en `herramientas-claude/`. Para instalarlos en `.claude/`:

```bash
bash herramientas-claude/instalar.sh
```

Ver [`herramientas-claude/skills/autocommit/SKILL.md`](herramientas-claude/skills/autocommit/SKILL.md).

---

## Documentación

- [`docs/HANDOFF.md`](docs/HANDOFF.md): estado vivo del proyecto y siguiente acción.
- [`docs/CONVENCIONES.md`](docs/CONVENCIONES.md): convenciones técnicas obligatorias.
- [`docs/PLAN_POR_PARTES.md`](docs/PLAN_POR_PARTES.md): plan de ejecución por partes.
- [`docs/informes/`](docs/informes/): informe de cada parte.
- [`PLAN_DESARROLLO.md`](PLAN_DESARROLLO.md), [`PROPUESTA_ARQUITECTURA.MD`](PROPUESTA_ARQUITECTURA.MD), [`PROPUESTA_STACK.MD`](PROPUESTA_STACK.MD), [`matriz_actores.md`](matriz_actores.md).
