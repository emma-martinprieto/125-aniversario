# Real Madrid · 125 aniversario

Landing del 125 aniversario del Real Madrid (AEM Edge Delivery Services, contenido en DA).
Se publicará en realmadrid.com/125, así que código y contenido cuelgan de `/125/`, igual que
la landing NFL bajo `/nfl/`.

## Environments
- Preview: https://main--125-aniversario--emma-martinprieto.aem.page/125/ (una rama: `https://{rama}--125-aniversario--emma-martinprieto.aem.page/125/`)
- Live: https://main--125-aniversario--emma-martinprieto.aem.live/125/

## Estructura

- **Código:** `125/` (`blocks`, `scripts`, `styles`, `fonts`, `icons`). En la raíz quedan `head.html`, `404.html`, la configuración y los workflows.
- **Páginas en DA**, solo en español:
  - `/125/`: la landing.
  - `/125/nav` y `/125/footer`: fragmentos de cabecera y pie.
  - `/125/placeholders`: hoja con los textos de interfaz (aria-labels, unidades del reloj, estados de los controles), con columnas Key y Text.
  - `/125/drafts/`: borradores. Sus páginas usan `/125/drafts/nav` y `/125/drafts/footer`.
- La carpeta está en `SITE_ROOT` (`125/scripts/placeholders.js`). `head.html` y `404.html` no pueden importarla y llevan `/125/` escrito; si cambia, hay que tocar los tres.
- Todos los textos, imágenes, URL y vídeos vienen de DA: el código no lleva ni textos ni URL de contenido.
  Los enlaces sin URL definitiva se autoran con `#`.

## Referencia de diseño

`_ref/Real_Madrid_125_Landing_V13.html` (fuera de git, unos 49 MB con todos los assets en base64). No se abre
entero; las herramientas de `tools/ref/` (no se sirven) trabajan sobre él:

- `node tools/ref/strip-base64.mjs`: genera `_ref/stripped.html` (unos 300 KB, con marcadores
  `[[B64#n …]]` en lugar de los datos) y `_ref/assets-index.json`.
- `node tools/ref/css-rules.mjs "<regex de selector>"`: reglas que coinciden, en orden de cascada y
  con su `@media` (el CSS del V13 son capas que se sobrescriben).
- `node tools/ref/extract-asset.mjs <n>=<ruta>`: extrae el asset `n` a disco (así salieron
  las fuentes de `125/fonts/`).

## Pendiente

- **OneTrust, martech (aem-martech) y analytics (Adobe Data Layer / Launch):** fuera por ahora. Cuando
  entren, se replican de nfl-hub (`head.html` y `nfl/plugins/martech`) con las rutas `/125/`.
- **404:** el V13 no la diseña; `404.html` usa sus tipografías y colores. Sus textos son
  fijos porque es un archivo estático.

## Documentation

Before using the aem-boilerplate, we recommend you to go through the documentation on https://www.aem.live/docs/ and more specifically:
1. [Developer Tutorial](https://www.aem.live/developer/tutorial)
2. [The Anatomy of a Project](https://www.aem.live/developer/anatomy-of-a-project)
3. [Web Performance](https://www.aem.live/developer/keeping-it-100)
4. [Markup, Sections, Blocks, and Auto Blocking](https://www.aem.live/developer/markup-sections-blocks)

## Installation

```sh
npm i
```

## Linting

```sh
npm run lint
```

## Local development

1. Create a new repository based on the `aem-boilerplate` template
1. Add the [AEM Code Sync GitHub App](https://github.com/apps/aem-code-sync) to the repository
1. Install the [AEM CLI](https://github.com/adobe/helix-cli): `npm install -g @adobe/aem-cli`
1. Start AEM Proxy: `aem up` (opens your browser at `http://localhost:3000`; the landing is at `http://localhost:3000/125/`)
1. Open the `125-aniversario` directory in your favorite IDE and start coding :)
