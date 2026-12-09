# Sistema de diseño — UniHelp

**Creado en:** Parte 7 (G7.01). Las partes 8 a 10 reutilizan estos tokens y componentes; no inventan otra estética.

## 1. Dirección visual

Interfaz sobria de herramienta universitaria: fondo papel cálido, tinta oscura, un único color de marca (verde azulado profundo) y tipografía serif solo para títulos. Pensada para leerse en jornadas largas de laboratorio, con contraste AA y sin decoración superflua.

## 2. Tokens (`frontend/tailwind.config.js`)

| Token | Clase Tailwind | Valor | Uso |
|---|---|---|---|
| papel | `bg-papel`, `bg-papel-oscuro` | `#F6F3EC` / `#ECE7DA` | Fondo de la app y superficies secundarias |
| superficie | `bg-superficie` | `#FFFFFF` | Tarjetas, modales, campos |
| tinta | `text-tinta` | `#1B1F2A` | Texto principal |
| silenciado | `text-silenciado` | `#5B6170` | Texto secundario, ayudas |
| borde | `border-borde` | `#D9D3C5` | Bordes de tarjetas y campos |
| primario | `bg-primario`, `bg-primario-hover` | `#0F5C5A` / `#0B4847` | Acciones principales y navegación activa |
| acento | `acento` | `#E0A526` | Reservado (destacados puntuales; nunca texto sobre blanco) |
| error | `text-error`, `bg-error-oscuro` | `#B42318` / `#912018` | Errores y acciones destructivas |
| exito | `text-exito` | `#1E7B4A` | Confirmaciones |
| aviso | `text-aviso` | `#8A5A00` | Avisos no bloqueantes |

Tipografía: `font-display` (Georgia, serif) para títulos; `font-sans` (sistema) para el resto.

## 3. Componentes base (`frontend/src/components/comun/`)

| Componente | Uso |
|---|---|
| `Campo` | Campo de texto con etiqueta asociada, ayuda y error (`aria-invalid`, `aria-describedby`) |
| `Boton` | Variantes `primario`, `secundario`, `peligro`; `type="button"` por defecto |
| `Alerta` | Mensajes `error` (`role="alert"`), `exito` y `aviso` (`role="status"`) |
| `Cargando` | Estado de carga (`role="status"`) |
| `Modal` | Diálogo con `aria-modal`, cierre con Escape y botón de cerrar |
| `Paginacion` | Controles anterior/siguiente con el `meta` de la API |
| `Insignia` | (Parte 8) Etiqueta de estado con tono `neutro`, `exito`, `aviso`, `error` o `primario`. Siempre lleva texto |

Clases de `frontend/src/styles/index.css`: `.btn-primario`, `.btn-secundario`, `.btn-peligro`, `.campo` y `.tarjeta`.

## 3.1. Estados de dominio (`frontend/src/utils/estados.ts`)

Un solo lugar define las etiquetas en español y el tono de cada estado; las partes 9 y 10 lo reutilizan.

| Estado | Etiqueta | Tono |
|---|---|---|
| Recurso `DISPONIBLE` / `PRESTADO` / `EN_REPARACION` / `PERDIDO` / `DADO_DE_BAJA` | Disponible / Prestado / En reparación / Perdido / Dado de baja | exito / aviso / aviso / error / neutro |
| Préstamo `PENDIENTE` / `ACTIVO` / `VENCIDO` / `COMPLETADO` / `RECHAZADO` / `CANCELADO` | Pendiente / Activo / Vencido / Completado / Rechazado / Cancelado | aviso / primario / **error** / exito / neutro / neutro |
| Mora `PENDIENTE` / `PAGADA` / `CONDONADA` | Pendiente de pago / Pagada / Condonada | texto en bloque `aviso` |

## 3.2. Patrones de tarjeta (Parte 8)

- **Tarjeta de recurso** (`RecursoCard`): `<article>` con `aria-labelledby`, imagen a sangre (`tarjeta p-0 overflow-hidden`) o inicial sobre `bg-papel-oscuro` si no hay imagen, y la acción principal al pie (`mt-auto`). La tarjeta seleccionada lleva `border-primario`.
- **Tarjeta de préstamo** (`PrestamoCard`): resumen siempre visible y detalle bajo un botón con `aria-expanded`. Un préstamo **vencido** usa `border-2 border-error`, la insignia "Vencido" y una frase que explica qué debe hacer el usuario: el color refuerza el texto, no lo sustituye.
- **Barra de solicitud en curso**: `<aside aria-label>` con `.tarjeta border-primario` y el enlace principal a la derecha.
- **Pasos de un formulario** (solicitud): edición → resumen → confirmación, con "Volver a editar" que conserva lo escrito.

## 3.3. Patrones de gestión del Encargado (Parte 9)

- **Fila de solicitud** (`SolicitudRow`): `<article>` con `aria-labelledby`, datos clave en `<dl>` (solicitante, fechas, recursos), detalle bajo un botón con `aria-expanded` y, separadas por `border-t border-borde`, las acciones (`AccionesPrestamo`). Las acciones llevan `aria-label` con el número de solicitud, porque la bandeja repite los mismos botones.
- **Acciones que cambian el estado**: el botón queda deshabilitado mientras se envía; un error del servidor se muestra tal cual en una `Alerta` `error` junto a los botones y la fila se conserva. Si la acción está prohibida para el usuario (p. ej. revisar su propia solicitud), se deshabilita **y** se explica por qué con un texto.
- **Confirmación con motivo** (`ModalRechazo`): `Modal` con un `<textarea>` etiquetado; el motivo vacío no se envía y se anuncia con `aria-invalid` y un mensaje bajo el campo. El diálogo permanece abierto si el servidor responde con error.
- **Aviso de resultado**: tras aprobar o rechazar, una `Alerta` `exito` (`role="status"`) arriba de la lista dice qué pasó; la solicitud sale de la bandeja.
- **Estado físico de un recurso** (`EstadoRecursoSelector`): `<fieldset>` con `<legend>` "Estado de {recurso}" y tres radios con texto (En buen estado / Dañado / Perdido). Al elegir Dañado o Perdido aparece una descripción obligatoria y una nota sobre lo que pasará con el recurso.
- **Mora estimada** (`FormularioDevolucion`): una `Alerta` `aviso` con los días de retraso, los días cobrables y el importe en `<strong>`; sin retraso, una `Alerta` `exito`. La mora definitiva la calcula el sistema al registrar (`ResumenDevolucion` muestra la real).

## 4. Reglas

- **Foco visible** en todos los controles (`:focus-visible`, anillo primario).
- **Estados obligatorios** en cada vista que consulta la API: cargando, vacío, error y, cuando aplica, éxito.
- **Etiquetas** en todos los campos; nunca solo placeholder.
- **Color no es el único indicador:** los estados llevan también texto (p. ej. "Bloqueado").
- Los textos visibles van en español con tildes (CONVENCIONES §1).
