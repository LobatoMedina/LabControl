# Matriz de Actores y Responsabilidades — UniHelp

**Proyecto:** UniHelp — Sistema de Inventario y Control de Préstamos de Recursos de Laboratorios Universitarios  
**Versión:** 1.0 (Análisis — Previo a diseño de arquitectura)  
**Estado:** Pendiente de revisión y aprobación

---

## 1. Actores Principales y Secundarios

Se identifican cuatro actores principales y dos actores secundarios.

| Tipo | Actor | Descripción |
|------|-------|-------------|
| **Principal** | Estudiante | Usuario final que solicita préstamo de recursos para actividades académicas. |
| **Principal** | Docente / Investigador | Usuario final que solicita recursos para clases, investigaciones o proyectos. |
| **Principal** | Encargado de Laboratorio / Administrador de Inventario | Encargado operativo de uno o más laboratorio(s). Gestiona recursos, aprueba/rechaza préstamos y recibe devoluciones. |
| **Principal** | Administrador del Sistema (SysAdmin) | Encargado de la configuración global, usuarios, roles, laboratorios y mantenimiento del sistema. |
| **Secundario** | Auditor / Comité de Bienes | Rol de solo lectura que revisa reportes, inventario, historial de préstamos y bitácoras para fines de auditoría institucional. |
| **Secundario** | Soporte Técnico | Personal que recibe reportes de daño de recursos, realiza diagnóstico básico y actualiza el estado a "En reparación" o "Disponible". |

---

## 2. Matriz de Actores, Responsabilidades, Operaciones y Permisos

A continuación se detalla, por actor, sus responsabilidades, las operaciones que puede ejecutar y los permisos necesarios.

### 2.1 Estudiante

**Responsabilidades:**
- Mantener sus datos de contacto actualizados.
- Solicitar préstamos únicamente para recursos disponibles.
- Cumplir con la fecha de devolución esperada.
- Devolver los recursos en el mismo estado en que los recibió.

| Operación | Permiso requerido | Condición / Restricción |
|-----------|-------------------|-------------------------|
| Iniciar sesión / cerrar sesión | `USUARIO_AUTENTICADO` | Debe tener cuenta activa. |
| Consultar catálogo de recursos | `RECURSO_LEER` | Puede filtrar por laboratorio y categoría. |
| Ver disponibilidad en tiempo real | `RECURSO_LEER` | Solo lectura; no puede reservar sin crear préstamo. |
| Crear solicitud de préstamo | `PRESTAMO_CREAR` | No puede tener préstamos vencidos ni mora activa. |
| Ver mis préstamos (activos e historial) | `PRESTAMO_LEER_PROPIO` | Acceso solo a sus propios registros. |
| Recibir notificaciones de devolución | `NOTIFICACION_RECIBIR` | Automática por correo o sistema. |

### 2.2 Docente / Investigador

**Responsabilidades:**
- Solicitar recursos para actividades docentes o de investigación.
- Asumir responsabilidad sobre los recursos prestados a su nombre.
- Devolver recursos dentro del plazo acordado.

| Operación | Permiso requerido | Condición / Restricción |
|-----------|-------------------|-------------------------|
| Iniciar sesión / cerrar sesión | `USUARIO_AUTENTICADO` | Debe tener cuenta activa. |
| Consultar catálogo de recursos | `RECURSO_LEER` | Lectura general del inventario. |
| Crear solicitud de préstamo | `PRESTAMO_CREAR` | No puede tener préstamos vencidos. |
| Ver mis préstamos (activos e historial) | `PRESTAMO_LEER_PROPIO` | Acceso solo a sus propios registros. |
| Recibir notificaciones de devolución | `NOTIFICACION_RECIBIR` | Automática por correo o sistema. |

> Nota: Una misma persona puede tener doble rol (Estudiante y Docente). En ese caso, el sistema debe permitir cambiar de contexto según la operación.

### 2.3 Encargado de Laboratorio / Administrador de Inventario

**Responsabilidades:**
- Mantener actualizado el catálogo de recursos de su(s) laboratorio(s).
- Revisar y aprobar o rechazar solicitudes de préstamo.
- Registrar devoluciones físicas y verificar estado de los recursos.
- Reportar daños, pérdidas o deterioro de equipos.
- Generar reportes de inventario y morosidad de su laboratorio.

| Operación | Permiso requerido | Condición / Restricción |
|-----------|-------------------|-------------------------|
| Iniciar sesión / cerrar sesión | `USUARIO_AUTENTICADO` | Debe tener cuenta activa con rol `ENCARGADO_LAB`. |
| Gestionar recursos de su laboratorio | `RECURSO_CREAR`, `RECURSO_EDITAR`, `RECURSO_BAJA_LOGICA` | Solo sobre recursos asignados a laboratorio(s) a su cargo. |
| Consultar todos los recursos | `RECURSO_LEER` | Lectura global, pero escritura limitada a su laboratorio. |
| Ver solicitudes de préstamo pendientes | `PRESTAMO_LEER_PENDIENTES` | Solo préstamos de recursos de su laboratorio. |
| Aprobar préstamo | `PRESTAMO_APROBAR` | Solo si el recurso está disponible y el solicitante no está moroso. |
| Rechazar préstamo | `PRESTAMO_RECHAZAR` | Debe registrar motivo de rechazo. |
| Registrar devolución | `PRESTAMO_DEVOLVER` | Verifica estado físico del recurso; puede abrir incidencia por daño. |
| Calcular/aplicar mora | `MORA_APLICAR` | Automático o manual según configuración del sistema. |
| Generar reportes de su laboratorio | `REPORTE_LEER` | Exportar a CSV/PDF inventario, préstamos y vencidos de su lab. |
| Reportar daño de recurso | `RECURSO_ESTADO_CAMBIAR` | Cambia estado a "En reparación" y crea incidencia. |

### 2.4 Administrador del Sistema (SysAdmin)

**Responsabilidades:**
- Crear, editar y desactivar cuentas de usuario.
- Asignar y modificar roles de usuarios.
- Crear, editar y desactivar laboratorios.
- Asignar encargados a laboratorios.
- Configurar parámetros del sistema (tiempo máximo de préstamo, días de gracia, notificaciones).
- Gestionar auditoría de accesos y bitácoras del sistema.
- Resolver conflictos de permisos entre roles.

| Operación | Permiso requerido | Condición / Restricción |
|-----------|-------------------|-------------------------|
| Iniciar sesión / cerrar sesión | `USUARIO_AUTENTICADO` | Rol `ADMINISTRADOR`. |
| Gestionar usuarios | `USUARIO_CREAR`, `USUARIO_EDITAR`, `USUARIO_BAJA` | Puede bloquear/desbloquear cualquier cuenta. |
| Asignar roles | `ROL_ASIGNAR` | Puede elevar o reducir privilegios. |
| Gestionar laboratorios | `LABORATORIO_CREAR`, `LABORATORIO_EDITAR`, `LABORATORIO_BAJA` | Configuración global de sedes/espacios. |
| Asignar encargado de laboratorio | `LABORATORIO_ASIGNAR_ENCARGADO` | Vincula un usuario con rol `ENCARGADO_LAB` a un laboratorio. |
| Configurar parámetros del sistema | `SISTEMA_CONFIGURAR` | Tiempos de préstamo, reglas de mora, notificaciones. |
| Ver bitácoras de auditoría | `AUDITORIA_LEER` | Acceso completo a logs del sistema. |
| Generar reportes globales | `REPORTE_LEER_GLOBAL` | Reportes de toda la institución. |


### 2.5 Auditor / Comité de Bienes (Secundario)

**Responsabilidades:**
- Revisar el estado del inventario institucional.
- Auditar historial de préstamos, devoluciones y moras.
- Validar cumplimiento de políticas de préstamo.

| Operación | Permiso requerido | Condición / Restricción |
|-----------|-------------------|-------------------------|
| Iniciar sesión | `USUARIO_AUTENTICADO` | Rol `AUDITOR`. |
| Consultar inventario global | `RECURSO_LEER` | Solo lectura. |
| Consultar historial de préstamos | `PRESTAMO_LEER_GLOBAL` | Solo lectura; no puede modificar. |
| Generar reportes de auditoría | `REPORTE_AUDITORIA` | Exportar datos para revisión institucional. |
| Acceso a bitácoras de cambios | `AUDITORIA_LEER` | Lectura de logs (no escritura ni eliminación). |

### 2.6 Soporte Técnico (Secundario)

**Responsabilidades:**
- Recibir reportes de daño de recursos.
- Diagnosticar estado de equipos devueltos en mal estado.
- Actualizar estado de recursos entre "Disponible", "En reparación" y "Dado de baja".

| Operación | Permiso requerido | Condición / Restricción |
|-----------|-------------------|-------------------------|
| Iniciar sesión | `USUARIO_AUTENTICADO` | Rol `SOPORTE_TECNICO`. |
| Ver recursos reportados como dañados | `RECURSO_LEER_DANIADOS` | Solo lectura de recursos con incidencia abierta. |
| Cambiar estado de recurso a "En reparación" / "Disponible" | `RECURSO_ESTADO_CAMBIAR` | Solo en recursos con incidencia asociada. |
| Cerrar incidencia de reparación | `INCIDENCIA_CERRAR` | Cuando el recurso vuelve a estar operativo. |

---

## 3. Matriz de Actores vs. Módulos Funcionales

La siguiente matriz relaciona cada actor con los módulos del sistema y el tipo de acceso que posee:

| Módulo Funcional | Estudiante | Docente | Encargado Lab | Admin Sistema | Auditor | Soporte Técnico |
|------------------|:----------:|:-------:|:-------------:|:-------------:|:-------:|:---------------:|
| **Autenticación y Perfil** | R/W (propio) | R/W (propio) | R/W (propio) | R/W (todos) | R (propio) | R/W (propio) |
| **Catálogo de Recursos** | R | R | R/W (su lab) | R/W (global) | R | R |
| **Gestión de Laboratorios** | — | — | R (su lab) | R/W (global) | R | — |
| **Préstamos (solicitud)** | W (propio) | W (propio) | — | — | — | — |
| **Préstamos (aprobación)** | — | — | W (su lab) | W (global) | R | — |
| **Devoluciones** | — | — | W (su lab) | W (global) | R | — |
| **Inventario y Reportes** | R (propio) | R (propio) | R/W (su lab) | R/W (global) | R (global) | R (dañados) |
| **Notificaciones** | R (recibe) | R (recibe) | R (recibe/envía) | R/W (configura) | R | — |
| **Administración de Usuarios y Roles** | — | — | — | R/W (global) | — | — |
| **Auditoría y Bitácoras** | — | — | — | R/W | R | — |
| **Gestión de Incidencias / Reparaciones** | — | — | W (reporta daño) | W | R | R/W (gestiona) |

**Leyenda:**
- `—` = No tiene acceso al módulo.
- `R` = Lectura (puede consultar).
- `W` = Escritura (puede crear, editar o eliminar según el contexto).
- `R/W` = Lectura y escritura.


---

## 4. Posibles Conflictos de Permisos y Responsabilidades

Antes de proceder al diseño de la arquitectura, se deben resolver los siguientes conflictos identificados:

### Conflicto 1: Segregación de funciones en préstamos (Solicitante = Aprobador)
**Descripción:** Un usuario con roles combinados (por ejemplo, un Encargado de Laboratorio que también es Docente) podría solicitar un préstamo y aprobar su propia solicitud, eliminando el control de doble verificación.

**Resolución propuesta:**
- El sistema debe validar que el usuario que aprueba un préstamo no sea el mismo que lo solicitó.
- Si un Encargado necesita solicitar un recurso, la aprobación debe recaer en otro Encargado o en el Administrador del Sistema.

### Conflicto 2: Alcance de escritura del Encargado de Laboratorio
**Descripción:** Un Encargado de Laboratorio podría intentar crear, editar o dar de baja recursos que pertenecen a otro laboratorio al que no está asignado.

**Resolución propuesta:**
- Implementar control de acceso por `laboratorio_id` en el backend. El token de sesión debe llevar los IDs de laboratorio(s) a cargo del usuario.
- Validar en cada escritura que `recurso.laboratorio_id` pertenezca a la lista de laboratorios autorizados del Encargado.

### Conflicto 3: Usuario con roles dobles (Estudiante + Docente)
**Descripción:** Una persona puede ser estudiante y docente al mismo tiempo. El sistema debe evitar confusiones sobre bajo qué rol se está realizando un préstamo y qué límites de mora aplican.

**Resolución propuesta:**
- Permitir cambio de contexto de rol activo en la sesión.
- Registrar en cada préstamo bajo qué rol se realizó la solicitud, para fines de auditoría y límites diferentes (por ejemplo, docentes pueden tener plazo de préstamo más largo).

### Conflicto 4: Baja lógica de recurso con préstamo activo
**Descripción:** Un Encargado o Admin podría dar de baja un recurso que todavía tiene un préstamo activo, dejando el préstamo sin recurso asociado o bloqueando la devolución.

**Resolución propuesta:**
- Bloquear la baja lógica de cualquier recurso que tenga al menos un `DetallePréstamo` con estado `Activo`.
- Obligar a registrar la devolución (o transferir el préstamo a otro recurso de sustitución) antes de permitir la baja.

### Conflicto 5: Aplicación de mora — Sistema automático vs. Encargado manual
**Descripción:** No está claro si el sistema debe calcular y aplicar la mora automáticamente al vencerse la fecha, o si el Encargado debe hacerlo manualmente al registrar la devolución. Esto puede generar inconsistencia en los saldos de mora de los usuarios.

**Resolución propuesta:**
- Definir que el sistema calcule la mora automáticamente al consultar préstamos vencidos y al registrar la devolución.
- El Encargado solo confirma la devolución física; el cálculo de días de retraso y monto de mora es del sistema.

### Conflicto 6: ¿Quién puede bloquear a un usuario moroso?
**Descripción:** Tanto el Encargado de Laboratorio como el Administrador del Sistema podrían considerar que tienen la facultad de bloquear a un usuario con préstamos vencidos, lo que podría generar conflictos operativos (por ejemplo, un Encargado bloquea a un usuario de otro laboratorio).

**Resolución propuesta:**
- El bloqueo automático por mora es responsabilidad del sistema (servicio backend).
- El bloqueo manual/administrativo es exclusivo del Administrador del Sistema.
- El Encargado puede reportar al usuario como moroso, pero el bloqueo efectivo lo ejecuta el Admin o el sistema.

### Conflicto 7: Auditoría de acciones del Administrador del Sistema
**Descripción:** El Administrador del Sistema tiene acceso total, incluyendo bitácoras. Existe el riesgo de que modifique o elimine registros de auditoría para ocultar acciones indebidas.

**Resolución propuesta:**
- Implementar bitácoras inmutables (solo inserción, sin eliminación ni actualización) en una tabla separada o con restricciones de base de datos.
- El Auditor tiene acceso de lectura a estas bitácoras, pero el Administrador no debe poder borrarlas.

### Conflicto 8: Recurso "huérfano" al desasignar Encargado de Laboratorio
**Descripción:** Si el Administrador desasigna al Encargado de un laboratorio, los recursos de ese laboratorio podrían quedar sin responsable operativo visible, afectando aprobaciones y devoluciones.

**Resolución propuesta:**
- No permitir desasignar el último Encargado de un laboratorio sin designar un sustituto.
- Mantener un registro histórico de qué Encargado gestionó cada préstamo.

### Conflicto 9: Soporte Técnico vs. Encargado en cambio de estado de recursos
**Descripción:** Tanto el Encargado de Laboratorio como el Soporte Técnico podrían cambiar el estado de un recurso a "En reparación", generando doble registro o estados inconsistentes.

**Resolución propuesta:**
- El Encargado reporta el daño al recibir la devolución (abre incidencia).
- Solo el Soporte Técnico puede cambiar el estado a "En reparación" o "Disponible" tras diagnóstico, cerrando la incidencia.

---

## 5. Recomendaciones Previas al Diseño de Arquitectura

1. **Definir matriz de permisos fina (RBAC granular):** No solo roles amplios, sino permisos por acción y por alcance de laboratorio.
2. **Implementar validaciones de negocio en el backend:** Nunca confiar exclusivamente en el frontend para restringir operaciones (ej. aprobación propia, baja de recurso con préstamo activo).
3. **Diseñar bitácoras inmutables:** Tabla de auditoría con inserción solamente, para cumplir con requisitos de trazabilidad institucional.
4. **Establecer política de roles múltiples:** Decidir si un usuario puede tener roles simultáneos y cómo se resuelven los permisos en caso de superposición.
5. **Documentar flujos de excepción:** Qué pasa cuando un recurso se pierde, cuando un Encargado renuncia o cuando un usuario no devuelve a tiempo.

---

**Siguiente paso:** Una vez revisada y aprobada esta matriz de actores, procederemos con el modelo de datos (DDL) y el diseño detallado de la API REST.

