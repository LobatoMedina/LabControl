# Propuesta de Stack Tecnológico — UniHelp

**Proyecto:** UniHelp — Sistema de Inventario y Control de Préstamos de Recursos de Laboratorios Universitarios  
**Versión:** 1.0 (Propuesta de Stack Tecnológico)  
**Estado:** Pendiente de revisión y aprobación  
**Autor:** Equipo de arquitectura (estudiantes)  
**Fecha:** Diciembre 2026

---

## 1. Contexto y Criterios de Selección

UniHelp es una aplicación web para administrar el inventario y controlar el préstamo de laptops, proyectores, cables, herramientas y otros recursos de los laboratorios universitarios.

**Criterios de evaluación:**
1. **Tiempo de desarrollo limitado:** El equipo es de estudiantes con poco tiempo para entregar el MVP.
2. **Curva de aprendizaje manejable:** Tecnologías con buena documentación, comunidad activa y fácil incorporación.
3. **Consistencia de datos:** Crítico para el dominio de préstamos (no se puede prestar el mismo recurso a dos personas simultáneamente).
4. **Escalabilidad moderada:** Debe soportar una universidad mediana (miles de usuarios, cientos de recursos) sin complejidad excesiva.
5. **Costo de infraestructura bajo:** Despliegue sencillo, preferiblemente en un solo servidor o contenedor.
6. **Evolutividad:** Posibilidad de migrar a microservicios o app móvil en el futuro sin reescribir todo.

---

## 2. Evaluación de Tecnologías

### 2.1 Backend

#### Opción A: Node.js con Express

**Función:** Servidor de aplicación que expone la API REST, gestiona la autenticación (JWT), valida reglas de negocio y se comunica con la base de datos.

**Ventajas:**
- Lenguaje único (JavaScript/TypeScript) en todo el stack (frontend y backend), lo que reduce la curva de aprendizaje para estudiantes.
- Gran ecosistema de paquetes (npm) y middlewareListo para usar.
- Desarrollo rápido y flexible, ideal para prototipos y MVP.
- Comunidad masiva y abundantes tutoriales.
- Bajo consumo de recursos para aplicaciones de tamaño mediano.

**Desventajas:**
- No impone una estructura de carpetas ni arquitectura rígida (Express es minimalista), lo que puede llevar a código desorganizado si no hay disciplina.
- Rendimiento inferior a Spring Boot en cargas pesadas de cómputo CPU-intensivo (no es el caso de UniHelp).
- Tipado dinámico (JavaScript) a menos que se use TypeScript.

**Justificación de uso:** Muy adecuado para un equipo estudiantil que ya conoce JavaScript del frontend, permitiendo compartir conocimientos y acelerar el desarrollo.

#### Opción B: NestJS

**Función:** Framework de backend construido sobre Node.js que impone una arquitectura modular basada en controladores, servicios y módulos, similar a Angular.

**Ventajas:**
- Estructura opinionada y organizada que obliga a separar responsabilidades (bueno para mantener límites modulares).
- Soporte nativo de TypeScript, lo que mejora la detección de errores y el mantenimiento.
- Integración sencilla con TypeORM, Prisma, Passport (JWT), Swagger, etc.
- Escalable y mantenible a mediano plazo.

**Desventajas:**
- Curva de aprendizaje más alta que Express puro (decoradores, inyección de dependencias, módulos).
- Más código boilerplate inicial.
- Menor flexibilidad para estudiantes que no conozcan TypeScript o patrones de inyección de dependencias.

**Justificación de uso:** Excelente si el equipo quiere empezar con buena estructura, pero puede sobrecargar el tiempo inicial de aprendizaje.

#### Opción C: Spring Boot (Java)

**Función:** Framework robusto para construir aplicaciones backend empresariales en Java, con auto-configuración y amplio ecosistema.

**Ventajas:**
- Muy maduro, estable y ampliamente usado en entornos empresariales.
- Excelente soporte para transacciones ACID, seguridad (Spring Security) y acceso a datos (Spring Data JPA).
- Fuerte tipado y herramientas de depuración avanzadas.
- Gran cantidad de librerías y starter para casi cualquier necesidad.

**Desventajas:**
- Curva de aprendizaje alta para estudiantes que no dominen Java.
- Mayor consumo de memoria (JVM) que Node.js.
- Tiempo de desarrollo inicial más lento debido a la verbosidad del lenguaje y configuración.
- Overkill para un MVP universitario de tamaño mediano.

**Justificación de uso:** Solo se justifica si la universidad ya tiene infraestructura Java o si el equipo tiene experiencia previa en Spring. No es la opción más ágil para este proyecto.


### 2.2 Persistencia (Base de Datos)

#### Opción A: MySQL

**Función:** Sistema de gestión de base de datos relacional para almacenar usuarios, recursos, préstamos, reportes y bitácoras.

**Ventajas:**
- Muy popular, fácil de instalar y configurar.
- Buen rendimiento para lecturas intensivas.
- Amplia documentación y soporte comunitario.
- Compatible con casi todos los ORM y frameworks.

**Desventajas:**
- Algunas características avanzadas (JSON, tipos de datos complejos) están más limitadas que en PostgreSQL.
- Gestión de concurrencia en escrituras masivas puede requerir ajustes.
- Histórico de cambios de licencia (Oracle) que genera incertidumbre en algunos entornos.

**Justificación de uso:** Opción válida y sencilla, pero ligeramente menos potente que PostgreSQL para consultas analíticas y reportes.

#### Opción B: PostgreSQL

**Función:** Sistema de gestión de base de datos relacional avanzado, orientado a objetos y extensible.

**Ventajas:**
- Cumple estrictamente con ACID y soporta transacciones complejas (crítico para préstamos).
- Soporte avanzado para tipos de datos JSON, arrays, rangos y full-text search.
- Excelente manejo de concurrencia (MVCC).
- Comunidad muy activa y excelente documentación.
- Gratuito y de código abierto (licencia permisiva).

**Desventajas:**
- Configuración inicial ligeramente más compleja que MySQL en entornos muy básicos.
- Consume algo más de memoria en instancias pequeñas.

**Justificación de uso:** Recomendada para UniHelp por la integridad transaccional de los préstamos, la posibilidad de reportes complejos y el crecimiento futuro sin cambiar de motor.


### 2.3 ORM (Mapeo Objeto-Relacional)

#### Opción A: Prisma

**Función:** ORM moderno para Node.js y TypeScript que genera un cliente tipado desde el esquema de base de datos y facilita consultas y migraciones.

**Ventajas:**
- Esquema declarativo y fácil de entender (archivo `schema.prisma`).
- Genera cliente TypeScript con autocompletado y tipos estrictos.
- Migraciones declarativas (`prisma migrate`) que versionan el esquema de BD.
- Excelente experiencia de desarrollador (DX) y documentación clara.
- Funciona muy bien con PostgreSQL y MySQL.

**Desventajas:**
- Menos flexible para consultas SQL muy complejas o nativas en comparación con raw SQL o knex.
- Dependencia de la CLI de Prisma para migraciones.
- Comunidad más pequeña que Sequelize o TypeORM, aunque en rápido crecimiento.

**Justificación de uso:** Muy adecuado para un equipo estudiantil que use Node.js/TypeScript, porque acelera el desarrollo, reduce errores de tipado y facilita la evolución del esquema.

#### Opción B: Spring Data JPA

**Función:** Parte del ecosistema Spring que permite acceder a datos relacionales usando JPA (Java Persistence API) con repositorios automáticos.

**Ventajas:**
- Repositorios generados automáticamente (CRUD sin escribir consultas).
- Soporte nativo para transacciones y bloqueos optimistas/pesimistas.
- Integración total con Spring Boot y Spring Security.
- Muy maduro y usado en producción empresarial.

**Desventajas:**
- Solo usable si el backend es Java/Spring Boot.
- Configuración más verbosa y curva de aprendizaje alta.
- Difícil de depurar cuando las consultas generadas por JPA no son eficientes.

**Justificación de uso:** Solo se justifica si se elige Spring Boot como backend. No aplica si se selecciona Node.js.


### 2.4 Frontend

#### Opción A: React

**Función:** Biblioteca de JavaScript para construir interfaces de usuario basadas en componentes.

**Ventajas:**
- Ecosistema enorme (React Router, Axios, Formik, Material UI, Tailwind, etc.).
- Comunidad masiva y abundantes tutoriales para estudiantes.
- Reutilización de componentes y fácil mantenimiento.
- Compatible con TypeScript.
- Gran cantidad de componentes UI listos para usar (MUI, Ant Design, etc.).

**Desventajas:**
- Solo maneja la vista; requiere librerías adicionales para enrutamiento, estado global y formularios.
- Curva de aprendizaje para conceptos como hooks, useEffect y ciclo de vida.

**Justificación de uso:** Recomendada por su popularidad, facilidad de contratación de talento futuro y abundancia de recursos de aprendizaje.

#### Opción B: Vue

**Función:** Framework progresivo de JavaScript para interfaces de usuario.

**Ventajas:**
- Curva de aprendizaje más suave que React.
- Documentación excelente y en español.
- Solución más "todo en uno" (enrutador y gestión de estado oficiales).
- Buen rendimiento y tamaño reducido.

**Desventajas:**
- Comunidad más pequeña que React (menos componentes UI de terceros y menos tutoriales específicos).
- Menos adopción en el mercado laboral comparado con React.

**Justificación de uso:** Buena opción si el equipo prioriza rapidez de aprendizaje sobre ecosistema, pero React tiene más soporte a largo plazo.

#### Opción C: JavaScript (vanilla / sin framework)

**Función:** Desarrollo del frontend usando solo JavaScript, HTML y CSS nativos.

**Ventajas:**
- No hay dependencias de frameworks ni curva de aprendizaje de librerías.
- Control total sobre el código y tamaño de bundle mínimo.

**Desventajas:**
- Desarrollo mucho más lento (hay que construir todo desde cero: enrutamiento, manejo de estado, componentes reutilizables).
- Difícil de mantener y escalar a medida que crece la aplicación.
- No se recomienda para un proyecto con interfaz moderadamente compleja como UniHelp.

**Justificación de uso:** No recomendada para este proyecto; solo sería válida para una página estática muy simple.


### 2.5 Seguridad (Autenticación y Autorización)

#### Opción: JWT (JSON Web Tokens)

**Función:** Mecanismo stateless para autenticar usuarios y autorizar acceso a endpoints basado en roles (RBAC).

**Ventajas:**
- Stateless: el servidor no necesita guardar sesiones, lo que facilita escalar.
- Estándar de industria ampliamente soportado.
- Funciona bien en arquitecturas cliente-servidor y APIs REST.
- Puede incluir claims (roles, ID de laboratorio) dentro del token.

**Desventajas:**
- No se puede revocar un token fácilmente antes de que expire (a menos que se implemente una blacklist).
- Si se roba el token, el atacante tiene acceso hasta que expire.
- Requiere manejo cuidadoso de almacenamiento (httpOnly cookies o localStorage con precauciones).

**Justificación de uso:** Es la opción estándar y más sencilla para una API REST separada del frontend. Se usará con tiempo de expiración corto y refresh tokens opcionales si es necesario.

### 2.6 Infraestructura

#### Opción A: Docker

**Función:** Plataforma de contenedores para empaquetar la aplicación, backend, frontend y base de datos en imágenes aisladas y reproducibles.

**Ventajas:**
- Despliegue consistente en desarrollo, pruebas y producción.
- Aislamiento de dependencias (no hay conflictos de versiones en la máquina del estudiante).
- Fácil de compartir entre miembros del equipo (`docker-compose up`).
- Bajo consumo de recursos comparado con máquinas virtuales.
- Soportado por casi todas las plataformas en la nube.

**Desventajas:**
- Requiere aprender conceptos básicos de contenedores (imágenes, contenedores, redes, volúmenes).
- Curva inicial pequeña pero necesaria.

**Justificación de uso:** Esencial para este proyecto. Permite que todo el equipo trabaje en el mismo entorno y simplifica el despliegue en un servidor universitario.

#### Opción B: Kubernetes (K8s)

**Función:** Orquestador de contenedores para desplegar, escalar y gestionar aplicaciones contenedorizadas en clústeres.

**Ventajas:**
- Escalado automático de servicios.
- Auto-curación (reinicia contenedores fallidos).
- Gestión declarativa de despliegues.

**Desventajas:**
- Complejidad operativa muy alta (curva de aprendizaje pronunciada).
- Overkill para una aplicación universitaria de tamaño mediano.
- Requiere infraestructura de clúster y conocimientos de DevOps avanzados.
- Costo y tiempo de configuración no justificados para un MVP estudiantil.

**Justificación de uso:** No se recomienda para esta fase. Se puede considerar solo si el proyecto crece a múltiples campus con miles de usuarios concurrentes.


---

## 3. Propuesta Final de Stack Tecnológico

La siguiente tabla resume la selección recomendada para UniHelp, considerando que es un proyecto estudiantil con tiempo limitado y necesidad de evolución futura.

| Capa | Tecnología Seleccionada | Función | Justificación Principal |
|------|------------------------|---------|-------------------------|
| **Backend** | Node.js + Express (con TypeScript) | Servidor API REST, lógica de negocio, autenticación | Lenguaje único con el frontend, desarrollo rápido, comunidad grande, suficiente para la carga esperada |
| **Persistencia** | PostgreSQL | Base de datos relacional principal | Integridad transaccional ACID crítica para préstamos, soporte avanzado para reportes, crecimiento futuro |
| **ORM** | Prisma | Mapeo objeto-relacional y migraciones | Esquema declarativo, cliente tipado, migraciones versionadas, excelente DX para estudiantes |
| **Frontend** | React + TypeScript | Interfaz de usuario web | Ecosistema masivo, componentes UI listos, comunidad estudiantil grande, fácil mantenimiento |
| **Seguridad** | JWT (JSON Web Tokens) | Autenticación y autorización (RBAC) | Estándar para APIs REST, stateless, sencillo de implementar, suficiente para roles de usuario |
| **Infraestructura** | Docker + Docker Compose | Contenedorización y despliegue local | Entornos consistentes, aislamiento de dependencias, despliegue sencillo en un servidor |
| **Servidor Web / Proxy** | Nginx | Proxy reverso, archivos estáticos, SSL | Ligero, fácil de configurar, sirve el frontend y redirige al backend |
| **Servicio de Correo** | SMTP (servidor institucional o externo) | Notificaciones de devolución y vencimiento | Reutiliza infraestructura existente de la universidad o servicios gratuitos (SendGrid, Mailtrap en dev) |


---

## 4. Integración de las Tecnologías

El stack se integra de la siguiente manera en la arquitectura cliente-servidor por capas aprobada:

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENTE (React + TypeScript)             │
│  - Componentes de UI                                          │
│  - Gestión de estado (React Context o Zustand)               │
│  - Consumo de API REST mediante Axios/Fetch                  │
│  - Almacenamiento de JWT en httpOnly cookies o memoria       │
└─────────────────────────────────────────────────────────────┘
                              │ HTTP/REST (JSON)
                              │ JWT en cabecera Authorization
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              PROXY REVERSO (Nginx)                          │
│  - Sirve archivos estáticos del frontend                      │
│  - Redirige /api al backend Node.js                          │
│  - Termina SSL / HTTPS                                        │
└─────────────────────────────────────────────────────────────┘
                              │ HTTP/REST
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              BACKEND (Node.js + Express + TypeScript)       │
│  - Controladores (rutas de autenticación, recursos,          │
│    préstamos, reportes)                                      │
│  - Servicios (reglas de negocio: disponibilidad, mora)       │
│  - Middleware de autenticación JWT y autorización por roles   │
└─────────────────────────────────────────────────────────────┘
                              │ Prisma Client (SQL)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│             BASE DE DATOS (PostgreSQL)                      │
│  - Tablas: usuarios, roles, laboratorios, recursos,          │
│    categorías, préstamos, detalles de préstamo, bitácoras    │
└─────────────────────────────────────────────────────────────┘
                              │ SMTP
                              ▼
┌─────────────────────────────────────────────────────────────┐
│           SERVICIO DE CORREO (SMTP institucional)           │
│  - Correos de recordatorio de devolución                      │
│  - Alertas de préstamo vencido                                │
└─────────────────────────────────────────────────────────────┘
```

**Contenedores Docker:**
- `unihelp-backend`: Node.js + Express + Prisma.
- `unihelp-db`: PostgreSQL con volumen persistente.
- `unihelp-frontend`: React build servido por Nginx.
- `unihelp-nginx`: Proxy reverso que une frontend y backend.

**Orquestación local:** `docker-compose.yml` para levantar todos los servicios con un solo comando en desarrollo y pruebas.


---

## 5. Justificación Global para el Equipo Estudiantil

1. **JavaScript/TypeScript en todo el stack:** El equipo puede trabajar en frontend y backend sin cambiar de lenguaje, reduciendo la curva de aprendizaje y permitiendo ayuda mutua entre integrantes.
2. **Desarrollo rápido:** Express + Prisma + React permiten construir el MVP en pocas semanas.
3. **Infraestructura sencilla:** Docker Compose evita problemas de "en mi máquina funciona" y el despliegue en producción es un solo servidor con contenedores.
4. **Consistencia de datos:** PostgreSQL garantiza que no haya duplicidad en préstamos activos del mismo recurso.
5. **Costo cero o bajo:** Todas las tecnologías seleccionadas son de código abierto o tienen capas gratuitas suficientes para un proyecto universitario.
6. **Evolutividad:** Si en el futuro se necesita escalar, el backend modular con Express puede extraerse a microservicios uno por uno, y la API REST ya está lista para una app móvil.

---

## 6. Siguientes Pasos tras Aprobación del Stack

1. Aprobar este stack tecnológico.
2. Definir el modelo de datos relacional (DDL de tablas en PostgreSQL).
3. Diseñar los endpoints REST detallados con ejemplos de request y respuesta.
4. Configurar el repositorio base con Docker Compose y estructura de carpetas.
5. Proceder a la implementación del código.

---

**Estado del documento:** Pendiente de revisión y aprobación por parte del cliente/docente.

