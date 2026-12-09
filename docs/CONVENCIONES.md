# Convenciones Técnicas — UniHelp

Documento **obligatorio** para todos los agentes y desarrolladores. Si una parte necesita cambiar una convención, debe justificarlo en su informe y actualizar este archivo y `docs/HANDOFF.md`.

---

## 1. Idioma y nombres

- **Dominio en español**, sin tildes ni "ñ" en identificadores: `Prestamo`, `Recurso`, `contrasenaHash`, `anio`.
- Textos visibles para el usuario (UI, mensajes de error de la API, correos) en **español con tildes**.
- Archivos backend: `<entidad>.<capa>.ts` → `prestamo.service.ts`, `auth.routes.ts` (como indica el plan).
- Componentes React en `PascalCase.tsx`; hooks `useAlgo.ts`.

## 2. Estructura del monorepo

```
Proyecto/
├── backend/
│   ├── prisma/            schema.prisma, migrations/, seed.ts, prisma.ts (cliente singleton, B2.02)
│   ├── src/
│   │   ├── app.ts         crea y exporta la app Express (sin listen; la usan los tests)
│   │   ├── server.ts      arranca el servidor (listen)
│   │   ├── config/        env.ts (lectura y validación de variables con zod)
│   │   ├── constants/     roles.constants.ts, etc.
│   │   ├── controllers/   reciben req/res, llaman a servicios; sin lógica de negocio
│   │   ├── services/      reglas de negocio y acceso a datos (Prisma)
│   │   ├── routes/        routers Express + index.ts que los monta en /api
│   │   ├── middleware/    auth, roles, auditoría, validación, errores
│   │   ├── dto/           esquemas zod de entrada + tipos inferidos
│   │   ├── errors/        AppError y subclases (400, 401, 403, 404, 409)
│   │   ├── jobs/          tareas periódicas con setInterval que arranca server.ts (Parte 5: vencimientos; Parte 6: notificaciones)
│   │   ├── templates/     plantillas de correo (F6.02)
│   │   └── utils/
│   └── tests/             *.test.ts (Vitest + Supertest)
├── frontend/
│   └── src/  api/ components/ contexts/ hooks/ pages/ routes/ styles/ types/
├── docker/                Dockerfiles, nginx, init-db/
├── docs/                  informes/, diseno/, pruebas/, HANDOFF.md, ...
├── docker-compose.yml
└── .env.example
```

## 3. Backend

| Aspecto | Decisión |
|---|---|
| Runtime | Node.js 22 LTS (imagen `node:22-alpine`; en Alpine instalar `openssl` para Prisma) |
| Lenguaje | TypeScript `^5`, `strict: true`, módulos **CommonJS** (`"module": "commonjs"`) |
| Framework | Express `^5` (maneja errores de funciones `async` sin envoltorios) |
| ORM | **Prisma `^6`** y `@prisma/client` `^6`, fijados (el schema usa `url = env("DATABASE_URL")`; Prisma 7 lo cambia) |
| Validación | `zod` `^3` |
| Contraseñas | `bcryptjs` (JS puro, sin compilación nativa en Alpine), 10 rondas |
| JWT | `jsonwebtoken`; expiración `JWT_EXPIRES_IN` (por defecto `8h`) |
| Seguridad HTTP | `helmet`, `cors` |
| Correo | `nodemailer` |
| Dev | `tsx watch src/server.ts` |
| Tests | `vitest` + `supertest`. Los tests unitarios **mockean Prisma** (`vi.mock`) y no necesitan base de datos. Los que sí la necesitan van en `tests/integracion/` y se ejecutan con `npm run test:integracion` |
| Calidad | ESLint (flat config) + Prettier (comillas simples, punto y coma, ancho 100) |

**Scripts de `backend/package.json`:** `dev`, `build` (`tsc`), `start` (`node dist/src/server.js`), `test`, `test:integracion`, `lint`, `format`, `typecheck` (`tsc --noEmit`), `prisma:generate`, `prisma:migrate`, `prisma:seed`.

### 3.1 Formato de la API REST

- Prefijo `/api`. JSON en ambos sentidos. Rutas en español y plural: `/api/prestamos`, `/api/recursos`.
- **Éxito:** `{ "data": ... }`. Listas paginadas: `{ "data": [...], "meta": { "pagina", "porPagina", "total" } }` con query `?pagina=1&porPagina=20`.
- **Error:** `{ "error": { "codigo": "PRESTAMO_RECURSO_NO_DISPONIBLE", "mensaje": "Texto en español", "detalles"?: ... } }`.
- Códigos HTTP: 400 validación o regla de negocio, 401 sin token o token inválido, 403 rol o alcance insuficiente, 404 no existe, 409 conflicto (duplicado o estado incompatible).
- Nunca se devuelve `contrasenaHash`.
- (Parte 6) **Reportes** (`/api/reportes/*`): no se paginan. JSON `{ "data": [...], "meta": { "total", "truncado", "generadoEn", "laboratorios", ... } }`; con `?formato=csv` responden un archivo `text/csv; charset=utf-8` (`Content-Disposition: attachment`, BOM UTF-8, RFC 4180, CRLF, celdas que empiezan por `= + - @` prefijadas con `'`). El CSV se genera con `src/utils/csv.util.ts` (sin dependencias).
- (Parte 6) **Auditoría**: toda escritura relevante llama a `registrarAuditoria(tx, …)` (`src/services/auditoria.service.ts`) **dentro de la misma transacción** que el cambio, con una acción de `src/constants/auditoria.constants.ts`. La tabla `auditoria` es de solo inserción (trigger); no se escribe nunca con `update`/`delete`.

### 3.2 Autenticación y roles

- Cabecera `Authorization: Bearer <jwt>`.
- Payload del JWT: `{ sub: number (id de usuario), roles: RolCodigo[], laboratorios: number[] }`. `laboratorios` contiene los IDs de las asignaciones vigentes como Encargado (Conflicto 2).
- `req.usuario` se tipa en `src/types/express.d.ts`.
- `checkRole(...roles)` permite el acceso si el usuario tiene **alguno** de los roles. `ADMINISTRADOR` pasa cualquier `checkRole`, **excepto** en solicitar préstamo (solo `ESTUDIANTE` o `DOCENTE`).
- (Parte 3) Middlewares en `src/middleware/`: `autenticar` (auth.middleware.ts), `checkRole`, `checkRoleEstricto` (sin la excepción del ADMINISTRADOR; usar `checkRoleEstricto(...ROLES_SOLICITANTES)` para solicitar préstamo) y `checkLaboratorio('laboratorioId')` (alcance del Encargado según `req.params`) en role.middleware.ts. Cuando el laboratorio sale de la BD (p. ej. el de un recurso), el servicio usa `tieneAlcanceLaboratorio(usuario, laboratorioId)` de `src/utils/rbac.util.ts`. En controladores, `obtenerUsuarioAutenticado(req)`.
- (Parte 3) Errores: lanzar `ErrorValidacion` (400), `ErrorNoAutenticado` (401), `ErrorProhibido` (403), `ErrorNoEncontrado` (404) o `ErrorConflicto` (409) de `src/errors/app.error.ts` con `(codigo, mensaje, detalles?)`. Los DTOs zod se validan en el controlador con `dto.parse(...)`; el `ZodError` se convierte en 400 `VALIDACION_ERROR`.
- Doble rol (Conflicto 3): al solicitar un préstamo el cliente envía `rolSolicitante` (ESTUDIANTE o DOCENTE) y el backend verifica que el usuario lo tenga.
- Las reglas de negocio se validan **siempre en el backend**, aunque la UI también las aplique.

## 4. Frontend

| Aspecto | Decisión |
|---|---|
| Build | Vite `^5` + `@vitejs/plugin-react` |
| UI | React `^18.3` + TypeScript `strict` |
| Rutas | `react-router-dom` `^6` |
| Estado global | Context API (`AuthContext.tsx`, como pide el plan) |
| HTTP | Axios, instancia en `src/api/axios.ts` con interceptor que añade el JWT y que, ante un 401, cierra la sesión |
| Estilos | Tailwind CSS `^3.4` (`tailwind.config.js`) con los tokens del sistema de diseño |
| Entrada | `src/index.tsx` (lo indica el plan) |
| Tests | Vitest + `@testing-library/react` + `jsdom` |
| URL de la API | `import.meta.env.VITE_API_URL` (por defecto `/api`; Vite hace de proxy a `http://localhost:3000` en desarrollo) |

**Diseño visual:** todas las pantallas deben seguir `docs/diseno/SISTEMA_DISENO.md`, que crea la Parte 7 con la skill `frontend-design` de Anthropic (plugin `frontend-design:frontend-design` o `.claude/skills/frontend-design`, que instala `herramientas-claude/instalar.sh`). Las partes 8 a 10 **reutilizan** sus tokens y componentes; no inventan otra estética.

**Accesibilidad mínima:** etiquetas en todos los campos, foco visible, contraste AA y estados (cargando, vacío, error) en cada vista que consulta la API.

## 5. Variables de entorno (`.env.example`)

`NODE_ENV`, `PUERTO` (3000), `DATABASE_URL`, `SHADOW_DATABASE_URL`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ZONA_HORARIA` (Parte 6; zona IANA de las fechas de los correos, `America/Guayaquil` por defecto), `VITE_API_URL`.

(Parte 6) Las `SMTP_*` y `ZONA_HORARIA` se validan aparte con `obtenerConfigSmtp()` (`src/config/env.ts`); todas son opcionales y sus valores por defecto apuntan a Mailpit (`localhost:1025`). En Docker, `docker-compose.yml` fija `SMTP_HOST=mailpit` y la bandeja está en `http://localhost:8025`.

Nunca se commitea un `.env` real (la skill `autocommit` lo bloquea).

## 6. Commits

- Skill: `.claude/skills/autocommit/SKILL.md`.
- Formato: `<tipo>(<ID tarea>): <descripción en español, imperativo, ≤ 72 caracteres>`, por ejemplo `feat(C3.01): agregar registro e inicio de sesión con JWT`.
- Un commit por cambio funcional: un endpoint con sus tests, una pantalla, la configuración de un servicio, un informe, etc.
