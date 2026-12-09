# HANDOFF — Estado vivo del proyecto UniHelp

> **Léelo primero.** Cada agente lo lee al empezar su parte y lo actualiza al terminar. Contiene el estado real, lo que debe hacer el siguiente agente y lo que quedó pendiente.

**Última actualización:** 09/12/2026 — Parte 10 (`frontend-designer`: J10.01–J10.02, inventario del laboratorio y reportes conectados a rutas y menú, con 61 pruebas nuevas; **primera validación real del frontend**; commiteada por el usuario en `06689a2`; solo quedan sin commitear las últimas correcciones de este HANDOFF, ver §6 fila 47)

---

## 1. Siguiente acción

**Siguiente parte:** **Parte 11 (K11.01–K11.03, integración, E2E y despliegue)**. Antes, **validar el backend** (Partes 1–6; §8): no se ha ejecutado nunca y en esta sesión ni siquiera tiene `node_modules` ni cliente Prisma generado.
**Agente:** `backend-developer` para la Parte 11. Para validar, cualquiera con permisos de `npm`, `docker` y `git commit`.
**Leer antes:** `docs/informes/PARTE_10_FRONTEND_REPORTES.md` (§9 Traspaso), `PLAN_DESARROLLO.md` (K11.01–K11.03; J10.02 está truncada en el plan) y el informe de la Parte 6 (§7: muestreo del job de notificaciones y rol de PostgreSQL sin privilegios).
**Antes de empezar:** (1) validar el backend con la §8; (2) ejecutar la cola de §6 (filas 10 y 47) cuando el usuario decida commitear.
**Estado de validación:** el **frontend (Partes 7–10) está validado** desde el 09/12/2026: `npx tsc -b` sin errores, `npx vitest run` con 176 pruebas pasando y `npm run build` correcto. Las pruebas usan APIs simuladas; falta probarlo contra el backend real (K11.02).
**Nota de alcance:** esta sesión **no hizo commits** (instrucción del usuario). El usuario commiteó después, en una sola captura, el trabajo de la Parte 10 y la corrección de los informes: `06689a2`. Esa captura **no incluye** las últimas ediciones de este HANDOFF y de `PLAN_POR_PARTES.md` (fila 47 de §6). Vigilar `docs/PLAN_POR_PARTES.md`: su copia de trabajo difiere de `06689a2` (ver la fila 47).

---

## 2. Estado de las partes

| Parte | Tareas | Estado | Informe |
|---|---|---|---|
| 0 | Preparación | ✔ Completada | `informes/PARTE_00_PREPARACION.md` |
| 1 | A1.01, A1.02 | 🟡 Implementada; `npm`, tests y `docker compose` sin ejecutar | `informes/PARTE_01_ENTORNO.md` |
| 2 | B2.01, B2.02 | 🟡 Implementada; Prisma, migración, seed y tests sin ejecutar | `informes/INFORME_TAREA_B2.01.md`, `informes/PARTE_02_BASE_DATOS.md` |
| 3 | C3.01–C3.03 | 🟡 Implementada; tests (60 nuevos), `tsc` y ESLint sin ejecutar | `informes/PARTE_03_AUTH_USUARIOS.md` |
| 4 | D4.01–D4.02 | 🟡 Implementada; tests (58 unitarios + 5 de integración), `tsc` y ESLint sin ejecutar | `informes/PARTE_04_INVENTARIO.md` |
| 5 | E5.01–E5.03 | 🟡 Implementada; tests (49 unitarios + 8 de integración), `tsc` y ESLint sin ejecutar | `informes/PARTE_05_PRESTAMOS.md` |
| 6 | F6.01–F6.03 | 🟡 Implementada en `4142db6`; tests (43 unitarios + 6 de integración), `tsc` y ESLint sin ejecutar. Informe reescrito con la plantilla el 09/12/2026 | `informes/PARTE_06_REPORTES_AUDITORIA.md` |
| 7 | G7.01–G7.04 | 🟢 Implementada (`6f42d61`); **frontend validado el 09/12/2026** (`tsc -b`, Vitest y `vite build`); sin probar contra el backend real | `informes/PARTE_07_FRONTEND_BASE.md` |
| 8 | H8.01–H8.03 | 🟢 Implementada (`ee58c8e`); frontend validado el 09/12/2026; sin probar contra el backend real | `informes/PARTE_08_CATALOGO_PRESTAMOS.md` |
| 9 | I9.01–I9.03 | 🟢 Implementada (`54ad17a`); frontend validado el 09/12/2026; sin probar contra el backend real | `informes/PARTE_09_FRONTEND_ENCARGADO.md` |
| 10 | J10.01–J10.02 | 🟢 Implementada y conectada (código en `54ad17a` y `4bfcdb5`; rutas, menú, pruebas e informe en `06689a2`); **176 pruebas del frontend pasan**, `tsc -b` y `vite build` correctos; sin probar contra el backend real | `informes/PARTE_10_FRONTEND_REPORTES.md` |
| 11 | K11.01–K11.03 | ⏳ Pendiente | — |

Leyenda: ✔ completada y validada de extremo a extremo · 🟢 frontend validado (compila, pruebas con API simulada, build); falta probarlo contra el sistema real · 🟡 implementada con validación pendiente · ⏳ pendiente · ⛔ bloqueada.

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
- (Parte 5) Igual: `npm test` desde `backend/` requiere aprobación (se intentó una vez). Funcionan `git status`, `git log` y `git show --stat`.

- **(Sesión del 09/12/2026, Parte 10, interactiva):** `npm install`, `npx tsc -b`, `npx vitest run` y `npm run build` **funcionaron en `frontend/`** (usar rutas con `cd "<raíz>/frontend" && …`). El backend no tiene `node_modules` ni cliente Prisma generado, y Docker no se probó. Esa sesión no hizo commits por instrucción del usuario.

**Consecuencia:** el **frontend ya se valida de verdad** (en la sesión del 09/12/2026). El **backend** y Docker se verifican **solo por revisión estática** hasta que alguien ejecute la §8. Inténtalo una vez; si falla, no insistas y documenta los comandos de validación en tu informe.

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
34. (Parte 5) Préstamos en `/api/prestamos`: `POST /` (solo ESTUDIANTE o DOCENTE, `checkRoleEstricto`), `GET /` y `GET /:id` (Estudiante y Docente los suyos; Encargado los de sus laboratorios según el JWT y los suyos; AUDITOR y ADMINISTRADOR todos; SOPORTE_TECNICO no accede; `?propios=true` = "Mis préstamos"), `PUT /:id/aprobar`, `PUT /:id/rechazar` (`{ motivo }`), `POST /:id/devolucion` (Encargado del laboratorio o ADMINISTRADOR) y `PATCH /:id/mora` (solo ADMINISTRADOR). `devolucion.routes.ts` se monta en `/prestamos` **antes** que `prestamo.routes.ts` y lleva `autenticar` en cada ruta.
35. (Parte 5) W12 resuelta: `crearPrestamo` lee el usuario en la BD (403 `USUARIO_NO_ACTIVO` si no está ACTIVO) y resuelve el rol solicitante (Conflicto 3) con los roles **de la BD**. `rolSolicitante` es obligatorio solo si el usuario es Estudiante y Docente; el plazo máximo depende de ese rol (`configuracion_sistema`: 3 y 7 días por defecto).
36. (Parte 5) W15 resuelta para préstamos: `asegurarGestionLaboratorio(usuario, laboratorioId)` (`prestamo.service.ts`) deja pasar al ADMINISTRADOR; al Encargado le exige el laboratorio en el JWT (403 `LABORATORIO_FUERA_DE_ALCANCE`) **y** `laboratorioEncargado.findFirst({ where: { laboratorioId, usuarioId, fechaFin: null, usuario: { estado: 'ACTIVO' } } })` (403 `ENCARGADO_NO_VIGENTE`). La usan aprobar, rechazar y devolver. Reutilizarla para cualquier escritura nueva por laboratorio.
37. (Parte 5) Solicitar exige: cuenta ACTIVA, sin préstamos VENCIDOS ni ACTIVOS fuera de plazo y sin moras PENDIENTES (400 `USUARIO_CON_PRESTAMOS_VENCIDOS` / `USUARIO_CON_MORA`); recursos existentes, de **un** laboratorio activo y DISPONIBLES (400 `PRESTAMO_RECURSO_NO_DISPONIBLE`); máximo `maxRecursosPorPrestamo`; fecha de devolución futura en ISO 8601 **con zona**; y ninguna solicitud PENDIENTE del mismo recurso por el mismo usuario (409 `SOLICITUD_DUPLICADA`).
38. (Parte 5) Conflicto 1: nadie aprueba ni rechaza su propia solicitud (403 `REVISION_PROPIA_PROHIBIDA`) ni registra la devolución de su propio préstamo (403 `DEVOLUCION_PROPIA_PROHIBIDA`). Al aprobar se comprueba también que el solicitante sigue ACTIVO y sin morosidad (409) y que la fecha esperada no ha pasado (409 `PRESTAMO_FECHA_VENCIDA`).
39. (Parte 5) Concurrencia: aprobar, rechazar y devolver van en `prisma.$transaction` con **UPDATE condicionados** (`updateMany` con `estado` en el `where` y comprobación de `count`): préstamo `PENDIENTE → ACTIVO` y recursos `DISPONIBLE → PRESTADO`; si otra transacción se adelantó, se lanza 409 (`PRESTAMO_NO_PENDIENTE`, `RECURSO_YA_NO_DISPONIBLE`, `PRESTAMO_NO_DEVOLVIBLE`) y se revierte todo. El índice parcial `detalles_prestamo_recurso_activo_key` es la última defensa (P2002 → 409).
40. (Parte 5) Devolución **total**: un elemento por cada detalle ACTIVO (`{ recursoId, condicion, observaciones? }`; 400 `DEVOLUCION_INCOMPLETA` / `RECURSO_NO_PERTENECE_AL_PRESTAMO`). BUENO → DISPONIBLE, DANADO → EN_REPARACION, PERDIDO → PERDIDO. DANADO y PERDIDO exigen `observaciones` y abren una `Incidencia` ABIERTA (DANO / PERDIDA). El préstamo pasa a COMPLETADO con `fechaDevolucionReal` y `recibidoPorId`.
41. (Parte 5) Mora (Conflicto 5) la calcula el sistema (`calcularMora` en `mora.service.ts`): cada día o fracción de retraso cuenta; se descuentan `diasGracia`; importe = días cobrables × `montoMoraPorDia` (en céntimos). Se crea una `Mora` PENDIENTE (1 por préstamo) solo si hay días cobrables. `GET /api/prestamos/:id` devuelve `moraEstimada` en los préstamos ACTIVOS o VENCIDOS. El ADMINISTRADOR la marca PAGADA o CONDONADA (con motivo) con `PATCH /api/prestamos/:id/mora`. No hay bloqueo automático de la cuenta por mora: la mora ya impide solicitar.
42. (Parte 5) Vencimientos: `marcarPrestamosVencidos()` (ACTIVO con fecha pasada → VENCIDO) la ejecutan el job `src/jobs/vencimientos.job.ts` (al arrancar y cada 15 min; lo inicia `server.ts`) y los GET de préstamos. Nueva carpeta `src/jobs/` (CONVENCIONES §2). La regla de morosidad de E5.01 no depende del job.
43. (Parte 5) `configuracion.service.ts › obtenerConfiguracion()` lee la fila 1 de `configuracion_sistema` (valores por defecto si falta) y convierte `montoMoraPorDia` a número. Solo lectura: no hay endpoint para editar la configuración.
44. (Parte 5) Utilidades para reutilizar: `SELECT_PRESTAMO`, `PrestamoApi`, `buscarPrestamo`, `asegurarGestionLaboratorio`, `estaEnCurso` y `ESTADOS_PRESTAMO_EN_CURSO` (`prestamo.service.ts`); `calcularMora`, `marcarPrestamosVencidos`, `obtenerMorosidad`, `SELECT_MORA` y `MS_POR_DIA` (`mora.service.ts`); `SELECT_INCIDENCIA` y `ESTADO_RECURSO_POR_CONDICION` (`devolucion.service.ts`).
45. (Parte 5) Tests: el Prisma falso tiene `prestamo`, `detallePrestamo`, `mora`, `incidencia` y `configuracionSistema` completos (`modeloFalso()` incluye `findUniqueOrThrow`). `configuracionSistema.findUnique` sin mock → valores por defecto. Los tests que listan préstamos deben mockear `prestamo.updateMany` (lo usa `marcarPrestamosVencidos`). Fábricas nuevas: `filaPrestamo` (con `recursos: number[]`; detalle `id = prestamoId * 10 + n`), `filaMora` y `FECHA_FUTURA`.

---

46. (Parte 7) Frontend en `frontend/src/`: `api/axios.ts` (cliente `clienteApi`, JWT en `localStorage` con la clave `unihelp.token`, y 401 con sesión → evento `unihelp:sesion-caducada`), `contexts/AuthContext.tsx` + `hooks/useAuth.ts` (al cargar, `GET /usuarios/me` si hay token), `routes/RutaProtegida.tsx` (sin sesión → `/login`; sin rol → `/no-autorizado`), `utils/roles.ts` (`tieneAlgunRol` espeja `checkRole`, solo para la UI). Rutas: `/login`, `/registro`, `/inicio`, `/perfil`, `/admin/usuarios`. Tokens y componentes en `docs/diseno/SISTEMA_DISENO.md`; `Campo`, `Boton`, `Alerta`, `Modal`, `Paginacion` y `Cargando` en `components/comun/`. El proxy `/api` usa `VITE_PROXY_TARGET` (decisión 10). Tests en `frontend/src/tests/` (Vitest + jsdom; `fabricas.tsx` con `crearPerfil`, `proveedorSesion` y `errorApi`).

48. (Parte 9) Gestión del Encargado en `/encargado/solicitudes` (`SolicitudesPendientesPage`: aprobar con `PUT /prestamos/:id/aprobar` y rechazar con motivo) y `/encargado/devoluciones` (`DevolucionesPage`: lista ACTIVOS o VENCIDOS, abre `GET /prestamos/:id` para la mora estimada y registra la devolución total). Ambas con `RutaProtegida roles={['ENCARGADO_LAB']}` (el ADMINISTRADOR pasa). Componentes en `components/prestamo/{SolicitudRow,AccionesPrestamo,ModalRechazo}.tsx` y `components/devolucion/{EstadoRecursoSelector,FormularioDevolucion,ResumenDevolucion}.tsx`. API en `prestamos.api.ts` (`listarPrestamosGestion`, `obtenerPrestamo`, `aprobarPrestamo`, `rechazarPrestamo`, `registrarDevolucion`). Un préstamo propio no se aprueba, rechaza ni devuelve desde la UI (decisión 38). Las pantallas descartan en el cliente los laboratorios que no están en `usuario.laboratorios` (salvo el ADMINISTRADOR).
47. (Parte 8) Catálogo y préstamos del solicitante en `/catalogo` (cualquier rol autenticado), `/prestamos/solicitar` y `/mis-prestamos` (solo ESTUDIANTE y DOCENTE: `RutaProtegida estricto roles={ROLES_SOLICITANTES}`, el ADMINISTRADOR no entra, como `checkRoleEstricto`). La solicitud se arma en `contexts/SolicitudContext.tsx` (en memoria; un solo laboratorio, máximo 20, sin repetidos ni recursos no disponibles). API en `api/{recursos,catalogos,prestamos}.api.ts`; `listarMisPrestamos` envía siempre `propios=true`. Estados y tonos en `utils/estados.ts`; fechas e importes en `utils/fechas.ts` (`aIsoConZona` para `fechaDevolucionEsperada`). `MoraPrestamo.montoTotal` es `string` (Decimal de Prisma).

49. (Parte 10) Inventario del laboratorio en `/encargado/recursos` (`RecursosLabPage`: alta, edición y baja lógica con motivo; `RutaProtegida roles={['ENCARGADO_LAB']}`, el ADMINISTRADOR pasa; el AUDITOR **no** entra) y reportes en `/reportes` (`ReportesPage`: pestañas inventario, préstamos y "Vencidos y morosos"; `roles={['ENCARGADO_LAB', 'AUDITOR']}`, el ADMINISTRADOR pasa). Menú: "Inventario" y "Reportes". Alcance en tres capas: el formulario solo ofrece `usuario.laboratorios`, la lista descarta recursos de laboratorios ajenos y el backend responde 403 `LABORATORIO_FUERA_DE_ALCANCE`; los 409 de la baja (`RECURSO_CON_PRESTAMO_ACTIVO`, `RECURSO_CON_SOLICITUD_PENDIENTE`) se muestran en el diálogo. CSV con `descargarReporteCsv` (Axios, `responseType: 'blob'`, separador `puntoycoma` por defecto) y `guardarArchivo` (`utils/descarga.ts`); el PDF es `window.print()` (no hay endpoint de PDF). `frontend/tsconfig.node.json` usa `emitDeclarationOnly` (el `noEmit` anterior rompía `tsc -b`, TS6310).

---

## 5. Advertencias abiertas

| # | Origen | Advertencia |
|---|---|---|
| W1 | B2.01 | Migración inicial escrita a mano. Falta validarla con `prisma validate`, `prisma migrate deploy` y `prisma migrate diff`. |
| ~~W2~~ | Parte 0 | ~~La skill `autocommit` y los agentes no están instalados en `.claude/`~~ → **resuelta**: `.claude/skills/autocommit`, `.claude/skills/frontend-design` y `.claude/agents/` existen y están en el commit `3d92c79`. |
| ~~W3~~ | Parte 0 | ~~No se ha creado ningún commit~~ → **resuelta**: el usuario creó el commit `3d92c79` (ver §7 y W19). |
| W4 | Parte 1 | Nada de la Parte 1 se ha ejecutado (`npm install`, tests, `tsc`, ESLint, `docker compose`): solo revisión estática. Ver §8. |
| W5 | Parte 1 | El contenedor `backend` aplica la migración de B2.01 al arrancar: si W1 falla, el backend se reinicia en bucle (`docker compose logs backend`). |
| W6 | Parte 1 | Falta `backend/package-lock.json` (en `backend/` no se ha ejecutado `npm install`). `frontend/package-lock.json` ya existe y **se commiteó en `a59f60d`** (Parte 5). Tras el `npm install` del backend, commitear `backend/package-lock.json` (fila 10 de §6). |
| ~~W7~~ | Parte 1 | ~~El servicio `frontend` arranca Vite sin `index.html` ni `vite.config.ts`~~ → **resuelta**: la Parte 7 creó ambos y `npm run build` compila (09/12/2026). Queda sin comprobar la etapa `produccion` del `Dockerfile.frontend` dentro de Docker. |
| ~~W8~~ | Parte 1 | ~~`npm run prisma:seed` falla hasta B2.02~~ → **resuelta en la Parte 2** (`backend/prisma/seed.ts` existe). |
| ~~W9~~ | Parte 2 | ~~La skill `frontend-design` no está instalada~~ → **resuelta**: está en `.claude/skills/frontend-design/SKILL.md` (commit `3d92c79`). |
| W10 | Parte 2 | Nada de la Parte 2 se ha ejecutado: `prisma generate`, `migrate deploy`, seed, tests unitarios (18) e integración (10). `tests/prisma-modelos.test.ts` y `typecheck` requieren `npx prisma generate`. |
| W11 | Parte 3 | Nada de la Parte 3 se ha ejecutado (60 tests nuevos, `typecheck`, `lint`). Además, `app.ts` ahora carga los servicios y por tanto `prisma/prisma.ts`: `tests/salud.test.ts` (que no mockea Prisma) necesita el cliente generado (`npx prisma generate`, que normalmente ejecuta el postinstall de `@prisma/client`). |
| ~~W12~~ | Parte 3 | ~~E5.01 debe comprobar en la BD que `usuario.estado === 'ACTIVO'`~~ → **resuelta en la Parte 5** (decisión 35): `crearPrestamo` comprueba el estado y los roles en la BD. Sigue siendo cierto que el JWT es sin estado para el resto de endpoints. |
| ~~W13~~ | Parte 3 | ~~La fila 7 de §6 arrastraría los archivos de la Parte 3 al commit de A1.01~~ → **ya no aplica**: las filas 1–9 y 11–18 quedaron cubiertas por el commit único `3d92c79` (ver W19). |
| W14 | Parte 3 | Login, cambio de roles y cambio de estado **no** se registran aún en `auditoria`: F6.03 debe engancharse a esos endpoints. Tampoco hay límite de intentos de login (proponerlo en K11). F6.03 debe auditar también las escrituras del inventario (Parte 4): alta, edición y baja de recursos, y asignación y sustitución de encargados. **(Parte 5)** Y las de préstamos: crear (`POST /api/prestamos`), aprobar, rechazar, registrar la devolución (cambios de estado de recursos, incidencias y mora) y resolver moras; mejor con `tx.auditoria.create` dentro de la misma transacción. |
| ~~W15~~ | Parte 4 | ~~E5.02/E5.03 deberían comprobar en la BD que la asignación del Encargado sigue vigente~~ → **resuelta en la Parte 5 para préstamos** (decisión 36: `asegurarGestionLaboratorio` en aprobar, rechazar y devolver; también exige la cuenta ACTIVA). **Queda pendiente** aplicarla a las escrituras de recursos (`recurso.service.ts`, Parte 4): un Encargado desasignado sigue pudiendo crear, editar o dar de baja recursos hasta que caduca su token. |
| W16 | Parte 4 | Conflicto 9 sin implementar: no hay endpoint para que Soporte Técnico cambie un recurso entre `EN_REPARACION` y `DISPONIBLE`, ni para gestionar incidencias. El plan no tiene una tarea para esto; hay que decidir en qué parte se hace. **(Parte 5)** E5.03 ya abre incidencias ABIERTAS (DANO / PERDIDA) y deja los recursos en EN_REPARACION o PERDIDO, pero nadie puede cerrarlas ni devolver el recurso a DISPONIBLE. |
| W17 | Parte 4 | Nada de la Parte 4 se ha ejecutado: 58 tests unitarios (`categorias`, `laboratorios`, `recursos`), 5 de integración (`tests/integracion/inventario.test.ts`), `typecheck` y `lint`. Solo hubo revisión estática. Ver §8. |
| W18 | Parte 4 | `PATCH /api/usuarios/:id/estado` (Parte 3) no comprueba si el usuario es el último encargado de un laboratorio. Si se bloquea o desactiva, el laboratorio se queda con una asignación "vigente" inoperante. Solución actual: el Administrador lo sustituye con `PUT /api/laboratorios/:laboratorioId/encargados/:usuarioId`. Valorar avisar o bloquear en la Parte 3 o en K11. **(Parte 5)** Mitigada en préstamos: un Encargado no ACTIVO no aprueba, rechaza ni recibe devoluciones (decisión 36); el Administrador puede hacerlo en cualquier laboratorio. |
| W19 | Parte 4 | El commit `3d92c79` ("development of the part of the PARTE01 and PARTE003 of the plament") agrupa **todo** el trabajo de las Partes 0–3, la instalación de `.claude/` y el código y los tests unitarios de la Parte 4. **No sigue** el formato Conventional Commits de CONVENCIONES §6 (`<tipo>(<ID>): <descripción>`) ni la regla de un commit por cambio funcional, así que el historial no permite ver el avance tarea por tarea. No se reescribe el historial (reescribirlo es decisión del usuario). A partir de ahora, usar siempre la skill `autocommit`. |
| W20 | Parte 5 | Nada de la Parte 5 se ha ejecutado: 49 tests unitarios (`prestamos`, `devoluciones`, `mora`), 8 de integración (`tests/integracion/prestamos.test.ts`, 2 de concurrencia), `typecheck` y `lint`. Solo hubo revisión estática. Ver §8. Algunas líneas de los tests superan los 100 caracteres (`npm run format` las ajusta). |
| W21 | Parte 5 | El control de concurrencia de E5.02/E5.03 supone que Prisma 6 traduce `updateMany({ where: { id, estado } })` a un único `UPDATE … WHERE … AND estado = …` (PostgreSQL reevalúa el `WHERE` tras el bloqueo de fila). Lo comprueban los 2 tests de integración de concurrencia; si fallan, pasar a `SELECT … FOR UPDATE` (`$queryRaw`) o `isolationLevel: 'Serializable'`. Además, dos aprobaciones que compartan varios recursos podrían interbloquearse (PostgreSQL aborta una → 500); poco probable. |
| W22 | Parte 5 | El commit manual `a59f60d` ("PART 4, generation of the part of devolution, and lending section") incluye todo `backend/src` de la Parte 5, `tests/helpers/`, los pendientes de la Parte 4 (filas 19 y 20) y `frontend/package-lock.json`. Como W19, no sigue Conventional Commits ni un commit por tarea. Los tests de la Parte 5, el informe, `CONVENCIONES.md` y el HANDOFF quedaron fuera de `a59f60d`, pero **el usuario los commiteó después en `0f097c6`** (corregido el 09/12/2026; las filas 21–24 ya están cubiertas). |
| W23 | Parte 5 | Fuera del plan y sin implementar: cancelar una solicitud por el propio solicitante (estado CANCELADO), editar `configuracion_sistema` (matriz §2.4) y bloquear automáticamente la cuenta por mora (Conflicto 6; hoy la mora solo impide solicitar). Sin el `PATCH /api/prestamos/:id/mora` del Administrador, una mora bloquearía al usuario para siempre. |
| ~~W24~~ | Parte 7 | ~~Nada de la Parte 7 se ha ejecutado~~ → **resuelta el 09/12/2026**: `npm install`, `tsc -b`, Vitest (21 pruebas de la parte) y `vite build` se ejecutaron en la sesión de la Parte 10. Hizo falta corregir `tsconfig.node.json` (decisión 49). Falta probarla contra el backend real. |
| ~~W25~~ | Parte 7 | ~~`frontend/package-lock.json` desactualizado por `@types/node`~~ → **resuelta el 09/12/2026**: `npm install` actualizó el lock (+18 líneas). Commiteado en `06689a2`. |
| W26 | Parte 7 | `components/comun/Modal.tsx` cierra con Escape, pero no atrapa el foco dentro del diálogo ni lo devuelve al botón que lo abrió. Pendiente en K11.02 (accesibilidad). |
| W27 | Parte 7 | Sin tests automatizados para: registro con correo duplicado, actualización del perfil propio y creación de usuario desde la UI (ver informe §5). |
| W28 | Parte 7 | El frontend trata cualquier 401 con sesión como sesión caducada. Si `GET /api/usuarios/me` responde 401 tras un fallo transitorio, se cierra la sesión. Verificar en la validación end to end (K11.02). |
| ~~W29~~ | Parte 8 | ~~Nada de la Parte 8 se ha ejecutado~~ → **resuelta el 09/12/2026**: `tsc -b`, Vitest (176 pruebas en el frontend) y `vite build` correctos. Las pruebas usan APIs simuladas. |
| W30 | Parte 8 | La selección de recursos de la solicitud vive solo en memoria (`SolicitudContext`): recargar la página la vacía. |
| W31 | Parte 8 | El plazo máximo de devolución y el máximo de recursos por préstamo solo los valida el servidor; el usuario los ve cuando el backend los rechaza. Valorar un endpoint de lectura de `configuracion_sistema` (ver W23). |
| W32 | Parte 8 | Dos usuarios pueden pedir el mismo recurso a la vez; lo resuelve el backend al aprobar (decisión 39). |
| W33 | Parte 8 | El solicitante no puede cancelar una solicitud pendiente (W23), así que `PrestamoCard` no ofrece esa acción. |
| ~~W35~~ | Parte 9 | ~~Nada de la Parte 9 se ha ejecutado~~ → **resuelta el 09/12/2026**: `tsc -b`, Vitest (176 pruebas en el frontend) y `vite build` correctos. Las pruebas usan APIs simuladas. |
| W36 | Parte 9 | La devolución es solo total (decisión 40): un recurso que no vuelve se registra como "Perdido" con descripción. |
| W37 | Parte 9 | La mora que muestra el formulario de devolución es una estimación al abrirlo; la definitiva la calcula el backend al registrar y es la que muestra el resumen. |
| W38 | Parte 9 | La bandeja y las devoluciones filtran en el cliente por `usuario.laboratorios` (JWT): un Encargado recién asignado no ve su laboratorio hasta volver a iniciar sesión (W15–W19). |
| W39 | Parte 9 | Sin selección múltiple en la bandeja: cada solicitud se aprueba o rechaza por separado. |
| W34 | Sesión 09/12 | **Corregida el 09/12/2026.** Antes decía que las Partes 8 en adelante estaban sin commitear. El usuario ya las commiteó a mano: Parte 7 en `6f42d61`, Parte 8 en `ee58c8e` y Parte 9 en `54ad17a` (que además arrastra el código de J10.01 y la capa de API de J10.02), y `4bfcdb5` añade `ReportesPage`. Ninguno sigue Conventional Commits ni un commit por tarea (como W19 y W22), así que las filas 25–41 de §6 pasaron a §7. La Parte 10 y la corrección de informes se commitearon en `06689a2`; solo quedan sin commitear las últimas ediciones de este HANDOFF (fila 47 de §6). |
| W40 | Parte 10 | La tarea J10.02 está **truncada** en `PLAN_DESARROLLO.md` (línea 642): sin archivos, dependencias, criterios ni pruebas. Se implementó según su descripción; completar el plan. |
| W41 | Parte 10 | El "PDF" de los reportes es la impresión del navegador (`window.print()`); no hay generación de PDF en el servidor. Si se exige, abrir una tarea de backend. |
| W42 | Parte 10 | `GET /api/recursos` no limita por laboratorio al Encargado, así que `RecursosLabPage` filtra en el cliente por `usuario.laboratorios` (JWT). Un Encargado recién asignado no ve su laboratorio hasta volver a iniciar sesión (como W38) y `meta.total` puede contar filas descartadas. Valorar acotar el listado en el servidor. |
| W43 | Parte 10 | Sin pantalla de auditoría (el Auditor solo tiene reportes en la interfaz aunque `GET /api/auditoria` existe) y sin interfaz de notificaciones. El plan no las pide; valorar para K11. |
| W44 | Parte 10 | Las pruebas del frontend (176) usan `vi.mock` de la capa de API: los 403 y 409 son simulados. La prueba real contra el backend es K11.02. |
| W45 | Parte 6 | El job de notificaciones toma 200 préstamos **antes** de filtrar los ya notificados: con más de 200 ya notificados en la ventana, los nuevos no se avisan nunca. Corregir antes de K11.03 (informe de la Parte 6, §7.2). |

---

## 6. Commits pendientes (ejecutar EN ORDEN desde la raíz del repo)

La skill ya está instalada en `.claude/skills/autocommit/` (W2 resuelta). **Las partes 0–9 y el código de J10.01–J10.02 ya están en el historial** (commits manuales del usuario, ver §7); las filas antiguas 1–9, 11–41 se archivaron allí con su hash. Esta sesión (Parte 10, 09/12/2026) **no hizo commits** por instrucción del usuario: lo que sigue está en el árbol de trabajo.

| # | Parte | Comando |
|---|---|---|
| 10 | 1 | *(solo después de `npm install` en `backend/`)* `bash .claude/skills/autocommit/scripts/autocommit.sh build A1.01 "agregar package-lock del backend" backend/package-lock.json` |
| 47 | 10 | `bash .claude/skills/autocommit/scripts/autocommit.sh docs parte-10 "actualizar handoff tras el commit de la parte 10" docs/HANDOFF.md docs/informes/PARTE_10_FRONTEND_REPORTES.md docs/informes/PARTE_07_FRONTEND_BASE.md` *(y `docs/PLAN_POR_PARTES.md` solo después de revisar su copia de trabajo)* |

> Nota: las antiguas filas 42–46 (rutas y menú, tests, `tsconfig.node.json` y `package-lock.json`, documentación) las commiteó el usuario en una sola captura, `06689a2` (ver §7). La fila 10 solo se puede ejecutar tras `npm install` en `backend/`.

> Los agentes siguientes deben **añadir filas** a esta tabla, nunca borrar las anteriores. Cuando se ejecuten, mover las filas a la §7 con su hash.

---

## 7. Commits realizados

| Hash | Mensaje |
|---|---|
| `3d92c79` | `development of the part of the PARTE01 and PARTE003 of the plament` (commit manual del usuario en `dev`; no sigue Conventional Commits, ver W19). Contiene las Partes 0–3, `.claude/` (skills `autocommit` y `frontend-design` y agentes) y el código y los tests unitarios de la Parte 4. |
| `a59f60d` | `PART 4, generation of the part of devolution, and lending section` (commit manual del usuario en `dev`; no sigue Conventional Commits, ver W22). Contiene las filas 19 y 20 de la Parte 4 (`tests/integracion/inventario.test.ts`, `PARTE_04_INVENTARIO.md`, HANDOFF de la Parte 4), `frontend/package-lock.json` (parte de la fila 10) y todo el código de la Parte 5: `backend/src/{controllers,dto,routes,services}/{prestamo,devolucion}.*`, `services/{mora,configuracion}.service.ts`, `jobs/vencimientos.job.ts`, `routes/index.ts`, `server.ts` y `tests/helpers/{fabricas,prisma-falso}.ts`. |
| `0f097c6` | `changes on the backend, in the module of test, and lending, all on PART 05 feature` (commit manual del usuario, 08/12/2026). Contiene los tests de la Parte 5 (`prestamos`, `devoluciones`, `mora`, `integracion/prestamos`), `PARTE_05_PRESTAMOS.md`, `CONVENCIONES.md` y el HANDOFF de la Parte 5: cubre las filas 21–24. |
| `4142db6` | `plan 5, all backend changes on all modules of the proyect` (commit manual del usuario, 09/12/2026). Contiene **todo el código y las pruebas de la Parte 6** (reportes, correo SMTP y auditoría inmutable; 56 archivos). Ver W22 sobre el formato. |
| `6f42d61` | `part 6 and 7, changes  on the main view and back-end behaivor` (commit manual). Contiene la Parte 7 completa (frontend base, `SISTEMA_DISENO.md`, informe) y el informe de la Parte 6: cubre las filas 25–30. |
| `ee58c8e` | `Part 08, creation of the catalog` (commit manual). Contiene la Parte 8 con tests e informe: cubre las filas 32–36. |
| `54ad17a` | `Parte 09, front encargado, creación del sistema de diseño y complementación de partes preexistentes` (commit manual). Contiene la Parte 9 con tests e informe (filas 37–41) y, además, el código de J10.01 (`RecursosLabPage`, `RecursoForm`, `ListaRecursosLab`, `ModalBajaRecurso`) y la capa de API y utilidades de J10.02 (`reportes.api.ts`, `utils/reportes.ts`). |
| `06689a2` | `fix: sincronizar package-lock del frontend con @types/node y correcion en el plan .md y reportes` (commit manual, 09/12/2026). Contiene el trabajo de la Parte 10: rutas, menú e inicio, las 4 pruebas nuevas, `tsconfig.node.json`, `package-lock.json`, el informe `PARTE_10_FRONTEND_REPORTES.md`, la reescritura del informe de la Parte 6 y las correcciones de los informes 7–9; cubre las filas 42–46. |
| `4bfcdb5` | `fixes on the section of filters` (commit manual). Contiene `ReportesPage`, `FiltrosReporte` y `ResultadoReporte` (J10.02). |

Ninguno de estos commits manuales sigue Conventional Commits ni un commit por tarea (CONVENCIONES §6); no se reescribe el historial.

Filas de la antigua §6 cubiertas por los commits manuales (archivadas el 09/12/2026):

| # | Parte | Unidad | Hash |
|---|---|---|---|
| 19–20 | 4 | Tests de integración del inventario e informe de la Parte 4 | `a59f60d` |
| 21–24 | 5 | Tests de préstamos, devoluciones, mora e integración; informe de la Parte 5 y HANDOFF | `0f097c6` |
| 25–30 | 7 | G7.01–G7.04, tests del frontend base, sistema de diseño e informe | `6f42d61` |
| 31 | 7 | `frontend/package-lock.json` (pendiente por `@types/node`) | `06689a2` |
| 42–46 | 10 | Rutas y menú, pruebas, `tsconfig.node.json`, `package-lock.json` e informes | `06689a2` |
| 32–36 | 8 | H8.01–H8.03, tests e informe | `ee58c8e` |
| 37–41 | 9 | I9.01–I9.03, tests e informe | `54ad17a` |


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

**Ya ejecutado (09/12/2026, en `frontend/`):** `npx tsc -b` ✔, `npx vitest run` ✔ (19 archivos, 176 pruebas) y `npm run build` ✔. Eso cubre la parte automática de las Partes 7, 8, 9 y 10. **Siguen pendientes** el **backend entero** (Partes 1–6: `npm install`, `prisma generate`, `typecheck`, `lint`, `npm test`, migraciones, integración), Docker y las pruebas manuales contra el sistema real.

```bash
# Parte 10 / J10.01–J10.02 — inventario del laboratorio y reportes (requiere Partes 4, 6 y 8; desde la raíz)
cd frontend && npx tsc -b && npm test && npm run build && cd ..   # 176 pruebas en total (61 nuevas); ya ejecutado el 09/12/2026
docker compose up -d && docker compose exec backend npm run prisma:seed
cd frontend && npm run dev                                         # http://localhost:5173
# encargado.computacion@unihelp.edu: /encargado/recursos → "Nuevo recurso" (solo ofrece Computación), baja con motivo;
#   un recurso prestado no se puede dar de baja; /reportes → inventario, préstamos y vencidos; "Descargar CSV".
# auditor@unihelp.edu: /reportes con "Todos los laboratorios"; /encargado/recursos → "No tienes acceso a esta página".
# estudiante@unihelp.edu: sin "Inventario" ni "Reportes" en el menú; /reportes → "No tienes acceso".

# Parte 9 / I9.01–I9.03 — gestión del Encargado (requiere Partes 5 y 8; desde la raíz)
cd frontend && npx tsc -b && npm test && npm run build && cd ..   # 115 tests en total (42 nuevos)
docker compose up -d && docker compose exec backend npm run prisma:seed
cd frontend && npm run dev                                         # http://localhost:5173
# Con encargado.computacion@unihelp.edu: /encargado/solicitudes → aprobar una y rechazar otra con motivo;
# /encargado/devoluciones → registrar una devolución con un recurso Dañado (con descripción).
# Con encargado.electronica@unihelp.edu: no se ven las solicitudes de Computación. Con admin@unihelp.edu: se ven ambos laboratorios.

# Parte 8 / H8.01–H8.03 — catálogo, solicitud y mis préstamos (requiere Partes 5 y 7; desde la raíz)
cd frontend && npx tsc -b && npm test && npm run build && cd ..   # 73 tests en total (52 nuevos)
docker compose up -d && docker compose exec backend npm run prisma:seed
cd frontend && npm run dev                                         # http://localhost:5173
# Probar a mano con estudiante@unihelp.edu: /catalogo → "Solicitar" en dos recursos del mismo laboratorio →
# "Revisar solicitud" → "Confirmar"; /mis-prestamos muestra la solicitud "Pendiente". Con admin@unihelp.edu: sin botón "Solicitar".

# Parte 7 / G7.01–G7.04 — frontend base (requiere la API de las Partes 1–3; desde la raíz)
cd frontend && npm install && npm run build && npm test && cd ..   # build = tsc -b + vite build; 21 tests
docker compose up -d && docker compose exec backend npm run prisma:seed
cd frontend && npm run dev                                         # http://localhost:5173
# Probar a mano: login con admin@unihelp.edu / UniHelp2026! → /admin/usuarios visible;
# con estudiante@unihelp.edu → /admin/usuarios redirige a /no-autorizado; /perfil edita nombre y teléfono.

# Parte 5 / E5.01–E5.03 — préstamos, devolución y mora (requiere Partes 1–4; desde la raíz)
cd backend && npm install && npx prisma generate && npm run typecheck && npm run lint
npx vitest run tests/prestamos.test.ts tests/devoluciones.test.ts tests/mora.test.ts  # 49 tests
npm test && cd ..                                          # regresión de todos los unitarios
docker compose up -d db && cd backend && npx prisma migrate deploy
npx vitest run --config vitest.integracion.config.ts tests/integracion/prestamos.test.ts  # 8 tests (2 de concurrencia, W21)
npm run test:integracion && cd ..                          # todas las de integración
docker compose up -d && docker compose exec backend npm run prisma:seed
# tokens de estudiante@unihelp.edu → $TOKEN_EST y encargado.computacion@unihelp.edu → $TOKEN_ENC
FECHA=$(date -u -d '+2 days' +%Y-%m-%dT%H:%M:%SZ)
curl -s -X POST http://localhost:3000/api/prestamos -H "Authorization: Bearer $TOKEN_EST" \
  -H 'Content-Type: application/json' -d "{\"recursos\":[1,2],\"fechaDevolucionEsperada\":\"$FECHA\"}"  # 201 PENDIENTE
curl -s -X PUT http://localhost:3000/api/prestamos/1/aprobar -H "Authorization: Bearer $TOKEN_ENC"    # ACTIVO; recursos PRESTADO
curl -s -X POST http://localhost:3000/api/prestamos/1/devolucion -H "Authorization: Bearer $TOKEN_ENC" \
  -H 'Content-Type: application/json' \
  -d '{"detalles":[{"recursoId":1,"condicion":"BUENO"},{"recursoId":2,"condicion":"DANADO","observaciones":"Tecla rota"}]}'  # COMPLETADO + incidencia
curl -s "http://localhost:3000/api/prestamos?propios=true" -H "Authorization: Bearer $TOKEN_EST"     # { data, meta }
docker compose logs backend | grep -i vencid               # el job arranca sin errores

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
