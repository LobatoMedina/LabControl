# Informe de Ejecución — Parte 07: Frontend base (autenticación, perfil y administración de usuarios)

**Tareas:** G7.01, G7.02, G7.03, G7.04  **Agente:** `frontend-designer` (ejecutado en la sesión principal)  **Fecha:** 09/12/2026
**Estado:** Completada con validación pendiente (frontend validado el 09/12/2026; falta la prueba contra el backend real)

> **Actualización 09/12/2026:** en la sesión de la Parte 10 sí se pudo ejecutar el frontend: `npx tsc -b` sin errores (tras corregir `tsconfig.node.json` e instalar `@types/node`, W25), `npx vitest run` con **176 pruebas pasando** (incluidas las 21 de esta parte) y `npm run build` correcto. Donde las tablas de §5 dicen "⚠️ no ejecutada", léase "✔ ejecutada con APIs simuladas". Sigue pendiente la prueba manual contra el backend (Docker).

## 1. Análisis previo

- `frontend/` solo tenía `package.json` y `package-lock.json`. No existían `src/`, `index.html` ni configuración de Vite o Tailwind.
- Dependencias ya declaradas y válidas: React 18, React Router 6, Axios, Tailwind 3, Vite 5, Vitest 3, Testing Library y jsdom. Se añadió `@types/node`, necesario para tipar `process.env` en `vite.config.ts`.
- Contratos comprobados en el backend: `POST /api/auth/login|register` → `{ data: { token, usuario } }`; `GET|PUT /api/usuarios/me`; `GET|POST /api/usuarios`; `GET|PUT /api/usuarios/:id`; `PUT /api/usuarios/:id/rol`; `PATCH /api/usuarios/:id/estado`. Los errores llegan como `{ error: { codigo, mensaje, detalles } }`, y los de validación traen `detalles: [{ campo, mensaje }]`.
- Decisión 10 del HANDOFF: el proxy de `/api` usa `process.env.VITE_PROXY_TARGET ?? 'http://localhost:3000'`.
- `PLAN_DESARROLLO.md` pide `frontend/src/pages/RegisterPage.tsx`. Se usó ese nombre para respetar el plan.

## 2. Archivos creados / modificados

| Archivo | Acción | Descripción |
|---|---|---|
| `frontend/package.json` | Modificado | Añade `@types/node`; quita la frase "La Parte 7 completa la configuración" de la descripción |
| `frontend/vite.config.ts` | Creado | Plugin React, proxy `/api`, host `0.0.0.0` (Docker), configuración de Vitest |
| `frontend/tsconfig.json`, `frontend/tsconfig.node.json` | Creados | TypeScript estricto para `src/`; configuración aparte para `vite.config.ts` (`tsc -b`) |
| `frontend/tailwind.config.js`, `frontend/postcss.config.js` | Creados | Tokens del sistema de diseño |
| `frontend/index.html` | Creado | Entrada de Vite (`lang="es"`) |
| `frontend/src/index.tsx`, `frontend/src/App.tsx` | Creados | Arranque, `BrowserRouter` y `AuthProvider` |
| `frontend/src/vite-env.d.ts` | Creado | Tipo de `VITE_API_URL` |
| `frontend/src/styles/index.css` | Creado | Capas de Tailwind y clases de botón, campo y tarjeta |
| `frontend/src/api/axios.ts` | Creado | Cliente Axios, interceptor que añade el JWT y que cierra la sesión ante un 401 |
| `frontend/src/api/auth.api.ts`, `frontend/src/api/usuarios.api.ts` | Creados | Llamadas a la API tipadas |
| `frontend/src/types/api.ts` | Creado | `PerfilUsuario`, `RolCodigo`, paginación y forma de los errores |
| `frontend/src/utils/errores.ts` | Creado | `mensajeDeError`, `codigoDeError`, `erroresDeCampo` |
| `frontend/src/utils/roles.ts` | Creado | Etiquetas en español, `tieneAlgunRol` (espejo de `checkRole`) y roles que editan el perfil |
| `frontend/src/contexts/AuthContext.tsx`, `frontend/src/hooks/useAuth.ts` | Creados | Estado global de sesión; recupera el perfil con `GET /usuarios/me` al cargar |
| `frontend/src/routes/RutaProtegida.tsx`, `frontend/src/routes/AppRoutes.tsx` | Creados | Redirección a `/login` sin sesión y a `/no-autorizado` sin rol |
| `frontend/src/components/comun/*` | Creados | `Campo`, `Boton`, `Alerta`, `Cargando`, `Modal`, `Paginacion` |
| `frontend/src/components/layout/Layout.tsx` | Creado | Cabecera, navegación según rol y salto al contenido |
| `frontend/src/components/auth/LoginForm.tsx`, `RegisterForm.tsx` | Creados | G7.02 |
| `frontend/src/components/perfil/PerfilForm.tsx` | Creado | G7.03 |
| `frontend/src/components/usuarios/UsuarioRow.tsx`, `UsuarioFormModal.tsx`, `AsignarRolModal.tsx`, `CambiarEstadoModal.tsx` | Creados | G7.04. `CambiarEstadoModal` no estaba en el plan: se añadió porque el backend exige motivo para bloquear |
| `frontend/src/pages/LoginPage.tsx`, `RegisterPage.tsx`, `InicioPage.tsx`, `PerfilPage.tsx`, `UsuariosAdminPage.tsx`, `NoAutorizadoPage.tsx` | Creados | Páginas de la parte |
| `frontend/src/tests/setup.ts`, `fabricas.tsx` | Creados | Configuración de jsdom y fábricas (perfil, error de Axios, contexto espía) |
| `frontend/src/tests/utilidades.test.ts`, `rutaProtegida.test.tsx`, `loginForm.test.tsx`, `asignarRolModal.test.tsx`, `usuariosAdminPage.test.tsx` | Creados | 21 pruebas de frontend |
| `docs/diseno/SISTEMA_DISENO.md` | Creado | Tokens, componentes y reglas de diseño (lo usan las partes 8 a 10) |
| `docs/informes/PARTE_07_FRONTEND_BASE.md` | Creado | Este informe |
| `docs/HANDOFF.md` | Modificado | Estado de la parte 7, advertencias y comandos de validación |

## 3. Implementación

**G7.01 — Proyecto y estructura.** Vite con proxy `/api`, Tailwind con tokens, Axios con interceptor de JWT y `AuthProvider` con Context API. `RutaProtegida` redirige a `/login` sin sesión. Un 401 de una petición con sesión borra el token y dispara `unihelp:sesion-caducada`, que el contexto escucha. Los 401 de `/auth/login` y `/auth/register` no cierran sesión porque son credenciales incorrectas.

**G7.02 — Login y registro.** `LoginForm` valida el formato del correo y que haya contraseña antes de llamar a la API. Guarda el token y el usuario, y navega a `/inicio`. `RegisterForm` aplica las mismas reglas que `contrasenaDto` del backend (8 a 72 caracteres, una letra y un número) y comprueba la confirmación. Un error de campo del servidor, como el correo duplicado, aparece junto al campo. El registro crea la cuenta como ESTUDIANTE y entra directamente.

**G7.03 — Perfil.** `PerfilPage` consume `GET /api/usuarios/me` al cargar. `PerfilForm` envía `PUT /api/usuarios/me` con nombre, apellido y teléfono. El cambio de contraseña es opcional y exige la actual. Correo y código institucional se muestran en solo lectura. El AUDITOR ve sus datos sin formulario, porque la matriz le da solo lectura de su perfil.

**G7.04 — Administración de usuarios (solo ADMINISTRADOR).** `UsuariosAdminPage` tiene filtros por texto, estado y rol, paginación de 10 en 10 y una tabla. Desde ella se crea o edita un usuario (`UsuarioFormModal`, con selector de roles con al menos uno), se reemplazan los roles (`AsignarRolModal`) o se cambia el estado (`CambiarEstadoModal`, con motivo obligatorio para bloquear). El administrador no puede cambiar su propio estado (botón desactivado). Un Estudiante que entra en `/admin/usuarios` acaba en `/no-autorizado`.

## 4. Decisiones y supuestos

- **Espejo de permisos, no fuente de verdad.** `tieneAlgunRol` replica `checkRole` solo para mostrar u ocultar. El backend valida cada petición, y las reglas de negocio no dependen de la UI.
- **`GET /api/usuarios/me` al arrancar.** El JWT no se decodifica en el navegador. El perfil se recupera de la API y, si el token ya no sirve, se borra.
- **Errores en español.** Se muestra el `mensaje` que devuelve la API. Solo hay texto propio para la falta de conexión y para errores inesperados.
- **Sin librería de formularios ni de estado.** Se usa estado de React, como pide CONVENCIONES §4. `@testing-library/user-event` no está instalado, así que los tests usan `fireEvent`.
- **Sin Boton/Campo de terceros.** Todo está hecho con clases de Tailwind y componentes propios, para que el sistema de diseño quede en el repositorio.
- **`Modal` cierra con Escape.** No hay trampa de foco completa: queda como mejora de accesibilidad (ver §7).

## 5. Pruebas

| Prueba del plan | Test automatizado | Resultado |
|---|---|---|
| G7.01: al entrar a una ruta protegida sin token se redirige a `/login` | `rutaProtegida.test.tsx` › "sin sesión redirige a /login" | ⚠️ no ejecutada |
| G7.01: el interceptor de Axios añade el JWT | `utilidades.test.ts` › "añade la cabecera Authorization cuando hay sesión" | ⚠️ no ejecutada |
| G7.02: login con credenciales inválidas muestra error | `loginForm.test.tsx` › "muestra el error de credenciales inválidas" | ⚠️ no ejecutada |
| G7.02: login correcto guarda la sesión | `loginForm.test.tsx` › "guarda la sesión cuando el login es correcto" | ⚠️ no ejecutada |
| G7.02: validación antes de llamar a la API | `loginForm.test.tsx` › "valida los campos antes de llamar a la API" | ⚠️ no ejecutada |
| G7.02: registro y correo duplicado | No cubierto por test automatizado | ⚠️ pendiente |
| G7.03: carga y actualización del perfil | No cubierto por test automatizado | ⚠️ pendiente |
| G7.04: un Estudiante no accede a `/admin/usuarios` | `rutaProtegida.test.tsx` › "un Estudiante no puede entrar en /admin/usuarios" | ⚠️ no ejecutada |
| G7.04: lista de usuarios con filtros | `usuariosAdminPage.test.tsx` (lista y filtro por estado) | ⚠️ no ejecutada |
| G7.04: cambio de roles del usuario | `asignarRolModal.test.tsx` (reemplazo y validación de "al menos un rol") | ⚠️ no ejecutada |
| G7.04: creación de usuario con rol válido | No cubierto por test automatizado | ⚠️ pendiente |

Comandos para ejecutarlas (desde la raíz del repo, con permisos para `npm`):

```bash
cd frontend && npm install && npm run build && npm test && cd ..
cd frontend && npm run dev                                   # abrir http://localhost:5173 y probar login, registro, perfil y /admin/usuarios
```

**Estado de validación:** en esta sesión `npm` pedía aprobación manual y no se ejecutó nada. Todo se revisó leyendo el código. Se comprobó a mano la coherencia entre los tipos de `types/api.ts`, la forma de las respuestas de la API y los imports entre archivos.

## 6. Regresión

- **Backend:** la parte 7 no cambia nada del backend. Se revisó que `GET /api/usuarios/me`, `PUT /api/usuarios/me`, las rutas de administración y los DTOs coinciden con lo que usa el frontend (§1).
- **Partes 1 a 6:** no se tocaron `backend/`, `docker/` ni `docker-compose.yml`.
- **Docker:** `docker/frontend` (si existe) debe seguir funcionando con `VITE_PROXY_TARGET`. Pendiente de validar con `docker compose up -d --build`.

## 7. Errores y advertencias

- **W24 — Sin validar.** Ni `npm install`, ni `tsc -b`, ni Vitest, ni `vite build` se han ejecutado. Pueden aparecer errores de tipos o de estilos que solo se ven al compilar.
- **W25 — Lockfile del frontend.** Se añadió `@types/node` a `devDependencies`, así que `frontend/package-lock.json` queda desactualizado hasta ejecutar `npm install`. Hay que commitear el lock actualizado.
- **W26 — Accesibilidad pendiente.** `Modal` no atrapa el foco dentro del diálogo y no devuelve el foco al botón que lo abrió. Revisar en la parte 11 (K11.02).
- **W27 — Cobertura incompleta.** Faltan tests de registro con correo duplicado, de actualización del perfil y de creación de usuario (ver §5).
- **W28 — Dependencia del backend.** `GET /api/usuarios/me` devuelve 401 si el token caducó, y el frontend trata eso como sesión caducada. Se verifica en la validación end to end.

## 8. Commits

| Hash o "pendiente" | Mensaje |
|---|---|
| `6f42d61` | `part 6 and 7, changes  on the main view and back-end behaivor` (commit manual del usuario: contiene todo el código de la Parte 7, `docs/diseno/SISTEMA_DISENO.md` y este informe; no sigue Conventional Commits, como W19 y W22). Cubre las filas 25–30 del HANDOFF §6. |
| `06689a2` | `fix: sincronizar package-lock del frontend con @types/node y correcion en el plan .md y reportes` (incluye `tsconfig.node.json` y `package-lock.json`; sustituye a la fila 31 del HANDOFF) |

## 9. Traspaso a la siguiente parte

- **Parte 8 (H8.01–H8.03, catálogo y préstamos) con `frontend-designer`.** Reutilizar `components/comun/*`, las clases `.tarjeta`/`.campo`/`.btn-*` y `Layout` (añadir enlaces en su array de navegación). El catálogo consume `/api/recursos` y `/api/categorias` (Parte 4); la solicitud, `POST /api/prestamos` (Parte 5).
- **Rol de solicitante.** Al solicitar, el cliente debe enviar `rolSolicitante` solo si el usuario tiene ESTUDIANTE y DOCENTE a la vez (decisión 35). Usar `tieneAlgunRol` para decidir si mostrar el selector.
- **Errores.** Usar `mensajeDeError` y `erroresDeCampo`. Un 403 `LABORATORIO_FUERA_DE_ALCANCE` o `ENCARGADO_NO_VIGENTE` se muestra tal cual.
- **Validación pendiente de la Parte 7** (§5) y de la Parte 6 (HANDOFF §8).
