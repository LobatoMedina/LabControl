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

## 4. Reglas

- **Foco visible** en todos los controles (`:focus-visible`, anillo primario).
- **Estados obligatorios** en cada vista que consulta la API: cargando, vacío, error y, cuando aplica, éxito.
- **Etiquetas** en todos los campos; nunca solo placeholder.
- **Color no es el único indicador:** los estados llevan también texto (p. ej. "Bloqueado").
- Los textos visibles van en español con tildes (CONVENCIONES §1).
