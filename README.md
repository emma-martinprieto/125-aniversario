# Real Madrid · 125 aniversario

Landing del 125 aniversario del Real Madrid (AEM Edge Delivery Services, contenido en DA).
Se publicará en realmadrid.com/125, así que código y contenido cuelgan de `/125/`, igual que
la landing NFL bajo `/nfl/`.

## Environments
- Preview: https://main--125-aniversario--emma-martinprieto.aem.page/125/ (una rama: `https://{rama}--125-aniversario--emma-martinprieto.aem.page/125/`)
- Live: https://main--125-aniversario--emma-martinprieto.aem.live/125/

## Estructura

- **Código:** `125/` (`blocks`, `scripts`, `styles`, `fonts`, `icons`). En la raíz quedan `head.html`, `404.html`, la configuración y los workflows.
- **Páginas en DA**, solo en español. La cabecera ya muestra el selector «ES / EN», pero solo visual: ES marcado y EN sin acción (no cambia textos ni navega) hasta que exista la versión inglesa en `/125/en/`:
  - `/125/`: la landing.
  - `/125/nav` y `/125/footer`: fragmentos de cabecera y pie.
  - `/125/placeholders`: hoja con los textos de interfaz (aria-labels, unidades del reloj, estados de los controles), con columnas Key y Text.
  - `/125/drafts/`: borradores. Sus páginas usan `/125/drafts/nav` y `/125/drafts/footer`.
- La carpeta está en `SITE_ROOT` (`125/scripts/placeholders.js`). `head.html` y `404.html` no pueden importarla y llevan `/125/` escrito; si cambia, hay que tocar los tres.
- Todos los textos, imágenes, URL y vídeos vienen de DA: el código no lleva ni textos ni URL de contenido.
  Los enlaces sin URL definitiva se autoran con `#`.

## Contenido de la página /125/ en DA

- **Portada:** tabla `Opening` arriba del todo, en su propia sección, con dos filas: el icono `:sello-125:` y la foto nocturna del fondo.
  No es un bloque. `125/scripts/opening.js` la saca del flujo y monta la portada.
- **Capítulos:** `125/scripts/journey.js` los reconoce por los bloques que contienen y monta la estructura sticky. Cada grupo va en su propia sección, en este orden (si un grupo queda partido en varias secciones, el código lo reúne en la primera):
  1. `stadium-hero` y `film`;
  2. `countdown`, `pattern` y `stories-intro`;
  3. `stories`;
  4. `join`.

### Bloque Stadium Hero (el estadio del prólogo)

Una fila por elemento. El código reconoce cada uno por su contenido:

- **1.ª imagen:** la foto aérea del estadio. Su texto alternativo es el de la foto. Es el LCP.
- **2.ª imagen:** la ciudad alrededor del estadio (escritorio).
- **3.ª imagen, opcional:** la ciudad en el móvil.
- **1.er texto:** el titular, en una celda. Cada salto de línea (Mayús + Intro) es una línea: «Celebramos / 125 años / de historia». Puede ser texto normal o un encabezado.
- **2.º texto:** la entradilla.
- Solo puede haber una tabla Stadium Hero en la página; si hay otra, se ignora.
- **Enlace, opcional:** destino de la flecha. Si no hay, baja al spot.

Las fotos se piden a 2000 px porque también son las texturas del relieve 3D. El relieve y la vida
en miniatura se cargan después de las fotos; sin WebGL o con movimiento reducido queda la foto.

### Bloque Film (el spot)

- **Enlace al vídeo** (`.mp4`; EDS no sirve `.webm` desde DA): el spot, subido a DA.
- **Imagen:** el póster. Su texto alternativo describe el vídeo para los lectores de pantalla.

Se reproduce mudo cuando el spot ocupa el prólogo y avanza con el scroll. El vídeo y el póster no se
piden hasta que el usuario se acerca al spot. En el móvil vertical aparece el aviso de girarlo.

### Bloque Countdown (el reloj del aniversario)

Abre el capítulo «Aniversario», junto a Pattern y Stories Intro. Una fila por celda, en cualquier
orden:

- **Imagen:** el fondo del capítulo, la luz de medianoche. Es decorativa: no necesita alt.
- **Fecha y hora del aniversario** en ISO, con zona: `2027-03-06T00:00:00+01:00`.
- **1.er texto:** la fecha tal como se lee: «6 de marzo de 2027».
- **2.º texto:** el detalle: «El 125 aniversario del Real Madrid».

Cuando llega la fecha, el reloj pasa a contar el tiempo transcurrido desde el aniversario. Con el
scroll, la cámara entra en el hueco de una cifra. Las cifras se dibujan con los contornos de Arizona
de `125/fonts/arizona-clock-outlines.json`, y mientras cargan se ve el reloj de texto.

### Bloque Pattern (Imposible hasta que es real)

Segundo paso del capítulo «Aniversario». Una fila por celda, en cualquier orden:

- **Enlace al vídeo del claim** (`.mp4`): el lema en blanco sobre negro, en bucle, subido a DA.
- **`:claim-imposible:`**: la tira del lema (`125/icons/claim-imposible.svg`) para las filas de
  respaldo.
- **Texto:** el lema, «Imposible hasta que es real». Es el nombre accesible del capítulo.

El vídeo se tiñe en WebGL con el azul del reloj y no se pide hasta que el reloj empieza a
acercarse. Sin WebGL o sin vídeo quedan las filas de la tira, que se mueven en sentidos alternos.

### Bloque Stories Intro (la intro de las historias)

Tercer paso del capítulo «Aniversario»: entra desde la izquierda empujando al patrón.

| Fila | Contenido |
|---|---|
| Entradilla | «Conoce las historias imposibles» |
| Titular | Encabezado con un salto de línea (Mayús+Intro) por renglón. La última palabra en cursiva: `Un madridista⏎espera lo que⏎nadie más *espera*` |
| Párrafo | «Conoce a las leyendas y revive…» |
| Años del margen | Dos celdas: `:year-1902:` \| `:year-2027:`. El texto alternativo es el año del nombre del icono, o el texto que se escriba junto al icono. |
| Papel | `:paper-words:`, la textura de palabras del fondo |

### Bloque Stories (las historias imposibles)

Una fila por historia, en el orden en que se pasan, con estas columnas:

| Columna | Contenido |
|---|---|
| 1. Imagen | La foto de la historia. Su texto alternativo la describe. |
| 2. Etiqueta | «El principio» |
| 3. Título | «¿Cómo se funda el club más grande del mundo?» |
| 4. Texto | La entradilla. Se lee al abrir «Descubre más». |
| 5. Año | «1902», «1977–1987»… Si está vacío, se muestra «Hoy». |
| 6. Más | Los párrafos del detalle |
| 7. Vídeo | Enlace al `.mp4` de la historia, subido a DA. Solo se pide al abrir el detalle. |
| 8. Encuadre (opcional) | Posición de la foto, `49% 39%`. Tras una barra, la del vídeo: `49% 39% / 50% 54%`. |

`#historia-01` … `#historia-12` en la URL abre esa historia.

### Bloque Join (Comunidad Madridista)

En su propia sección, tras las historias. El orden de las celdas da igual: el bloque las reconoce por su tipo.

| Contenido | Ejemplo |
|---|---|
| Titular (primer encabezado) | «No te pierdas la próxima *historia imposible*», con el final en cursiva |
| Texto del titular (primer párrafo) | «Si todavía no eres socio…» |
| Titular de la tarjeta (segundo encabezado) | «Únete a la Comunidad Madridista» |
| Texto de la tarjeta (segundo párrafo) | «Completa tu alta gratuita…» |
| Botón | Un enlace: su texto es el del botón («Continuar en Madridistas»). Sin URL definitiva, `#`. |
| Órbita | Hasta 12 imágenes (miniaturas de las historias), con el texto alternativo vacío: son decorativas |
| Papel | `:paper-words:` |

### Fragmento /125/nav (cabecera y menú móvil)

Es un documento normal, sin tablas. El código reconoce cada parte por su contenido:

- **Escudo:** el icono `:escudo-125:`, enlazado a `#inicio`. Va en el centro de la cabecera.
- **Enlaces de capítulo:** una lista (`#spot`, `#aniversario`, `#archivo-125`, `#comunidad`). La primera mitad va a la izquierda del escudo y la segunda a la derecha. En el móvil pasan al menú.
- **Sonido ambiente:** un enlace a la pista de audio (`.mp4`, `.m4a`, `.mp3`…). Su texto («Sonido ambiente») es el rótulo del botón en el menú móvil. La pista solo se descarga tras la primera interacción.
- **Imagen:** la foto de fondo del menú móvil. En el V13 es la misma foto nocturna de la portada.
- **Idiomas (opcional, aún no):** un enlace con el texto de `lang-es` («ES») a `/125/` y otro con el de `lang-en` («EN») a `/125/en/`. Mientras no estén, «ES / EN» son botones que no hacen nada; en cuanto se autoran, pasan a ser enlaces (el idioma de la página, por `<html lang>`, se marca como actual). No hay que tocar código.

### Fragmento /125/footer (pie del club)

También sin tablas, y en este orden:

- **Escudo:** `:escudo-125:` enlazado a `#inicio`.
- **Nombre:** un párrafo de texto («Real Madrid Club de Fútbol»).
- **Volver arriba:** un párrafo con un enlace a `#inicio` («Volver arriba»). La flecha la pone el código.
- **Columnas:** cada encabezado (Equipos, El club, Bernabéu, Madridistas) seguido de su lista de enlaces.
- **Copyright:** un párrafo con «Real Madrid ©». El código añade el año en curso; si se escribe un año, lo sustituye.
- **Enlaces legales:** una lista sin encabezado (Aviso legal, Privacidad, Cookies, Contacto).
- **Imagen:** la foto de fondo del pie. El código le pone encima el degradado del V13.

### Hoja /125/placeholders (columnas Key y Text)

| Key | Uso |
|---|---|
| `opening-label` | Nombre accesible de la portada |
| `opening-enter` | Botón de entrada de la portada |
| `skip-to-stories` | Enlace «saltar» del teclado |
| `chapter-prologue` | Nombre accesible del capítulo del estadio |
| `chapter-time` | Nombre accesible del capítulo del reloj, el patrón y la intro |
| `journey-clock-next` | Flecha guía del reloj |
| `journey-pattern-next` | Flecha guía del patrón |
| `journey-intro-down` | Flecha guía de la intro de historias |
| `header-nav` | Nombre accesible de la navegación |
| `header-home` | Escudo (volver al inicio) |
| `menu-title` | Título (oculto) y nombre accesible del menú móvil |
| `menu-open` | Botón de abrir el menú móvil |
| `menu-close` | Nombre accesible del botón de cerrar |
| `menu-dismiss` | Texto visible del botón de cerrar |
| `sound-on` | Botón de sonido mientras suena (silenciar) |
| `sound-off` | Botón de sonido en silencio (activar) |
| `lang-group` | Nombre accesible del selector de idioma y rótulo del menú móvil: «Idioma» |
| `lang-es` | Etiqueta visible: «ES» |
| `lang-es-name` | Nombre accesible: «Español» |
| `lang-en` | Etiqueta visible: «EN» |
| `lang-en-name` | Nombre accesible: «English» |
| `footer-home` | Escudo del pie (volver al inicio) |
| `footer-nav` | Nombre accesible de las columnas del pie |
| `footer-legal` | Nombre accesible de los enlaces legales |
| `film-label` | Nombre accesible del spot |
| `film-play` | Botón de reproducir el spot |
| `film-pause` | Botón de pausar el spot |
| `film-full` | Botón de pantalla completa |
| `film-exit-full` | Botón de salir de pantalla completa |
| `film-position` | Barra de posición del spot |
| `film-next` | Flecha al capítulo del reloj |
| `rotate-enjoying` | Aviso de girar el móvil: pregunta |
| `rotate-turn` | Aviso de girar el móvil: indicación |
| `rotate-stay` | Aviso de girar el móvil: botón de seguir en vertical |
| `clock-remaining` | Reloj, antes de la fecha: «Quedan» |
| `clock-elapsed` | Reloj, después de la fecha: «Han pasado» |
| `clock-until` | Delante de la fecha, antes: «para el» |
| `clock-since` | Delante de la fecha, después: «desde el» |
| `clock-until-label` | Nombre accesible del reloj, antes de la fecha |
| `clock-since-label` | Nombre accesible del reloj, después de la fecha |
| `clock-days` | Unidad: «Días» |
| `clock-hours` | Unidad: «Horas» |
| `clock-minutes` | Unidad: «Minutos» |
| `clock-seconds` | Unidad: «Segundos» |
| `story-archive` | Nombre del carrusel: «Historias imposibles» |
| `story-role` | Tipo del carrusel para lectores de pantalla: «carrusel» |
| `story-nav` | Controles: «Navegar por las historias» |
| `story-next` | «Siguiente historia» |
| `story-previous` | «Historia anterior» |
| `story-pause` | «Pausar el pase automático» |
| `story-play` | «Reanudar el pase automático» |
| `story-more` | Botón del detalle: «Descubre más» |
| `story-close` | Botón del detalle abierto: «Cerrar historia» |
| `story-video-play` | «Reproducir el vídeo» |
| `story-video-pause` | «Pausar el vídeo» |
| `story-retry` | Si el vídeo falla: «Reintentar vídeo» |
| `story-today` | Año vacío: «Hoy» |
| `story-full` | «Ver vídeo a pantalla completa» |
| `story-back` | Salir del modo cine: «Volver a la historia» |
| `journey-archive-next` | Flecha a la Comunidad: «Continuar a la Comunidad Madridista» |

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
