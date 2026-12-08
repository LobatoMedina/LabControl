# Plan de Desarrollo — UniHelp

**Proyecto:** UniHelp — Sistema de Inventario y Control de Préstamos de Recursos de Laboratorios Universitarios  
**Versión:** 1.0 (Plan de Actuación — Pendiente de aprobación)  
**Estado:** Pendiente de revisión y aprobación  
**Autor:** Equipo de arquitectura y desarrollo  
**Fecha:** Diciembre 2026

---

## 1. Contexto y Estrategia de Desarrollo

Este plan detalla las fases y tareas necesarias para desarrollar UniHelp, basándose en los documentos previamente aprobados:

- `matriz_actores.md` — Actores, responsabilidades, permisos y conflictos resueltos.
- `PROPUESTA_ARQUITECTURA.MD` — Arquitectura cliente-servidor por capas con backend monolito modular.
- `PROPUESTA_STACK.MD` — Stack tecnológico aprobado (Node.js + Express + TypeScript, PostgreSQL, Prisma, React + TypeScript, JWT, Docker).

### 1.1 Stack tecnológico aprobado

| Capa | Tecnología |
|------|------------|
| Backend | Node.js + Express + TypeScript |
| Persistencia | PostgreSQL |
| ORM | Prisma |
| Frontend | React + TypeScript |
| Seguridad | JWT (JSON Web Tokens) |
| Infraestructura | Docker + Docker Compose |
| Proxy | Nginx |
| Correo | SMTP |

### 1.2 Orden de desarrollo

Conforme a lo solicitado, las actividades se organizan así:

1. **Primero:** Base de datos y backend.
2. **Después:** Frontend.
3. **Finalmente:** Integración, pruebas y despliegue.

### 1.3 Convenciones de identificadores

Cada tarea tiene un identificador con formato `TF.NN`, donde:
- `T` = letra de la fase (A, B, C, D, E, F, G, H, I, J, K).
- `F` = número de fase.
- `NN` = número correlativo dentro de la fase.

Ejemplo: `B2.01` = Fase B (Backend), tarea 01.

---

## 2. Fase A: Configuración del Entorno y Repositorio

Objetivo: Preparar la infraestructura base, control de versiones y entorno de desarrollo para todo el equipo.

### Tarea A1.01 — Inicializar repositorio y estructura base

**Identificador:** A1.01  
**Descripción:** Crear el repositorio Git, definir la estructura de carpetas del monorepo (backend, frontend, docker), añadir archivos de configuración base (.gitignore, README, archivos de entorno de ejemplo).  
**Archivos que deberán crearse o modificarse:**
- `.gitignore`
- `README.md`
- `docker-compose.yml` (versión inicial con servicios vacíos o placeholders)
- `.env.example`
- `backend/package.json`
- `frontend/package.json`  
**Dependencias:** Ninguna.  
**Resultado esperado:** Repositorio listo con estructura de carpetas y configuración base para que cualquier miembro del equipo pueda clonar y empezar a trabajar.  
**Criterios de finalización:**
- Repositorio creado y accesible para todo el equipo.
- Estructura de carpetas `backend/`, `frontend/`, `docker/` definida.
- `.env.example` documentado con las variables necesarias (DATABASE_URL, JWT_SECRET, PUERTO, etc.).  
**Pruebas:**
- Clonar el repositorio en una máquina limpia y verificar que las carpetas existen.
- Verificar que `.env.example` contiene las variables documentadas.

---

### Tarea A1.02 — Configurar Docker Compose y entornos

**Identificador:** A1.02  
**Descripción:** Configurar `docker-compose.yml` con los servicios de PostgreSQL, backend (Node.js) y frontend (React). Configurar redes, volúmenes persistentes para la base de datos y puertos expuestos.  
**Archivos que deberán crearse o modificarse:**
- `docker-compose.yml`
- `docker/Dockerfile.backend`
- `docker/Dockerfile.frontend`
- `docker/Dockerfile.db` (opcional, puede usarse imagen oficial de postgres)
- `docker/init-db/` (scripts SQL de inicialización si es necesario)  
**Dependencias:** A1.01.  
**Resultado esperado:** Entorno contenedorizado que se levante con `docker-compose up` y permita que backend y frontend se comuniquen.  
**Criterios de finalización:**
- `docker-compose up -d` levanta todos los servicios sin errores.
- El contenedor de PostgreSQL expone el puerto 5432.
- El contenedor del backend está listo para recibir código.
- El contenedor del frontend está listo para recibir código.  
**Pruebas:**
- Ejecutar `docker-compose up -d` y verificar con `docker-compose ps` que todos los contenedores están `Up`.
- Verificar que se puede acceder a PostgreSQL desde el contenedor del backend.

---

## 3. Fase B: Modelo de Datos y Base de Datos

Objetivo: Definir el esquema relacional, las migraciones y el acceso a datos con Prisma. Esta fase se realiza antes que cualquier lógica de negocio porque el backend dependerá de ella.

### Tarea B2.01 — Diseñar e implementar el esquema de base de datos (Prisma schema)

**Identificador:** B2.01  
**Descripción:** Crear el archivo `schema.prisma` con todas las entidades del modelo de dominio: usuarios, roles, laboratorios, categorías, recursos, préstamos, detalles de préstamo, bitácoras de auditoría y configuración del sistema. Definir relaciones, restricciones únicas y valores por defecto.  
**Archivos que deberán crearse o modificarse:**
- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/` (migración inicial generada)  
**Dependencias:** A1.02 (Docker con PostgreSQL disponible).  
**Resultado esperado:** Esquema de base de datos relacional que refleje el modelo de actores y reglas de negocio aprobado, listo para ser migrado a PostgreSQL.  
**Criterios de finalización:**
- Todas las entidades del modelo de dominio están representadas.
- Las relaciones entre usuarios, recursos, laboratorios y préstamos están definidas con las restricciones necesarias.
- Se generó la primera migración (`prisma migrate dev --name init`).  
**Pruebas:**
- Ejecutar `prisma migrate deploy` contra la base de datos de PostgreSQL en Docker y verificar que las tablas se crean correctamente.
- Verificar que las claves foráneas y restricciones están activas.

---

### Tarea B2.02 — Configurar Prisma Client y conexión a la base de datos

**Identificador:** B2.02  
**Descripción:** Instalar Prisma como dependencia, generar el cliente tipado (`prisma generate`) y crear el módulo de conexión singleton para ser usado por el backend.  
**Archivos que deberán crearse o modificarse:**
- `backend/prisma/prisma.ts` (cliente exportado)
- `backend/package.json` (dependencias prisma y @prisma/client)  
**Dependencias:** B2.01.  
**Resultado esperado:** Backend puede consultar y escribir en PostgreSQL mediante Prisma Client con tipado TypeScript.  
**Criterios de finalización:**
- `prisma generate` ejecuta sin errores.
- Existe un archivo de conexión reutilizable.
- Se puede realizar una consulta de prueba (`prisma.$queryRaw('SELECT 1')`) exitosamente.  
**Pruebas:**
- Prueba de conexión a la base de datos desde un script de Node.js.
- Verificar que el cliente Prisma exporta los modelos correctos.


---

## 4. Fase C: Backend — Autenticación, Usuarios y Roles

Objetivo: Implementar la capa de seguridad básica (registro, login, JWT, control de acceso por roles) y el manejo de usuarios.

### Tarea C3.01 — Implementar registro y autenticación de usuarios

**Identificador:** C3.01  
**Descripción:** Crear endpoints para registro de usuarios, inicio de sesión y generación de JWT. Incluir hash de contraseñas con bcrypt y middleware de autenticación.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/controllers/auth.controller.ts`
- `backend/src/services/auth.service.ts`
- `backend/src/routes/auth.routes.ts`
- `backend/src/middleware/auth.middleware.ts`
- `backend/src/utils/password.util.ts`  
**Dependencias:** B2.02 (Prisma conectado).  
**Resultado esperado:** Un usuario puede registrarse, iniciar sesión y recibir un JWT válido.  
**Criterios de finalización:**
- Endpoint `POST /api/auth/register` crea un usuario con contraseña hasheada.
- Endpoint `POST /api/auth/login` valida credenciales y devuelve JWT.
- Middleware protege rutas y valida el token JWT.  
**Pruebas:**
- Probar registro de usuario exitoso y fallo por correo duplicado.
- Probar login con credenciales correctas e incorrectas.
- Verificar que una ruta protegida sin token devuelve 401.

---

### Tarea C3.02 — Implementar control de acceso basado en roles (RBAC)

**Identificador:** C3.02  
**Descripción:** Crear middleware de autorización que verifique el rol del usuario (Estudiante, Docente, Encargado de Laboratorio, Administrador, Auditor, Soporte Técnico) y restrinja el acceso a endpoints según la matriz de actores aprobada.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/middleware/role.middleware.ts`
- `backend/src/constants/roles.constants.ts`  
**Dependencias:** C3.01.  
**Resultado esperado:** Los endpoints están protegidos por rol y solo los usuarios autorizados pueden acceder a ellos.  
**Criterios de finalización:**
- Middleware `checkRole` permite o deniega acceso según el rol del token.
- Se pueden definir rutas con múltiples roles permitidos (ej. solo Admin y Encargado).  
**Pruebas:**
- Probar que un Estudiante no puede acceder a una ruta de Admin (403).
- Probar que un Administrador puede acceder a rutas de cualquier rol.
- Probar que un Encargado de Laboratorio puede acceder a rutas de su laboratorio.

---

### Tarea C3.03 — Implementar gestión de usuarios (CRUD de perfiles)

**Identificador:** C3.03  
**Descripción:** Crear endpoints para consultar perfil propio, listar usuarios (solo Admin), crear/editar/desactivar usuarios (solo Admin), y asignar roles.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/controllers/user.controller.ts`
- `backend/src/services/user.service.ts`
- `backend/src/routes/user.routes.ts`  
**Dependencias:** C3.02.  
**Resultado esperado:** El Administrador del Sistema puede gestionar cuentas de usuario y roles; los usuarios pueden consultar y editar su propio perfil.  
**Criterios de finalización:**
- `GET /api/usuarios/me` devuelve el perfil del usuario autenticado.
- `GET /api/usuarios` (solo Admin) lista todos los usuarios.
- `PUT /api/usuarios/:id/rol` permite cambiar el rol de un usuario.  
**Pruebas:**
- Probar que un usuario no-Admin no puede listar usuarios (403).
- Probar creación de usuario con rol inválido (400).
- Probar actualización de perfil propio exitoso.


---

## 5. Fase D: Backend — Gestión de Recursos, Laboratorios y Categorías

Objetivo: Implementar el catálogo de inventario, laboratorios y categorías, respetando el alcance de laboratorio del Encargado.

### Tarea D4.01 — Implementar gestión de categorías y laboratorios

**Identificador:** D4.01  
**Descripción:** Crear endpoints CRUD para categorías de recursos y laboratorios. Solo Administrador puede crear/editar/eliminar; todos los roles autenticados pueden leer.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/controllers/categoria.controller.ts`
- `backend/src/controllers/laboratorio.controller.ts`
- `backend/src/services/categoria.service.ts`
- `backend/src/services/laboratorio.service.ts`
- `backend/src/routes/categoria.routes.ts`
- `backend/src/routes/laboratorio.routes.ts`  
**Dependencias:** C3.02 (RBAC).  
**Resultado esperado:** Existen categorías y laboratorios en el sistema para clasificar y asignar recursos.  
**Criterios de finalización:**
- `POST /api/categorias` y `POST /api/laboratorios` solo accesibles por Admin.
- `GET /api/categorias` y `GET /api/laboratorios` accesibles por cualquier usuario autenticado.  
**Pruebas:**
- Probar creación de categoría y laboratorio por Admin.
- Probar denegación de acceso a Estudiante para crear laboratorio (403).
- Probar listado exitoso de categorías.

---

### Tarea D4.02 — Implementar gestión de recursos (CRUD de inventario)

**Identificador:** D4.02  
**Descripción:** Crear endpoints para dar de alta, editar, consultar y dar de baja lógica recursos (laptops, proyectores, cables, herramientas, etc.). Cada recurso pertenece a un laboratorio y una categoría. El Encargado solo gestiona recursos de su laboratorio.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/controllers/recurso.controller.ts`
- `backend/src/services/recurso.service.ts`
- `backend/src/routes/recurso.routes.ts`  
**Dependencias:** D4.01, C3.02.  
**Resultado esperado:** El catálogo de recursos está disponible y los recursos están asociados a laboratorio y categoría.  
**Criterios de finalización:**
- `POST /api/recursos` crea un recurso con código interno, nombre, serial, estado, laboratorio_id, categoría_id.
- `GET /api/recursos` permite filtrar por laboratorio y categoría.
- Un Encargado no puede crear un recurso en un laboratorio que no gestiona.  
**Pruebas:**
- Probar creación de recurso exitoso.
- Probar filtro de recursos por laboratorio.
- Probar que un Encargado de Lab A no puede crear recurso en Lab B (403).
- Probar baja lógica de recurso con préstamo activo debe fallar (regla de negocio).


---

## 6. Fase E: Backend — Préstamos y Devoluciones

Objetivo: Implementar el núcleo del sistema: solicitud, aprobación, devolución, cálculo de mora y validación de disponibilidad.

### Tarea E5.01 — Implementar solicitud de préstamo

**Identificador:** E5.01  
**Descripción:** Crear endpoint para que Estudiantes y Docentes soliciten uno o varios recursos en una misma orden de préstamo, con fecha de devolución esperada. Validar disponibilidad de recursos y que el solicitante no tenga préstamos vencidos.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/controllers/prestamo.controller.ts`
- `backend/src/services/prestamo.service.ts`
- `backend/src/routes/prestamo.routes.ts`
- `backend/src/dto/prestamo.dto.ts`  
**Dependencias:** D4.02, C3.02.  
**Resultado esperado:** Un usuario autenticado puede crear una solicitud de préstamo que queda en estado "Pendiente" hasta ser aprobada.  
**Criterios de finalización:**
- `POST /api/prestamos` crea un préstamo con detalles de recursos.
- Se valida que los recursos solicitados estén disponibles.
- Se valida que el solicitante no tenga préstamos vencidos.  
**Pruebas:**
- Probar creación de préstamo con múltiples recursos.
- Probar rechazo si un recurso ya está prestado (400).
- Probar rechazo si el usuario tiene mora activa (400).

---

### Tarea E5.02 — Implementar aprobación y rechazo de préstamos

**Identificador:** E5.02  
**Descripción:** Crear endpoints para que el Encargado de Laboratorio apruebe o rechace solicitudes pendientes de recursos de su laboratorio. Un Encargado no puede aprobar su propio préstamo (regla de segregación de funciones).  
**Archivos que deberán crearse o modificarse:**
- `backend/src/controllers/prestamo.controller.ts` (métodos aprobar/rechazar)
- `backend/src/services/prestamo.service.ts`  
**Dependencias:** E5.01, C3.02.  
**Resultado esperado:** Las solicitudes de préstamo pasan a estado "Activo" (aprobado) o "Rechazado", y los recursos pasan a estado "Prestado".  
**Criterios de finalización:**
- `PUT /api/prestamos/:id/aprobar` cambia estado a Activo y marca recursos como prestados.
- `PUT /api/prestamos/:id/rechazar` cambia estado a Rechazado con motivo.
- Validación de que el aprobador no sea el solicitante.  
**Pruebas:**
- Probar aprobación exitosa por Encargado del laboratorio correcto.
- Probar rechazo con motivo.
- Probar que un Estudiante no puede aprobar (403).
- Probar que un Encargado no aprueba su propio préstamo (400/403).

---

### Tarea E5.03 — Implementar devolución de recursos y cálculo de mora

**Identificador:** E5.03  
**Descripción:** Crear endpoint para que el Encargado registre la devolución física de recursos, verifique su estado (bueno, dañado, perdido), calcule mora automática por retraso y actualice el estado del recurso.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/controllers/devolucion.controller.ts`
- `backend/src/services/devolucion.service.ts`
- `backend/src/services/mora.service.ts`
- `backend/src/routes/devolucion.routes.ts`  
**Dependencias:** E5.02.  
**Resultado esperado:** Un préstamo activo puede ser devuelto, los recursos vuelven a estado "Disponible" (o "En reparación" si hay daño), y se calcula la mora si aplica.  
**Criterios de finalización:**
- `POST /api/prestamos/:id/devolucion` registra la devolución con fecha real y estado de cada recurso.
- Cálculo automático de días de retraso y monto de mora.
- Recurso dañado pasa a estado "En reparación" y se crea incidencia.  
**Pruebas:**
- Probar devolución a tiempo (sin mora).
- Probar devolución tardía (con mora calculada).
- Probar devolución con daño (recurso pasa a "En reparación").
- Probar que no se puede devolver un préstamo ya completado.


---

## 7. Fase F: Backend — Reportes, Notificaciones y Auditoría

Objetivo: Implementar generación de reportes, envío de notificaciones por correo y bitácoras de auditoría.

### Tarea F6.01 — Implementar reportes de inventario y préstamos

**Identificador:** F6.01  
**Descripción:** Crear endpoints para generar reportes de inventario por laboratorio, préstamos activos, vencidos e historial. Exportación a CSV o PDF.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/controllers/reporte.controller.ts`
- `backend/src/services/reporte.service.ts`
- `backend/src/routes/reporte.routes.ts`  
**Dependencias:** D4.02, E5.03.  
**Resultado esperado:** Administradores y Encargados pueden obtener reportes filtrados por laboratorio, fecha y estado.  
**Criterios de finalización:**
- `GET /api/reportes/inventario` devuelve lista de recursos con estado.
- `GET /api/reportes/vencidos` devuelve préstamos vencidos.
- Exportación a CSV funciona.  
**Pruebas:**
- Probar reporte de inventario filtrado por laboratorio.
- Probar reporte de vencidos.
- Verificar que el archivo CSV generado es válido.

---

### Tarea F6.02 — Implementar notificaciones por correo (SMTP)

**Identificador:** F6.02  
**Descripción:** Integrar un servicio de correo (Nodemailer o similar) para enviar recordatorios de devolución próxima (24-48h antes) y alertas de préstamo vencido al usuario y al Encargado.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/services/notificacion.service.ts`
- `backend/src/templates/correo/` (plantillas de correo)  
**Dependencias:** E5.01, E5.03.  
**Resultado esperado:** El sistema envía correos automáticos para recordar devoluciones y notificar vencimientos.  
**Criterios de finalización:**
- Existe función `enviarRecordatorioDevolucion(email, prestamo)`.
- Existe función `enviarAlertaVencimiento(email, prestamo)`.
- Las plantillas de correo están definidas.  
**Pruebas:**
- Probar envío de correo en entorno de desarrollo (Mailtrap o similar).
- Verificar que el contenido del correo incluye datos del préstamo y fecha de devolución.

---

### Tarea F6.03 — Implementar bitácoras de auditoría inmutables

**Identificador:** F6.03  
**Descripción:** Crear una tabla de bitácoras de auditoría que registre acciones críticas (login, creación de préstamos, aprobaciones, devoluciones, cambios de estado de recursos) con usuario, acción, fecha y detalles. La tabla debe ser solo de inserción.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/entities/auditoria.entity.ts` (en schema.prisma)
- `backend/src/services/auditoria.service.ts`
- `backend/src/middleware/auditoria.middleware.ts`  
**Dependencias:** B2.01 (schema.prisma), C3.01.  
**Resultado esperado:** Todas las acciones relevantes quedan registradas para revisión del Auditor.  
**Criterios de finalización:**
- Tabla `Auditoria` creada en la base de datos.
- Middleware registra automáticamente acciones en endpoints críticos.  
**Pruebas:**
- Verificar que al crear un préstamo se genera una entrada en la bitácora.
- Probar que un Administrador no puede eliminar registros de la bitácora.


---

## 8. Fase G: Frontend — Autenticación, Perfil y Gestión de Usuarios

Objetivo: Construir la interfaz de usuario para login, registro, perfil y administración de usuarios (solo Admin).

### Tarea G7.01 — Configurar proyecto React y estructura de componentes

**Identificador:** G7.01  
**Descripción:** Inicializar el proyecto React con TypeScript, configurar enrutamiento (React Router), manejo de estado global (Context API o Zustand), cliente HTTP (Axios) con interceptor de JWT, y estilos (Tailwind CSS o similar).  
**Archivos que deberán crearse o modificarse:**
- `frontend/package.json`
- `frontend/tailwind.config.js`
- `frontend/src/index.tsx`
- `frontend/src/App.tsx`
- `frontend/src/routes/` (configuración de rutas)
- `frontend/src/contexts/AuthContext.tsx`
- `frontend/src/api/axios.ts`  
**Dependencias:** A1.01, C3.01 (endpoints de auth listos).  
**Resultado esperado:** Aplicación React lista con enrutamiento, autenticación global y cliente HTTP configurado para consumir la API del backend.  
**Criterios de finalización:**
- `npm install` y `npm run dev` ejecutan el frontend sin errores.
- El interceptor de Axios añade el token JWT a las peticiones.
- Existen rutas protegidas que redirigen al login si no hay sesión.  
**Pruebas:**
- Verificar que la aplicación carga en el navegador.
- Verificar que al intentar acceder a una ruta protegida sin token se redirige a `/login`.

---

### Tarea G7.02 — Implementar pantallas de login y registro

**Identificador:** G7.02  
**Descripción:** Crear vistas de inicio de sesión y registro de usuarios. Incluir validaciones de formulario y manejo de errores de la API.  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/pages/LoginPage.tsx`
- `frontend/src/pages/RegisterPage.tsx`
- `frontend/src/components/auth/LoginForm.tsx`
- `frontend/src/components/auth/RegisterForm.tsx`  
**Dependencias:** G7.01, C3.01.  
**Resultado esperado:** Un visitante puede registrarse y autenticarse en la aplicación.  
**Criterios de finalización:**
- Formulario de login envía credenciales y guarda el JWT.
- Formulario de registro crea una cuenta nueva.
- Mensajes de error claros para credenciales inválidas o correo duplicado.  
**Pruebas:**
- Probar login exitoso y fallido.
- Probar registro exitoso y fallo por correo duplicado.
- Verificar redirección al dashboard tras login.

---

### Tarea G7.03 — Implementar perfil de usuario y edición de datos

**Identificador:** G7.03  
**Descripción:** Crear pantalla de perfil donde el usuario autenticado puede ver y editar sus datos personales (nombre, correo, teléfono, etc.).  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/pages/PerfilPage.tsx`
- `frontend/src/components/perfil/PerfilForm.tsx`  
**Dependencias:** G7.02, C3.03.  
**Resultado esperado:** El usuario autenticado puede consultar y actualizar su propio perfil.  
**Criterios de finalización:**
- `GET /api/usuarios/me` se consume al cargar la página.
- `PUT /api/usuarios/me` actualiza los datos del perfil.  
**Pruebas:**
- Probar carga de perfil con datos del usuario logueado.
- Probar actualización de perfil exitoso.

---

### Tarea G7.04 — Implementar administración de usuarios y roles (solo Admin)

**Identificador:** G7.04  
**Descripción:** Crear pantallas para que el Administrador del Sistema liste usuarios, cree cuentas, edite roles y desactive/active usuarios.  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/pages/UsuariosAdminPage.tsx`
- `frontend/src/components/usuarios/UsuarioRow.tsx`
- `frontend/src/components/usuarios/AsignarRolModal.tsx`  
**Dependencias:** G7.01, C3.03.  
**Resultado esperado:** El Administrador puede gestionar usuarios y roles; otros roles no ven estas opciones.  
**Criterios de finalización:**
- Lista de usuarios con filtros y paginación.
- Formulario para crear/editar usuario.
- Selector de roles con validación.  
**Pruebas:**
- Probar que un Estudiante no puede acceder a `/admin/usuarios` (redirección o 403).
- Probar creación de usuario con rol válido.
- Probar cambio de rol de un usuario existente.


---

## 9. Fase H: Frontend — Catálogo de Recursos y Solicitud de Préstamos

Objetivo: Construir la interfaz para consultar disponibilidad de recursos y solicitar préstamos (Estudiante y Docente).

### Tarea H8.01 — Implementar catálogo de recursos con filtros

**Identificador:** H8.01  
**Descripción:** Crear pantalla principal que liste todos los recursos disponibles con filtros por laboratorio, categoría y estado. Incluir tarjetas de recurso con información básica y botón de solicitar.  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/pages/CatalogoPage.tsx`
- `frontend/src/components/recurso/RecursoCard.tsx`
- `frontend/src/components/recurso/FiltrosRecurso.tsx`  
**Dependencias:** G7.01, D4.02.  
**Resultado esperado:** Cualquier usuario autenticado puede navegar el catálogo y filtrar recursos.  
**Criterios de finalización:**
- Listado de recursos con imagen, nombre, categoría, laboratorio y estado.
- Filtros funcionales (laboratorio, categoría, disponibilidad).  
**Pruebas:**
- Probar carga del catálogo con datos de prueba.
- Probar filtro por laboratorio.
- Probar filtro por "solo disponibles".

---

### Tarea H8.02 — Implementar solicitud de préstamo

**Identificador:** H8.02  
**Descripción:** Crear formulario para seleccionar uno o varios recursos del catálogo, elegir fecha de devolución esperada y enviar la solicitud al backend. Mostrar resumen de la solicitud antes de confirmar.  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/pages/SolicitarPrestamoPage.tsx`
- `frontend/src/components/prestamo/SeleccionRecursos.tsx`
- `frontend/src/components/prestamo/FormularioPrestamo.tsx`  
**Dependencias:** H8.01, E5.01.  
**Resultado esperado:** Un Estudiante o Docente puede crear una solicitud de préstamo que quede pendiente de aprobación.  
**Criterios de finalización:**
- Selección de múltiples recursos con validación de disponibilidad.
- Selector de fecha de devolución esperada.
- Envío de solicitud y mensaje de confirmación.  
**Pruebas:**
- Probar selección de 1 y varios recursos.
- Probar validación de fecha de devolución.
- Probar envío exitoso y manejo de error si un recurso ya no está disponible.

---

### Tarea H8.03 — Implementar mis préstamos (historial del usuario)

**Identificador:** H8.03  
**Descripción:** Crear pantalla donde el usuario autenticado ve sus préstamos activos, completados y vencidos, con opciones de ver detalles y estado.  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/pages/MisPrestamosPage.tsx`
- `frontend/src/components/prestamo/PrestamoCard.tsx`  
**Dependencias:** H8.02, E5.01.  
**Resultado esperado:** El usuario puede hacer seguimiento de sus préstamos propios.  
**Criterios de finalización:**
- Lista de préstamos filtrada por el usuario autenticado.
- Estados visuales (Pendiente, Activo, Completado, Vencido).  
**Pruebas:**
- Probar que solo se muestran los préstamos del usuario logueado.
- Probar visualización de préstamo vencido con indicador visual.


---

## 10. Fase I: Frontend — Gestión de Préstamos y Devoluciones (Encargado)

Objetivo: Construir la interfaz para que el Encargado de Laboratorio gestione solicitudes pendientes, apruebe/rechace, registre devoluciones y maneje incidencias.

### Tarea I9.01 — Implementar bandeja de solicitudes pendientes

**Identificador:** I9.01  
**Descripción:** Crear pantalla para el Encargado de Laboratorio donde liste las solicitudes de préstamo pendientes de los recursos de su laboratorio, con opción de ver detalles de cada solicitud.  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/pages/SolicitudesPendientesPage.tsx`
- `frontend/src/components/prestamo/SolicitudRow.tsx`  
**Dependencias:** G7.01, E5.01.  
**Resultado esperado:** El Encargado ve solo las solicitudes de su laboratorio y puede revisarlas antes de decidir.  
**Criterios de finalización:**
- Listado filtrado por laboratorio del Encargado.
- Cada fila muestra usuario, recursos, fecha solicitada y botones de acción.  
**Pruebas:**
- Probar que un Encargado de Lab A no ve solicitudes de Lab B.
- Probar visualización de detalles de una solicitud.

---

### Tarea I9.02 — Implementar aprobación y rechazo de préstamos

**Identificador:** I9.02  
**Descripción:** Agregar acciones de aprobar y rechazar en la bandeja de solicitudes, con campo obligatorio de motivo para el rechazo.  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/components/prestamo/AccionesPrestamo.tsx`
- `frontend/src/components/prestamo/ModalRechazo.tsx`  
**Dependencias:** I9.01, E5.02.  
**Resultado esperado:** El Encargado puede aprobar o rechazar solicitudes, actualizando el estado en tiempo real.  
**Criterios de finalización:**
- Botón "Aprobar" cambia el estado a Activo y marca recursos como prestados.
- Botón "Rechazar" abre modal con campo de motivo obligatorio.  
**Pruebas:**
- Probar aprobación exitosa y ver cambio de estado.
- Probar rechazo sin mensaje (debe bloquear envío).
- Probar que no se puede aprobar un préstamo propio (si aplica en UI).

---

### Tarea I9.03 — Implementar registro de devoluciones

**Identificador:** I9.03  
**Descripción:** Crear pantalla para registrar devoluciones de préstamos activos, verificar estado físico del recurso (bueno, dañado, perdido), calcular mora automáticamente y cerrar el préstamo.  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/pages/DevolucionesPage.tsx`
- `frontend/src/components/devolucion/FormularioDevolucion.tsx`
- `frontend/src/components/devolucion/EstadoRecursoSelector.tsx`  
**Dependencias:** I9.01, E5.03.  
**Resultado esperado:** El Encargado puede cerrar préstamos, registrar el estado de los recursos al devolverlos y generar mora si hay retraso.  
**Criterios de finalización:**
- Formulario muestra los recursos del préstamo activo.
- Selector de estado por recurso (bueno, dañado, perdido).
- Visualización automática de días de retraso y monto de mora.  
**Pruebas:**
- Probar devolución a tiempo (mora = 0).
- Probar devolución tardía (mora calculada).
- Probar devolución con daño (recurso marcado para reparación).


---

## 11. Fase J: Frontend — Reportes, Notificaciones y Administración de Inventario

Objetivo: Construir interfaces para reportes, gestión de recursos por parte del Encargado y administración global (Admin).

### Tarea J10.01 — Implementar gestión de recursos para Encargado de Laboratorio

**Identificador:** J10.01  
**Descripción:** Crear pantallas para que el Encargado de Laboratorio dé de alta, edite y dé de baja recursos de su propio laboratorio, y asigne categorías.  
**Archivos que deberán crearse o modificarse:**
- `frontend/src/pages/RecursosLabPage.tsx`
- `frontend/src/components/recurso/RecursoForm.tsx`
- `frontend/src/components/recurso/ListaRecursosLab.tsx`  
**Dependencias:** H8.01, D4.02.  
**Resultado esperado:** El Encargado gestiona el inventario de su laboratorio.  
**Criterios de finalización:**
- Formulario de alta de recurso con campos obligatorios.
- Edición y baja lógica de recurso.
- Validación de que el recurso pertenece al laboratorio del Encargado.  
**Pruebas:**
- Probar creación de recurso por Encargado de su laboratorio.
- Probar que un Encargado no puede crear recurso de otro laboratorio.
- Probar baja lógica de recurso con préstamo activo (bloqueo).

---

### Tarea J10.02 — Implementar reportes de inventario y vencidos

**Identificador:** J10.02  
**Descripción:** Crear pantallas de reportes con filtros por laboratorio, fecha y estado, y botón de exportación a CSV/PDF. Incluir reporte de préstamos vencidos y morosos.  
**Archivos que deberán crearse o modificarse:**

---

## 12. Fase K: Integración, Pruebas y Despliegue

Objetivo: Conectar frontend y backend, realizar pruebas end-to-end, ajustar rendimiento y preparar el despliegue en entorno de prueba.

### Tarea K11.01 — Conectar frontend con backend y configurar CORS

**Identificador:** K11.01  
**Descripción:** Configurar CORS en el backend para permitir peticiones del frontend, definir la URL base de la API en el frontend (variable de entorno), y verificar que todas las peticiones fluyan correctamente entre contenedores.  
**Archivos que deberán crearse o modificarse:**
- `backend/src/app.ts` (configuración CORS)
- `frontend/src/api/config.ts` (URL base)
- `docker-compose.yml` (redes y variables de entorno)  
**Dependencias:** Todas las tareas anteriores (A a J).  
**Resultado esperado:** Frontend y backend se comunican correctamente a través de HTTP/REST con autenticación JWT.  
**Criterios de finalización:**
- Desde el navegador, se puede iniciar sesión y ver datos del backend.
- No hay errores de CORS en la consola del navegador.  
**Pruebas:**
- Prueba de flujo completo: login → ver catálogo → solicitar préstamo.
- Verificación de headers CORS en respuestas del backend.

---

### Tarea K11.02 — Pruebas funcionales end-to-end (E2E)

**Identificador:** K11.02  
**Descripción:** Ejecutar escenarios completos de uso: registro de usuario, solicitud de préstamo, aprobación por Encargado, devolución con mora, generación de reporte. Documentar resultados y defectos.  
**Archivos que deberán crearse o modificarse:**
- `docs/pruebas/escenarios-e2e.md`
- `docs/pruebas/resultados-e2e.md`  
**Dependencias:** K11.01.  
**Resultado esperado:** Se valida que todo el flujo de negocio funciona según los requisitos funcionales aprobados.  
**Criterios de finalización:**
- Al menos 5 escenarios críticos ejecutados exitosamente.
- Defectos críticos resueltos o documentados como pendientes.  
**Pruebas:**
- Escenario 1: Estudiante solicita laptop, Encargado aprueba, Estudiante devuelve a tiempo.
- Escenario 2: Estudiante solicita proyector, devuelve tarde, se genera mora.
- Escenario 3: Admin crea usuario, asigna rol, usuario accede con ese rol.
- Escenario 4: Encargado da de baja recurso con préstamo activo (debe bloquearse).
- Escenario 5: Generación de reporte de vencidos y exportación CSV.

---

### Tarea K11.03 — Despliegue en entorno de prueba y documentación de usuario

**Identificador:** K11.03  
**Descripción:** Desplegar la aplicación completa (backend, frontend, PostgreSQL) en un servidor de prueba usando Docker Compose. Crear manual de usuario básico para Estudiantes, Docentes, Encargados y Administradores.  
**Archivos que deberán crearse o modificarse:**
- `docker-compose.prod.yml` (o variables de entorno de producción)
- `docs/manual-usuario.md`
- `README.md` (instrucciones de despliegue)  
**Dependencias:** K11.02.  
**Resultado esperado:** UniHelp está disponible en un entorno de prueba accesible por los stakeholders para revisión y retroalimentación.  
**Criterios de finalización:**
- Aplicación accesible vía URL en entorno de prueba.
- Manual de usuario entregado con capturas de pantallas principales.
- Backup de base de datos configurado.  
**Pruebas:**
- Acceso de un usuario externo (no desarrollador) a la aplicación.
- Verificación de que los correos de notificación llegan en entorno de prueba.

---

## 13. Resumen de Dependencias entre Fases

```
Fase A (Entorno)
    ↓
Fase B (Base de Datos)
    ↓
Fase C (Auth/Usuarios) ← Fase B
    ↓
Fase D (Recursos/Lab) ← Fase C
    ↓
Fase E (Préstamos) ← Fase D, Fase C
    ↓
Fase F (Reportes/Notif/Auditoría) ← Fase E, Fase D
    ↓
Fase G (Frontend Auth/Perfil) ← Fase C, Fase A
    ↓
Fase H (Frontend Catálogo/Préstamos) ← Fase G, Fase D, Fase E
    ↓
Fase I (Frontend Encargado) ← Fase H, Fase E
    ↓
Fase J (Frontend Reportes/Admin) ← Fase I, Fase F
    ↓
Fase K (Integración/Despliegue) ← Todas las fases anteriores
```

---

## 14. Criterios Generales de Calidad

Antes de considerar una tarea como terminada, se debe verificar:

1. **Código revisado:** Al menos un compañero ha revisado los cambios (pull request).
2. **Pruebas unitarias:** Las funciones críticas (cálculo de mora, validación de disponibilidad, generación de JWT) tienen pruebas unitarias.
3. **Documentación:** Los nuevos endpoints están documentados en el README o en una colección de Postman/Insomnia.
4. **Tipado:** No hay errores de TypeScript (`tsc --noEmit` pasa limpio).
5. **Linter:** ESLint y Prettier pasan sin errores.

---

## 15. Siguiente Paso Inmediato

Una vez aprobado este plan, se procederá a ejecutar la **Tarea A1.01** (inicializar repositorio y estructura base) y continuar secuencialmente según las fases definidas.

---

**Estado del documento:** Pendiente de revisión y aprobación por parte del cliente/docente.



