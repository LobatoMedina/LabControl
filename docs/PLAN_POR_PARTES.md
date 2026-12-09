# Plan de Ejecución por Partes — UniHelp

**Origen:** `PLAN_DESARROLLO.md` (fases A–K), dividido en partes secuenciales y ejecutables por agentes.
**Fecha:** 08/12/2026

Cada parte es una unidad de trabajo cerrada: tiene tareas, un agente responsable, un informe obligatorio y una condición de salida. **Una parte no empieza hasta que la anterior haya dejado su informe y actualizado `docs/HANDOFF.md`.**

---

## 1. Protocolo de traspaso entre agentes

Todo agente que ejecute una parte debe:

1. **Leer al empezar**, en este orden:
   1. `docs/HANDOFF.md`: estado actual, siguiente parte, decisiones y advertencias heredadas.
   2. `docs/CONVENCIONES.md`: reglas técnicas obligatorias.
   3. Este archivo (la sección de su parte).
   4. Las tareas correspondientes en `PLAN_DESARROLLO.md` y, si aplica, `matriz_actores.md`.
   5. El informe de la parte anterior en `docs/informes/`.
2. **Ejecutar solo su parte.** No adelantar tareas de partes posteriores.
3. **Hacer un commit por cada cambio funcional** con la skill `autocommit` (`.claude/skills/autocommit/SKILL.md`).
4. **Escribir su informe** en `docs/informes/PARTE_NN_<NOMBRE>.md` con la plantilla de la §4.
5. **Actualizar `docs/HANDOFF.md`**: estado de la parte, siguiente parte, decisiones nuevas, advertencias y commits pendientes.

---

## 2. Partes

| Parte | Fases / tareas | Agente | Depende de | Informe |
|---|---|---|---|---|
| **0** | Preparación: división del plan, convenciones, handoff, skill `autocommit`, definición de agentes | Orquestador | — | `PARTE_00_PREPARACION.md` |
| **1** | **Fase A:** A1.01 (repositorio y estructura), A1.02 (Docker Compose) | `backend-developer` | 0 | `PARTE_01_ENTORNO.md` |
| **2** | **Fase B:** B2.01 (revisión e integración del esquema ya creado), B2.02 (Prisma Client + seed) | `backend-developer` | 1 | `PARTE_02_BASE_DATOS.md` |
| **3** | **Fase C:** C3.01 (auth/JWT), C3.02 (RBAC), C3.03 (usuarios) | `backend-developer` | 2 | `PARTE_03_AUTH_USUARIOS.md` |
| **4** | **Fase D:** D4.01 (categorías y laboratorios), D4.02 (recursos) | `backend-developer` | 3 | `PARTE_04_INVENTARIO.md` |
| **5** | **Fase E:** E5.01 (solicitud), E5.02 (aprobación/rechazo), E5.03 (devolución y mora) | `backend-developer` | 4 | `PARTE_05_PRESTAMOS.md` |
| **6** | **Fase F:** F6.01 (reportes), F6.02 (correo SMTP), F6.03 (auditoría inmutable) | `backend-developer` | 5 | `PARTE_06_REPORTES_AUDITORIA.md` |
| **7** | **Fase G:** G7.01 (proyecto React + sistema de diseño), G7.02 (login/registro), G7.03 (perfil), G7.04 (admin usuarios) | `frontend-designer` | 3 (API auth/usuarios) | `PARTE_07_FRONTEND_BASE.md` |
| **8** | **Fase H:** H8.01 (catálogo), H8.02 (solicitud de préstamo), H8.03 (mis préstamos) | `frontend-designer` | 7, 5 | `PARTE_08_CATALOGO_PRESTAMOS.md` |
| **9** | **Fase I:** I9.01 (bandeja), I9.02 (aprobar/rechazar), I9.03 (devoluciones) | `frontend-designer` | 8, 5 | `PARTE_09_FRONTEND_ENCARGADO.md` |
| **10** | **Fase J:** J10.01 (recursos del laboratorio), J10.02 (reportes) | `frontend-designer` | 9, 6 | `PARTE_10_FRONTEND_REPORTES.md` |
| **11** | **Fase K:** K11.01 (CORS e integración), K11.02 (escenarios E2E), K11.03 (despliegue y manual) | `backend-developer` | 1–10 | `PARTE_11_INTEGRACION_DESPLIEGUE.md` |

Las partes se ejecutan **en orden 1 → 11**. La parte 7 solo depende técnicamente de la 3, pero se mantiene el orden del plan (primero base de datos y backend; después frontend; al final integración).

---

## 3. Condición de salida de cada parte

Una parte se considera **terminada** cuando:

- [ ] Están creados todos los archivos que `PLAN_DESARROLLO.md` exige para sus tareas, o se justifica en el informe por qué no.
- [ ] Hay pruebas automatizadas (Vitest) para los criterios de prueba del plan.
- [ ] Las pruebas se ejecutaron, **o** el informe indica de forma explícita que no se pudieron ejecutar, por qué y con qué comandos hacerlo.
- [ ] No se rompió nada de las partes anteriores (revisión de imports, rutas registradas, tipos compartidos y tests previos).
- [ ] Existe el informe de la parte y `docs/HANDOFF.md` está actualizado.
- [ ] Cada cambio funcional está commiteado, **o** figura en la cola de commits pendientes del HANDOFF.

---

## 4. Plantilla obligatoria del informe de parte

```markdown
# Informe de Ejecución — Parte NN: <Nombre>

**Tareas:** <IDs>  **Agente:** <tipo>  **Fecha:** <dd/mm/aaaa>
**Estado:** Completada | Completada con validación pendiente | Parcial | Bloqueada

## 1. Análisis previo
Estructura encontrada, dependencias comprobadas, archivos a crear/modificar, estrategia.

## 2. Archivos creados / modificados
| Archivo | Acción | Descripción |

## 3. Implementación
Qué se hizo por tarea, endpoints/pantallas, reglas de negocio cubiertas.

## 4. Decisiones y supuestos

## 5. Pruebas
| Prueba del plan | Test automatizado | Resultado (✔ / ✘ / ⚠️ no ejecutada) |
Comandos para ejecutarlas.

## 6. Regresión
Qué se revisó para confirmar que las partes anteriores siguen funcionando.

## 7. Errores y advertencias

## 8. Commits
| Hash o "pendiente" | Mensaje |

## 9. Traspaso a la siguiente parte
Qué necesita saber el siguiente agente.
```
