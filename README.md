# Marketing ALO Group — Levantamiento de iniciativas

Sitio estático de una sola página con el levantamiento completo de iniciativas de la
Gerencia de Marketing de ALO Group: portafolio, subtareas, decisiones pendientes,
dependencias por área/país e hitos cerrados.

Implementación del comp de Claude Design `Marketing ALO Group.dc.html`
(proyecto `13aa8828-f438-4e93-8864-c22c68a70e20`).

## Ejecutar

```bash
python -m http.server 4173
```

Luego abrir <http://localhost:4173>. No hay build ni dependencias: HTML, CSS y JS
plano. La única carga externa son las webfonts de Google (Archivo, Barlow,
Barlow Condensed, IBM Plex Mono) que declara el design system.

## Estructura

| Ruta | Qué contiene |
| --- | --- |
| `index.html` | Estructura de la página y puntos de montaje del render |
| `styles/app.css` | Estilos de la página, construidos sobre los tokens |
| `styles/tokens/` | Tokens del design system de ALO Group (copia del proyecto de diseño) |
| `scripts/data.js` | Datos del levantamiento, copiados sin modificación desde el comp |
| `scripts/app.js` | Derivaciones (avance, conteos, filtros) y render en DOM |
| `assets/` | Logo corporativo |
| `design/` | Comp de origen, para comparar al re-sincronizar el diseño |

## Qué cambia respecto del comp

El comp corre sobre el runtime de Claude Design (`<x-dc>`, `sc-for`, `sc-if`,
`support.js`) y lleva todos los estilos en atributos `style` inline. La
implementación reemplaza ese runtime por render en DOM plano y mueve el estilo a
clases sobre los tokens del design system; los valores dinámicos (ancho de barras,
colores de prioridad y de voto) viajan como custom properties CSS.

Las reglas de negocio se mantienen idénticas: pesos de avance
(Pendiente 0 % · En curso 50 % · Completado 100 %), agrupación de dependencias,
filtros y persistencia de la clasificación Ahora / Después / No va en
`localStorage` bajo la clave `alo-mkt-prioridad-v1`.

Se agregaron sobre el comp: navegación por teclado en las filas del portafolio
(`Enter` / espacio con `aria-expanded`), estado vacío cuando ningún proyecto
coincide con los filtros, adaptación bajo 720 px y hoja de impresión.

## Datos

Fuente: planilla *Iniciativas Marketing — Gerencia* (hojas Master plan e
Iniciativas Marketing). Corte de información: 14/07/2026.

Para actualizar el contenido se edita `scripts/data.js`: `P` (portafolio con sus
subtareas), `EXTRAS` (frente operativo permanente) e `HITOS` (entregado).
Los textos del cierre («Qué pedimos al comité») están en `renderAsks()` dentro de
`scripts/app.js`.
