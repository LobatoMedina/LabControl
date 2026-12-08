# Propuesta de Arquitectura de Software — UniHelp

**Proyecto:** UniHelp — Sistema de Inventario y Control de Préstamos de Recursos de Laboratorios Universitarios  
**Versión:** 1.0 (Análisis de Alternativas de Arquitectura)  
**Estado:** Pendiente de revisión y aprobación  
**Autor:** Equipo de arquitectura (estudiantes)  
**Fecha:** Diciembre 2026

---

## 1. Contexto y Alcance

UniHelp es una aplicación web para administrar el inventario y controlar el préstamo de laptops, proyectores, cables, herramientas y otros recursos de los laboratorios universitarios.

**Requisitos clave que influyen en la arquitectura:**
- Gestión de usuarios con roles (Estudiante, Docente, Encargado de Laboratorio, Administrador del Sistema, Auditor, Soporte Técnico).
- Catálogo de recursos asignados a laboratorios.
- Flujo de préstamos: solicitud → aprobación → devolución, con validación de disponibilidad y morosidad.
- Reportes de inventario, préstamos vencidos e historial.
- Notificaciones de devolución próxima y vencida.
- Posible crecimiento futuro (app móvil, integración con sistemas institucionales).

El sistema debe ser **fácil de desarrollar, probar y desplegar** por un equipo estudiantil con tiempo limitado, pero con capacidad de evolución.

---

## 2. Alternativa 1: Arquitectura Monolítica Modular

### 2.1 Funcionamiento General

Toda la aplicación se desarrolla como una única unidad desplegable (un solo proceso o contenedor). El frontend y el backend pueden estar empaquetados juntos o separados por capas lógicas dentro del mismo repositorio, pero comparten la misma base de datos y se ejecutan en el mismo entorno de ejecución. Internamente, el código se organiza por módulos funcionales (usuarios, recursos, préstamos, reportes, notificaciones) con límites claros entre ellos, pero sin fronteras físicas ni de red.

### 2.2 Componentes Principales

| Componente | Descripción |
|------------|-------------|
| **Interfaz de Usuario (UI)** | Módulo frontend (React, Vue o similar) que consume las mismas rutas internas del backend o sirve archivos estáticos. |
| **Capa de Controladores / API** | Endpoints REST que reciben peticiones HTTP y las dirigen al módulo correspondiente. |
| **Módulo de Autenticación y Usuarios** | Registro, login, roles, permisos (RBAC), sesiones JWT. |
| **Módulo de Inventario (Recursos)** | CRUD de recursos, categorías, laboratorios, estados y disponibilidad. |
| **Módulo de Préstamos** | Solicitud, aprobación, devolución, cálculo de mora, historial. |
| **Módulo de Reportes** | Generación de reportes CSV/PDF y consultas agregadas. |
| **Módulo de Notificaciones** | Envío de correos o mensajes internos. |
| **Base de Datos Relacional** | Una única instancia (PostgreSQL/MySQL) con todas las tablas del sistema. |
| **Servidor de Aplicación** | Node.js, Python, .NET o similar que aloja todos los módulos. |

### 2.3 Comunicación entre Componentes

- La comunicación es **intraproceso**: llamadas directas de funciones o métodos entre módulos dentro del mismo espacio de memoria.
- El frontend se comunica con el backend mediante HTTP/REST (si están separados físicamente) o mediante renderizado del lado del servidor (si están integrados).
- Todos los módulos acceden a la misma base de datos a través de un único pool de conexiones.

### 2.4 Ventajas y Desventajas

**Ventajas:**
- Desarrollo inicial rápido: no hay necesidad de configurar redes entre servicios ni descubrir servicios.
- Despliegue sencillo: un solo artefacto (ej. un contenedor Docker o un ejecutable).
- Pruebas simplificadas: pruebas de extremo a extremo (end-to-end) más fáciles de ejecutar.
- Consistencia de datos: transacciones ACID en una sola base de datos sin complejidad de saga o eventos distribuidos.
- Menor costo de infraestructura: un solo servidor o contenedor.

**Desventajas:**
- Acoplamiento entre módulos: un cambio en un módulo puede requerir recompilar o redeployar toda la aplicación.
- Escalabilidad limitada: se escala por toda la aplicación, no por módulo específico (ej. si solo el módulo de préstamos tiene carga alta, hay que escalar todo).
- Riesgo de "monolito grande" si no se mantienen los límites modulares con disciplina.
- Fallo total: si el proceso principal cae, todo el sistema deja de funcionar.

### 2.5 Complejidad de Implementación

**Baja.** Es la alternativa más sencilla de implementar por un equipo pequeño con tiempo limitado. No requiere conocimientos de orquestración de contenedores, service mesh, balanceo de carga entre servicios ni patrones de comunicación distribuida.

### 2.6 Posibilidades de Crecimiento

- Puede evolucionar hacia microservicios en el futuro si se mantienen los límites modulares claros (extraer módulos uno a uno).
- Soporta bien la carga de una universidad mediana (miles de usuarios, cientos de recursos).
- La integración futura con app móvil se logra exponiendo la misma API REST.

### 2.7 Necesidades de Infraestructura

- Un servidor o máquina virtual con el entorno de ejecución (Node.js/Python/etc.).
- Una base de datos relacional (PostgreSQL o MySQL).
- Opcionalmente, un contenedor Docker para empaquetar la aplicación y la base de datos.
- Proxy reverso simple (Nginx) para servir archivos estáticos y manejar HTTPS.

---

## 3. Alternativa 2: Arquitectura Cliente-Servidor Organizada por Capas

### 3.1 Funcionamiento General

Se separa estrictamente la aplicación en capas lógicas y físicas: una capa de presentación (cliente web), una capa de aplicación/servicios (servidor backend), y una capa de datos (base de datos). Cada capa tiene responsabilidades bien definidas y solo se comunica con la capa inmediatamente inferior o superior. El cliente no accede directamente a la base de datos; toda la lógica de negocio reside en el servidor.

### 3.2 Componentes Principales

| Componente | Descripción |
|------------|-------------|
| **Capa de Presentación (Cliente)** | Navegador web con interfaz desarrollada en React, Vue o Angular. Consume la API del servidor. |
| **Capa de API / Controladores** | Servidor backend que expone endpoints REST. Autenticación, validación de entrada, enrutamiento. |
| **Capa de Servicios (Lógica de Negocio)** | Clases o funciones que implementan reglas de negocio (aprobación de préstamos, cálculo de mora, disponibilidad). |
| **Capa de Acceso a Datos (Repositorios)** | Consultas SQL, mapeo objeto-relacional (ORM), transacciones. |
| **Base de Datos Relacional** | PostgreSQL/MySQL alojada en el mismo servidor o en uno separado. |
| **Servicio de Correo (opcional)** | SMTP para notificaciones (puede ser externo o interno). |

### 3.3 Comunicación entre Componentes

- Cliente ↔ Servidor: HTTP/REST mediante JSON. Autenticación basada en JWT.
- Servidor ↔ Base de Datos: Conexión directa mediante driver/ORM (SQL).
- Las capas internas del servidor se comunican mediante llamadas de método o inyección de dependencias dentro del mismo proceso.

### 3.4 Ventajas y Desventajas

**Ventajas:**
- Separación clara de responsabilidades: el equipo puede trabajar en paralelo en frontend y backend.
- Mantenibilidad: cambios en la interfaz no afectan la lógica de negocio, y viceversa.
- Reutilización de la API: el mismo backend puede atender a una web y, en el futuro, a una app móvil.
- Más fácil de testear por capas (pruebas unitarias en servicios, pruebas de integración en API).
- Menor complejidad que microservicios: todo el backend vive en un solo servidor.

**Desventajas:**
- El backend sigue siendo un bloque único (aunque esté organizado por capas), por lo que comparte algunas limitaciones del monolito en cuanto a escalabilidad selectiva.
- Requiere disciplina para no filtrar lógica de negocio en el controlador o en el cliente.
- Si la base de datos está en el mismo servidor que la aplicación, puede convertirse en cuello de botella.

### 3.5 Complejidad de Implementación

**Media.** Requiere organizar el código en capas y definir contratos de API claros entre frontend y backend. No requiere infraestructura distribuida, pero sí buen diseño de la separación de responsabilidades.

### 3.6 Posibilidades de Crecimiento

- Es una arquitectura intermedia: más estructurada que un monolito simple, pero más simple que microservicios.
- Permite migrar parcialmente a microservicios extrayendo servicios específicos (ej. notificaciones) sin reescribir todo.
- Soporta crecimiento moderado de usuarios y datos.

### 3.7 Necesidades de Infraestructura

- Servidor web/backend (Node.js, Python, .NET, etc.).
- Base de datos relacional (puede estar en el mismo servidor o en uno dedicado).
- Nginx o similar como proxy reverso para el frontend y el backend.
- Opcionalmente, contenedores Docker para facilitar el despliegue.


---

## 4. Alternativa 3: Arquitectura Basada en Microservicios

### 4.1 Funcionamiento General

El sistema se descompone en pequeños servicios independientes, cada uno responsable de una capacidad de negocio (usuarios, recursos, préstamos, reportes, notificaciones). Cada servicio tiene su propia base de datos o esquema dedicado, se despliega de forma independiente y se comunica con los demás mediante llamadas sincrónicas (HTTP/REST o gRPC) o asíncronas (colas de mensajes/eventos). Un API Gateway actúa como punto de entrada único para el cliente.

### 4.2 Componentes Principales

| Componente | Descripción |
|------------|-------------|
| **Cliente Web** | Interfaz en React/Vue/Angular que se comunica únicamente con el API Gateway. |
| **API Gateway** | Punto de entrada que enruta peticiones, maneja autenticación global, rate limiting y carga balanceada. |
| **Servicio de Usuarios y Autenticación** | Gestión de cuentas, roles, permisos, emisión de JWT. |
| **Servicio de Inventario (Recursos)** | CRUD de recursos, laboratorios, categorías, disponibilidad. |
| **Servicio de Préstamos** | Solicitudes, aprobaciones, devoluciones, mora. |
| **Servicio de Reportes** | Consultas agregadas, exportación CSV/PDF. |
| **Servicio de Notificaciones** | Envío de correos, alertas de devolución. |
| **Base de Datos por Servicio** | Cada servicio tiene su propia base de datos o esquema aislado. |
| **Message Broker (opcional)** | RabbitMQ o Kafka para comunicación asíncrona entre servicios (ej. préstamo aprobado → notificación). |

### 4.3 Comunicación entre Servicios

- **Síncrona:** HTTP/REST o gRPC entre servicios cuando se necesita respuesta inmediata (ej. validar disponibilidad de recurso antes de crear préstamo).
- **Asíncrona:** Publicación de eventos mediante message broker para desacoplar servicios (ej. evento `PréstamoAprobado` triggers notificación).
- Cliente ↔ API Gateway: HTTP/REST con JWT.
- Cada servicio accede solo a su propia base de datos.

### 4.4 Ventajas y Desventajas

**Ventajas:**
- Escalabilidad independiente: se puede escalar solo el servicio de préstamos si tiene mucha carga.
- Despliegue independiente: un cambio en notificaciones no requiere redeployar el servicio de usuarios.
- Tecnología heterogénea: cada servicio puede usar el lenguaje o base de datos más adecuado.
- Aislamiento de fallas: si el servicio de reportes cae, el resto sigue funcionando.
- Equipos pueden trabajar en servicios distintos con menor coordinación.

**Desventajas:**
- Complejidad operativa alta: requiere service discovery, balanceo de carga, monitoreo distribuido, trazabilidad (tracing), manejo de fallas en red.
- Gestión de datos distribuida: consultas que involucran varios servicios requieren patrones como Saga, CQRS o agregación en el gateway, lo cual es difícil de implementar.
- Consistencia eventual: no hay transacciones ACID entre servicios fácilmente.
- Curva de aprendizaje pronunciada: Docker, Kubernetes, CI/CD avanzado, red de servicios.
- Mayor consumo de infraestructura: múltiples contenedores, bases de datos, brokers.

### 4.5 Complejidad de Implementación

**Alta.** Requiere conocimientos avanzados de DevOps, contenedores, orquestación, redes y patrones distribuidos. No es recomendable para un equipo estudiantil con tiempo limitado a menos que sea un requisito académico explícito.

### 4.6 Posibilidades de Crecimiento

- Excelente para crecimiento masivo (miles de usuarios concurrentes, múltiples campus).
- Facilita la integración con sistemas externos y app móvil mediante el API Gateway.
- Permite sustituir o reescribir servicios individuales sin afectar el ecosistema completo.

### 4.7 Necesidades de Infraestructura

- Plataforma de contenedores: Docker y Kubernetes (o Docker Compose para entornos simples).
- API Gateway (Kong, Nginx, Traefik, o uno desarrollado).
- Message Broker (RabbitMQ, Kafka, o similar) si se usa comunicación asíncrona.
- Múltiples bases de datos (una por servicio) o esquemas aislados.
- Herramientas de monitoreo, logging centralizado y tracing distribuido.
- CI/CD robusto para despliegues independientes.


---

## 5. Cuadro Comparativo

| Criterio | Monolito Modular | Cliente-Servidor por Capas | Microservicios |
|----------|------------------|---------------------------|----------------|
| **Tiempo de desarrollo inicial** | Muy rápido | Rápido | Lento |
| **Complejidad técnica** | Baja | Media | Alta |
| **Curva de aprendizaje** | Baja | Media | Alta |
| **Despliegue** | Sencillo (1 artefacto) | Sencillo/Medio | Complejo (varios servicios) |
| **Escalabilidad** | Por aplicación completa | Por capa/servidor | Por servicio individual |
| **Aislamiento de fallas** | Bajo | Medio | Alto |
| **Consistencia de datos** | ACID sencilla | ACID sencilla | Consistencia eventual |
| **Infraestructura requerida** | Mínima | Media | Alta |
| **Idóneo para equipo estudiantil** | Sí | Sí | No (salvo requisito académico) |

---

## 6. Recomendación de Arquitectura

**Recomendamos la Alternativa 2: Arquitectura Cliente-Servidor organizada por capas**, con una implementación inicial tipo **Monolito Modular** en el backend.

### Justificación para el equipo estudiantil

1. **Tiempo limitado:** El cliente-servidor por capas permite dividir el trabajo entre frontend y backend sin la sobrecarga operativa de microservicios. El equipo puede entregar un MVP funcional en pocas semanas.
2. **Curva de aprendizaje manejable:** No requiere aprender Kubernetes, service mesh o patrones distribuidos (Saga, CQRS, event sourcing).
3. **Costo de infraestructura bajo:** Se puede desplegar en un solo servidor o máquina virtual, incluso gratuitamente en plataformas educativas o en la nube con capas gratuitas.
4. **Evolutivo:** Si el proyecto crece o se convierte en un producto real, el backend organizado por capas puede migrarse gradualmente a microservicios extrayendo servicios uno por uno (ej. notificaciones primero).
5. **Consistencia de datos:** Para un sistema de préstamos e inventario, la integridad transaccional es crítica (no se puede prestar el mismo laptop a dos personas simultáneamente). Una base de datos relacional centralizada resuelve esto de forma sencilla.
6. **Reutilización:** La API REST del backend puede atender tanto la web como una futura app móvil sin reescribir lógica.

**Estrategia sugerida:**
- Fase 1 (actual): Monolito modular con capas claras (presentación, servicios, acceso a datos) en un solo repositorio y un solo contenedor/servidor.
- Fase 2 (futuro opcional): Extraer el servicio de Notificaciones como microservicio si se necesita enviar miles de correos o integrar con otros sistemas universitarios.


---

## 7. Diagrama de Arquitectura Recomendada

El siguiente diagrama Mermaid representa la arquitectura cliente-servidor por capas con enfoque monolito modular para el backend:

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#007acc', 'edgeLabelBackground':'#fff', 'tertiaryColor': '#f9f9f9'}}}%%

graph TB
    %% Clientes
    subgraph Cliente [Capa de Presentación - Cliente Web]
        UI[Interfaz de Usuario<br/>React / Vue / Angular<br/>HTML, CSS, JS]
    end

    %% API Gateway / Proxy
    GW[Proxy Reverso / Nginx<br/>SSL, Rutas estáticas, Load Balancing simple]

    %% Backend Monolítico Modular
    subgraph Backend [Servidor Backend - Monolito Modular]
        subgraph Capa_API [Capa de API / Controladores]
            AUTH_CTRL[Controlador de Autenticación]
            USR_CTRL[Controlador de Usuarios]
            RES_CTRL[Controlador de Recursos]
            PRE_CTRL[Controlador de Préstamos]
            REP_CTRL[Controlador de Reportes]
            NOT_CTRL[Controlador de Notificaciones]
        end

        subgraph Capa_Servicios [Capa de Servicios - Lógica de Negocio]
            AUTH_SVC[Servicio de Autenticación y JWT]
            USR_SVC[Servicio de Usuarios y Roles]
            RES_SVC[Servicio de Inventario y Disponibilidad]
            PRE_SVC[Servicio de Préstamos y Mora]
            REP_SVC[Servicio de Reportes]
            NOT_SVC[Servicio de Notificaciones/Email]
        end

        subgraph Capa_Datos [Capa de Acceso a Datos - Repositorios]
            AUTH_REPO[Repositorio de Usuarios]
            RES_REPO[Repositorio de Recursos y Laboratorios]
            PRE_REPO[Repositorio de Préstamos y Detalles]
            REP_REPO[Repositorio de Reportes]
        end
    end

    %% Base de Datos
    DB[(Base de Datos Relacional<br/>PostgreSQL / MySQL<br/>Tablas: usuarios, recursos, préstamos, etc.)]

    %% Servicios externos
    MAIL[Servidor de Correo SMTP<br/>Notificaciones y recordatorios]

    %% Relaciones Cliente ↔ Backend
    UI -->|HTTP/REST (JSON)<br/>JWT Auth| GW
    GW -->|Ruteo a endpoints| Capa_API

    %% Comunicación interna Backend (capa a capa)
    Capa_API --> Capa_Servicios
    Capa_Servicios --> Capa_Datos

    %% Acceso a datos
    Capa_Datos --> DB

    %% Notificaciones
    NOT_SVC -->|SMTP| MAIL

    %% Estilos de relación
    linkStyle 0 stroke:#007acc,stroke-width:2px
    linkStyle 1 stroke:#007acc,stroke-width:2px
```

### Descripción del flujo en el diagrama

1. **El usuario** interactúa con la Interfaz de Usuario en el navegador.
2. Las peticiones viajan mediante **HTTP/REST** al **Proxy Reverso (Nginx)**, que las redirige al backend.
3. El backend expone una **Capa de API** con controladores por dominio (autenticación, recursos, préstamos, reportes).
4. Los controladores delegan la lógica de negocio a la **Capa de Servicios**, donde residen las reglas (disponibilidad, mora, roles).
5. Los servicios persisten y consultan información mediante la **Capa de Acceso a Datos** hacia la **Base de Datos Relacional**.
6. El servicio de notificaciones envía correos a través de **SMTP**.
7. Todas las capas del backend residen en un mismo proceso/servidor (enfoque monolito modular), lo que simplifica el despliegue y las pruebas.


---

## 8. Siguientes Pasos tras Aprobación

1. Aprobar la arquitectura recomendada (cliente-servidor por capas con backend monolito modular).
2. Definir el modelo de datos relacional (DDL de tablas: usuarios, roles, laboratorios, recursos, categorías, préstamos, detalles de préstamo, bitácoras).
3. Diseñar los endpoints REST detallados con ejemplos de request y respuesta.
4. Seleccionar la pila tecnológica definitiva (ej. Node.js + Express + PostgreSQL + React).
5. Proceder a la implementación del código.

---

**Estado del documento:** Pendiente de revisión y aprobación por parte del cliente/docente.

