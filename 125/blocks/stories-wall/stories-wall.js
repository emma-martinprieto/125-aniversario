/*
 * Muro de historias imposibles (diseño «Galería · Historias imposibles», v6) — bloque
 * «Stories Wall». Sustituye al bloque Stories en la sección #archivo-125.
 *
 * Tabla (README):
 *   - fila de entrada (opcional, sin foto, una celda): :sello-125: (sello del lector),
 *     el titular como encabezado y el párrafo;
 *   - una fila por historia, en orden cronológico. Columnas: 1 imagen (su alt describe la foto)
 *     · 2 etiqueta · 3 título · 4 texto · 5 año (vacío → story-today) · 6 más (párrafos que
 *     siguen al texto, siempre a la vista) · 7 vídeo (enlace .mp4) · 8 encuadre («49% 39%» o
 *     «foto / vídeo») · 9 enlace (ancla de la historia: la-decima → #la-decima).
 *
 * Muro: cuadrícula infinita. En horizontal se arrastra y se lanza; en vertical lo mueve el
 * scroll de la página mientras la sección está fija (sticky), durante WALL_TRAVEL alturas de
 * muro, y luego sigue la página. Con ratón también se arrastra en vertical; en táctil el swipe
 * vertical es scroll (touch-action: pan-y). Zoom con pellizco (pantalla o trackpad), Ctrl/⌘+rueda,
 * las teclas + y − y pulsación larga para alejar, sin control visible ni porcentaje. Al entrar,
 * una píldora de ayuda: «wall-pinch» en táctil y «wall-trackpad» con ratón o trackpad.
 * Además, parallax con el ratón y una protagonista que crece y a la que las vecinas hacen sitio sin
 * solaparse: bajo el cursor (o con el foco) en ordenador, la más cercana al centro en táctil.
 *
 * Lector: <dialog> que crece desde la tarjeta y vuelve a ella. Todo el texto de la historia está
 * a la vista (sin «Descubre más»); en móvil, si no cabe, una barrita lateral indica que hay más.
 * Pase automático con barra de progreso, pausa, flechas, teclado y swipe: dura lo que se tarda en
 * leer todo el texto, y solo se para con Pausa. Abrir una historia añade su
 * ancla al historial (atrás la cierra); pasar de historia la reemplaza; cerrar la quita.
 *
 * Textos (hoja /125/placeholders): story-archive, story-nav, story-next, story-previous,
 * story-pause, story-play, story-close, story-today, wall-label, wall-hint,
 * wall-pinch, wall-trackpad, wall-open, wall-back.
 * Salida en los topes (solo si existe la clave): wall-exit-down (a #comunidad) y wall-exit-up
 * (a #spot).
 * Compartir (125/scripts/share.js; solo si existe story-share): story-share y story-share-text
 * ({title}), más las claves comunes del componente.
 *
 * En los topes del recorrido vertical la inercia se detiene (scroll por pasos, stories-wall.css):
 * si se llega desde dentro del muro aparece una flecha hacia la sección siguiente o anterior.
 * Se sale con otro gesto o pulsándola.
 *
 * En pantallas táctiles, la primera vez que se entra en el muro aparece una indicación de
 * pellizco (dos dedos que se separan); se va al primer toque o a los pocos segundos.
 */
import { el, mediaUrl } from '../../scripts/dom.js';
import { glyph, inlineIcon, scrollGlyph } from '../../scripts/glyphs.js';
import { loadPlaceholders, pageLanguage, t } from '../../scripts/placeholders.js';
import { ANALYTICS, trackVideo } from '../../scripts/analytics.js';
import createShare from '../../scripts/share.js';
import { debug } from '../../scripts/debug.js';

/**
 * Tope vertical: cuántas alturas de muro (al zoom del 100 %) recorre el scroll de la página
 * mientras la sección está fija. 1 = el muro baja una vez entero y luego sigue la página.
 */
const WALL_TRAVEL = 1;

/** Zoom al aparecer el muro, respecto al 100 % del contador: el contador marca 75 %. */
const START_ZOOM = 0.75;

// Retícula del diseño: columnas de 420 con 28 de separación y piezas altas y bajas alternas.
const COLW = 420;
const GAP = 28;
const ROWS = 4;
const TALL = 540;
const SHORT = 300;
const MIN_COLS = 6;

const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
const COARSE = window.matchMedia('(pointer: coarse)');
/** Hover real (ratón, trackpad): protagonista bajo el cursor; si no, la del centro. */
const HOVER = window.matchMedia('(hover: hover) and (pointer: fine)');

/**
 * Expansión de la protagonista: crece GROW en ancho y alto (sin deformarse) y las vecinas le
 * ceden el sitio. Las inmediatas absorben NEAR_SHARE (se recortan por el lado que da a ella y
 * se desplazan el resto) y las siguientes, lo que queda. Más allá no se mueve nada.
 */
const GROW = 0.18;
const NEAR_SHARE = 0.65;
const GROW_MS = 450;
const SHRINK_MS = 350;
/** Margen (px de pantalla) para cambiar de protagonista en táctil: sin oscilar entre dos. */
const PICK_MARGIN = 26;

/** Cuánto se ve la ayuda de zoom si no se toca el muro. */
const PINCH_HINT_MS = 4000;
/** Pinza de la referencia: dos flechas en diagonal que se separan y se juntan (en CSS). */
const PINCH = [
  { d: 'M13.5 10.5 19 5m-5 0h5v5', className: 'pinch-a' },
  { d: 'M10.5 13.5 5 19m0-5v5h5', className: 'pinch-b' },
];
/** Trackpad con dos dedos que se separan y se juntan (en CSS). */
const TRACKPAD = [
  'M5.5 4.5h13a2.5 2.5 0 0 1 2.5 2.5v10a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17V7a2.5 2.5 0 0 1 2.5-2.5',
  { d: 'M8.4 12a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0', className: 'pinch-a' },
  { d: 'M12.4 12a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0', className: 'pinch-b' },
];
const VIDEO = /\.(mp4|mov|m4v)(?:[?#]|$)/i;
const ICON = {
  line: 'M2 16h27m-9-9 9 9-9 9',
  cross: 'M4 4l16 16M20 4 4 20',
  play: 'M6 3l14 9-14 9Z',
  pause: 'M8 3v18M16 3v18',
};

/** Palabras de una letra que no deben quedarse a final de línea (como en Stories). */
const SHORT_WORDS = { es: /\b([yaoeu]) (?=\S)/gi, en: /\b([aAI]) (?=\S)/g };
const keepShortWords = (text) => text.replace(SHORT_WORDS[pageLanguage()] || SHORT_WORDS.es, '$1 ');

const clamp = (v, low, high) => Math.max(low, Math.min(high, v));
const mod = (v, n) => ((v % n) + n) % n;
const pad = (n) => String(n).padStart(2, '0');
const near = (a, b, n) => mod(a - b + n / 2, n) - n / 2;
/** cubic-bezier(x1, y1, x2, y2) como función de 0..1 (Newton y, si no converge, bisección). */
function bezier(x1, y1, x2, y2) {
  const at = (u, a, b) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  const slope = (u, a, b) => 3 * a * (1 - u) ** 2 + 6 * (b - a) * u * (1 - u) + 3 * (1 - b) * u * u;
  return (x) => {
    if (x <= 0 || x >= 1) return clamp(x, 0, 1);
    let u = x;
    for (let i = 0; i < 6; i += 1) {
      const d = slope(u, x1, x2);
      if (Math.abs(d) < 1e-6) break;
      u -= (at(u, x1, x2) - x) / d;
    }
    if (u < 0 || u > 1 || Math.abs(at(u, x1, x2) - x) > 1e-4) {
      let lo = 0;
      let hi = 1;
      for (let i = 0; i < 24; i += 1) {
        u = (lo + hi) / 2;
        if (at(u, x1, x2) < x) lo = u; else hi = u;
      }
    }
    return at(u, y1, y2);
  };
}
const EASE = bezier(0.22, 1, 0.36, 1);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** Ancla de una historia: minúsculas, sin tildes ni espacios (La Décima → la-decima). */
function slugify(text) {
  return (text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/^#/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Textos de una celda: sus párrafos (o la celda entera). */
function paragraphs(cell) {
  if (!cell) return [];
  const parts = [...cell.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li')]
    .map((node) => node.textContent.trim())
    .filter(Boolean);
  if (parts.length) return parts;
  const text = cell.textContent.trim();
  return text ? [text] : [];
}

/** Fila de entrada: sello, titular y texto. */
function readIntro(row) {
  const heading = row.querySelector('h1, h2, h3, h4, h5, h6');
  const texts = [...row.querySelectorAll('p')]
    .filter((p) => !p.contains(heading) && p.textContent.trim())
    .map((p) => p.textContent.trim());
  const loose = heading ? [] : paragraphs(row.firstElementChild);
  return {
    seal: row.querySelector('.icon'),
    title: heading?.textContent.trim() || loose.shift() || '',
    text: heading ? texts : loose,
  };
}

/** Lee la tabla: entrada (opcional) e historias, en el orden autorado. */
function readBlock(block) {
  let intro = null;
  const stories = [];
  const slugs = new Set();
  let position = 0;
  [...block.querySelectorAll(':scope > div')].forEach((row) => {
    const picture = row.querySelector('picture');
    if (!picture) {
      if (!intro && !stories.length && row.textContent.trim()) intro = readIntro(row);
      return;
    }
    position += 1;
    const cells = [...row.children];
    const text = (i) => paragraphs(cells[i]).join(' ');
    const img = picture.querySelector('img');
    const video = [...row.querySelectorAll('a[href]')]
      .find((a) => VIDEO.test(a.getAttribute('href')));
    const [photoFocus, filmFocus] = text(7).split('/').map((part) => part.trim());
    let slug = slugify(text(8));
    if (slugs.has(slug)) slug = '';
    if (slug) slugs.add(slug);
    const story = {
      img,
      alt: img?.getAttribute('alt') || '',
      width: Number(img?.getAttribute('width')) || 4,
      height: Number(img?.getAttribute('height')) || 3,
      label: text(1),
      title: text(2),
      body: paragraphs(cells[3]),
      date: text(4),
      more: paragraphs(cells[5]),
      video: video?.getAttribute('href') || '',
      focus: photoFocus || '50% 45%',
      filmFocus: filmFocus || photoFocus || '50% 50%',
      slug,
      position,
    };
    if (story.title && img) stories.push(story);
  });
  return { intro, stories };
}

/**
 * Lo que tarda el pase automático en una historia: lo que se tarda en leer todo su texto,
 * el de «Más» incluido (190 palabras por minuto y 4 s para mirar la foto).
 */
function timeFor(story) {
  const words = [story.label, story.title, ...story.body, ...story.more].join(' ').trim().split(/\s+/).length;
  return clamp(Math.round((4 + (words * 60) / 190) * 1000), 8000, 90000);
}

/** Ancho de foto para el lector según la pantalla. */
function readerWidth() {
  const want = window.innerWidth * (window.devicePixelRatio || 1);
  return [750, 1200, 1600].find((w) => w >= want) || 2000;
}

function iconButton(className, viewBox, paths, attrs = {}) {
  const button = el('button', className, { type: 'button', ...attrs });
  button.append(glyph(viewBox, paths));
  return button;
}

function animate(node, keyframes, options) {
  if (REDUCED.matches || !node?.animate) return Promise.resolve();
  return node.animate(keyframes, options).finished.catch(() => {});
}

/**
 * @param {Element} block
 */
export default async function decorate(block) {
  await loadPlaceholders();
  const { intro, stories } = readBlock(block);
  block.replaceChildren();
  // ?debug=nomuro (diagnóstico de RM-001 en iPhone): la sección queda vacía.
  if (!stories.length || debug('nomuro')) return;

  const section = block.closest('.section') || block;
  section.setAttribute('aria-label', t('story-archive'));
  const N = stories.length;
  const yearOf = (i) => stories[i].date || t('story-today');

  /* ─── Marcado ─────────────────────────────────────────── */

  const stage = el('div', 'wall-stage');
  const wall = el('div', 'wall', { tabindex: '-1', role: 'region', 'aria-label': t('wall-label') });
  const world = el('div', 'wall-world');
  wall.append(world);

  // Textos nuevos del muro (portada, índice, botones): de la hoja de placeholders y, si aún
  // no están, los de aquí.
  const EN = pageLanguage() === 'en';
  const say = (key, es, en) => t(key) || (EN ? en : es);

  const scrim = el('div', 'wall-scrim', { 'aria-hidden': 'true' });
  // Portada (de la v5): tarjeta blanca en el centro con el sello, el título y el subtítulo de
  // la fila de entrada. Se va al arrastrar, hacer zoom o tocar el muro; la «i» la vuelve a sacar.
  const introBox = el('div', 'wall-intro wall-cover');
  const years = el('div', 'wall-cover-years');
  years.textContent = say('wall-years', '1902 ✦ 2027', '1902 ✦ 2027');
  introBox.append(years);
  if (intro?.seal) {
    const coverSeal = el('span', 'wall-cover-seal', { 'aria-hidden': 'true' });
    const sealCopy = intro.seal.cloneNode(true);
    coverSeal.append(sealCopy);
    inlineIcon(sealCopy, 'wall-cover-seal-art');
    introBox.append(coverSeal);
  }
  if (intro?.title) {
    const heading = el('h2');
    heading.textContent = intro.title;
    introBox.append(heading);
  }
  (intro?.text || []).forEach((line) => {
    const p = el('p');
    p.textContent = line;
    introBox.append(p);
  });
  const dragHint = el('span', 'wall-cover-drag');
  dragHint.append(glyph('0 0 24 24', ['M12 1v22M1 12h22M8 5l4-4 4 4M8 19l4 4 4-4M5 8l-4 4 4 4M19 8l4 4-4 4']));
  const dragText = el('span');
  dragText.textContent = say('wall-drag', 'Arrastra para explorar', 'Drag to explore');
  dragHint.append(dragText);
  introBox.append(dragHint);

  const bottom = el('div', 'wall-bottom');
  // «i»: muestra u oculta la portada.
  const infoButton = el('button', 'wall-info', {
    type: 'button', 'aria-label': say('wall-info', 'Mostrar u ocultar la introducción', 'Show or hide the introduction'), 'aria-pressed': 'true',
  });
  const infoMark = el('i', '', { 'aria-hidden': 'true' });
  infoMark.textContent = 'i';
  infoButton.append(infoMark);
  const hintText = el('span', 'wall-hint', { 'aria-hidden': 'true' });
  hintText.textContent = t('wall-hint', { count: N });
  // − / + : alejar y acercar.
  const scale = el('div', 'wall-scale');
  const zoomOut = el('button', '', { type: 'button', 'aria-label': say('wall-zoom-out', 'Alejar', 'Zoom out') });
  zoomOut.textContent = '−';
  const zoomIn = el('button', '', { type: 'button', 'aria-label': say('wall-zoom-in', 'Acercar', 'Zoom in') });
  zoomIn.textContent = '+';
  scale.append(zoomOut, zoomIn);
  bottom.append(infoButton, hintText, scale);

  // Índice (arriba a la derecha): todas las historias en una cuadrícula.
  const indexTitle = say('wall-index-title', 'Historias imposibles', 'Impossible stories');
  const listButton = el('button', 'wall-list', { type: 'button', 'aria-label': say('wall-index-label', 'Índice de historias', 'Story index'), 'aria-haspopup': 'dialog' });
  listButton.append(glyph('0 0 20 20', ['M1 1h7v7H1zM12 1h7v7h-7zM1 12h7v7H1zM12 12h7v7h-7z']));
  const listText = el('span');
  listText.textContent = say('wall-index', 'Índice', 'Index');
  listButton.append(listText);
  const panel = el('dialog', 'wall-index', { 'aria-labelledby': 'wall-index-title' });
  const panelClose = el('button', 'wall-index-close', { type: 'button', 'aria-label': t('story-close') || (EN ? 'Close' : 'Cerrar') });
  panelClose.textContent = '×';
  const panelInner = el('div', 'wall-index-inner');
  const panelHeading = el('h2', '', { id: 'wall-index-title' });
  panelHeading.textContent = indexTitle;
  const links = el('div', 'wall-index-links');
  panelInner.append(panelHeading, links);
  panel.append(panelClose, panelInner);

  // Ayuda de zoom: la pinza en táctil, el trackpad con ratón o trackpad. Se rehace si cambia.
  const pinchHint = el('div', 'wall-pinch', { 'aria-hidden': 'true' });
  const paintPinch = () => {
    const text = el('span');
    text.textContent = t(COARSE.matches ? 'wall-pinch' : 'wall-trackpad');
    pinchHint.classList.toggle('is-trackpad', !COARSE.matches);
    pinchHint.replaceChildren(glyph('0 0 24 24', COARSE.matches ? PINCH : TRACKPAD), text);
  };
  paintPinch();
  COARSE.addEventListener('change', paintPinch);

  // Lector
  const reader = el('dialog', 'wall-reader', { 'aria-labelledby': 'wall-reader-title' });
  const movie = el('div', 'reader-movie');
  const frames = el('div', 'reader-frames');
  const screen = el('div', 'reader-screen');
  const shade = el('div', 'reader-shade');
  movie.append(frames, screen, shade);

  const tools = el('div', 'reader-tools');
  const back = el('button', 'reader-back', { type: 'button' });
  back.append(glyph('0 0 32 32', [ICON.line], 'is-back'));
  const backLabel = el('span');
  backLabel.textContent = t('wall-back');
  back.append(backLabel);
  const seal = el('span', 'reader-seal', { 'aria-hidden': 'true' });
  if (intro?.seal) {
    seal.append(intro.seal);
    inlineIcon(intro.seal, 'reader-seal-art');
  }
  const close = iconButton('reader-close', '0 0 24 24', [ICON.cross], { 'aria-label': t('story-close') });
  const toolEnd = el('div', 'reader-tool-end');
  // Compartir (125/scripts/share.js): solo si la hoja de placeholders ya tiene sus textos.
  const sharing = Boolean(t('story-share'));
  toolEnd.append(close);
  tools.append(back, seal, toolEnd);

  const reading = el('div', 'reader-reading', { tabindex: '0' });
  const article = el('article');
  const meta = el('div', 'wall-eyebrow reader-meta');
  const headline = el('h2', 'reader-title', { id: 'wall-reader-title' });
  const copy = el('div', 'reader-copy');
  const extra = el('div', 'reader-extra');
  article.append(meta, headline, copy, extra);
  reading.append(article);
  // Barrita de scroll del texto (solo móvil, en CSS): aparece si el texto no cabe.
  const rail = el('div', 'reader-rail', { 'aria-hidden': 'true' });
  const railThumb = el('i');
  rail.append(railThumb);
  rail.hidden = true;

  const controls = el('nav', 'reader-controls', { 'aria-label': t('story-nav') });
  const count = el('span', 'reader-count', { 'aria-hidden': 'true' });
  const index = el('div', 'reader-index');
  index.style.setProperty('--stories', String(N));
  const actions = el('div', 'reader-actions');
  const prevButton = el('button', '', { type: 'button', 'data-command': 'previous', 'aria-label': t('story-previous') });
  prevButton.append(glyph('0 0 32 32', [ICON.line], 'is-back'));
  const playButton = iconButton('', '0 0 24 24', [
    { d: ICON.pause, className: 'when-playing' },
    { d: ICON.play, className: 'when-paused' },
  ], { 'data-command': 'play' });
  const nextButton = iconButton('', '0 0 32 32', [ICON.line], { 'data-command': 'next', 'aria-label': t('story-next') });
  actions.append(prevButton, playButton, nextButton);
  const hint = el('span', 'reader-hint', { 'aria-hidden': 'true' });
  hint.hidden = true;
  controls.append(count, index, actions, hint);
  const status = el('span', 'visually-hidden', { 'aria-live': 'polite', 'aria-atomic': 'true' });
  reader.append(movie, tools, reading, rail, controls, status);

  // Salidas del muro en los topes: solo hacia secciones que existen y con su nombre en la hoja.
  const exits = [['down', 'comunidad', 'wall-exit-down'], ['up', 'spot', 'wall-exit-up']]
    .filter(([, id, key]) => document.getElementById(id) && t(key))
    .map(([edge, id, key]) => {
      const link = el('a', `wall-exit wall-exit-${edge} journey-link`, { href: `#${id}`, 'aria-label': t(key) });
      link.dataset.edge = edge;
      link.hidden = true;
      link.append(scrollGlyph());
      return link;
    });

  stage.append(wall, scrim, introBox, pinchHint, bottom, listButton, ...exits);
  block.append(stage, reader, panel);

  /* ─── Portada ─────────────────────────────────────────── */

  let coverOn = Boolean(introBox.childElementCount > 2);
  /** Scroll del muro al aparecer la portada (null: el muro está fuera de la pantalla). */
  let coverFrom = null;
  stage.classList.toggle('cover-on', coverOn);
  infoButton.hidden = !coverOn;
  infoButton.setAttribute('aria-pressed', String(coverOn));
  /** La luz que cruza la tarjeta, otra vez (al aparecer). */
  function lightCover() {
    introBox.classList.remove('lit');
    // eslint-disable-next-line no-unused-expressions
    introBox.offsetWidth;
    introBox.classList.add('lit');
  }
  function setCover(on) {
    if (on === coverOn || infoButton.hidden) return;
    coverOn = on;
    stage.classList.toggle('cover-on', on);
    infoButton.setAttribute('aria-pressed', String(on));
    if (on) {
      /* eslint-disable no-use-before-define */
      coverFrom = scrolled();
      setHot(null);
      /* eslint-enable no-use-before-define */
      lightCover();
    }
  }
  const hideCover = () => setCover(false);
  infoButton.addEventListener('click', () => setCover(!coverOn));

  /* ─── Muro ────────────────────────────────────────────── */

  const COLS = Math.max(MIN_COLS, Math.ceil(N / ROWS));
  const WW = COLS * (COLW + GAP);
  const WH = (ROWS / 2) * (TALL + SHORT) + ROWS * GAP;
  // Paso entre historias vecinas: primo con N, para que se repartan por todo el muro.
  const stride = [5, 7, 11, 13, 1].find((s) => N === 1 || gcd(s, N) === 1);
  const cells = [];
  for (let c = 0; c < COLS; c += 1) {
    let y = (c * 311) % WH;
    for (let k = 0; k < ROWS; k += 1) {
      const h = (c + k) % 2 ? TALL : SHORT;
      cells.push({
        x: c * (COLW + GAP) + GAP / 2, y, w: COLW, h, s: ((c * ROWS + k) * stride) % N,
      });
      y = (y + h + GAP) % WH;
    }
  }

  const thumbs = stories.map((story) => mediaUrl(story.img, 'webply', 750));
  const tiles = [];
  // Una sola ficha accesible por historia (RM-024): la primera del muro central. Las demás son
  // copias visuales (el muro tiene más celdas que historias y se repite alrededor): se pueden
  // pulsar, pero quedan fuera del Tab y del árbol de accesibilidad.
  const reachable = [];
  // En el teléfono (memoria, RM-001) solo se crean las copias que la cámara puede llegar a
  // enseñar: lo que cabe a cada lado del muro central con el zoom mínimo (0.26), más una
  // columna de margen. A lo ancho se cuenta con la pantalla en vertical: en horizontal el
  // teléfono tapa el muro con «Gira el móvil» (turn-guard.js), así que solo se recorta si esa
  // pantalla existe (su texto está en los placeholders).
  const screenMin = Math.min(window.screen.width, window.screen.height);
  const screenMax = Math.max(window.screen.width, window.screen.height);
  const phone = COARSE.matches && screenMin > 0 && screenMin <= 500
    && Boolean(t('turn-upright') && document.querySelector('main .film'));
  const reachX = screenMin / (2 * 0.26) + COLW + 60;
  const reachY = screenMax / (2 * 0.26) + COLW + 60;
  const needed = (cell, dx, dy) => {
    if (!phone || (!dx && !dy)) return true;
    const x = cell.x + dx * WW;
    const y = cell.y + dy * WH;
    return x + cell.w > -reachX && x < WW + reachX && y + cell.h > -reachY && y < WH + reachY;
  };
  for (let dx = -1; dx <= 1; dx += 1) {
    for (let dy = -1; dy <= 1; dy += 1) {
      cells.forEach((cell, ci) => {
        if (!needed(cell, dx, dy)) return;
        const story = stories[cell.s];
        const base = !dx && !dy;
        const tile = el('button', 'wall-tile', { type: 'button', 'data-story': String(cell.s) });
        tile.style.cssText = `left:${cell.x + dx * WW}px;top:${cell.y + dy * WH}px;width:${cell.w}px;height:${cell.h}px`;
        if (base && !reachable[cell.s]) {
          tile.setAttribute('aria-label', `${yearOf(cell.s)} · ${story.title}. ${t('wall-open')}`);
          reachable[cell.s] = tile;
        } else {
          tile.tabIndex = -1;
          tile.setAttribute('aria-hidden', 'true');
        }
        // Sin src hasta que el muro se acerca (loadThumbs): 12 URL para todas las copias.
        const img = el('img', '', { alt: '', decoding: 'async', draggable: 'false' });
        img.dataset.src = thumbs[cell.s];
        img.style.objectPosition = story.focus;
        const cap = el('span', 'tile-cap');
        const eyebrow = el('span', 'wall-eyebrow');
        const year = el('b');
        year.textContent = yearOf(cell.s);
        const label = el('span');
        label.textContent = story.label;
        eyebrow.append(year, el('i'), label);
        const head = el('span', 'tile-head');
        head.textContent = keepShortWords(story.title);
        cap.append(eyebrow, head);
        tile.append(img, el('span', 'tile-mask'), cap);
        tile.cell = cell;
        tile.offset = { x: dx * WW, y: dy * WH };
        tile.ci = ci;
        tile.ox = dx;
        tile.oy = dy;
        world.append(tile);
        tiles.push(tile);
      });
    }
  }
  // Las accesibles, primeras y en el orden de las historias: el Tab las recorre de la 1 a la N.
  world.prepend(...reachable.filter(Boolean));

  const par = { x: 0, y: 0 };
  const aim = { x: 0, y: 0 };
  const cam = { x: 0, y: 0 };
  let hot = null;
  let VW = 1;
  let VH = 1;
  let z = 0.5;
  let minZ = 0.3;
  let maxZ = 1.7;
  let baseZ = 1;
  let vx = 0;
  let vy = 0;
  let tz = null;
  let tc = null;
  let raf = 0;
  let prev = 0;
  let suppress = 0;
  /** El último gesto en el muro fue un arrastre: su clic no abre la ficha. */
  let dragged = false;
  let travel = 0;
  let lastScroll = 0;
  let started = false;
  let sized = false;
  let keyboard = false;
  let drag = null;
  let pinch = null;
  let instantTimer = 0;
  let hold = null;
  let holdTimer = 0;
  const points = new Map();

  /* eslint-disable no-use-before-define */
  const local = (x, y) => {
    const box = wall.getBoundingClientRect();
    return { x: x - box.left, y: y - box.top };
  };

  /** Lo recorrido por el scroll dentro de la sección fija, de 0 a travel. */
  const scrolled = () => clamp(-block.getBoundingClientRect().top, 0, travel);

  function apply() {
    // Al dar la vuelta, la cámara salta una vuelta entera: la expansión pasa a la copia que
    // queda en el mismo sitio de la pantalla, sin cortes.
    const sx = Math.floor(cam.x / WW);
    const sy = Math.floor(cam.y / WH);
    cam.x -= sx * WW;
    cam.y -= sy * WH;
    if (sx || sy) shiftShows(sx, sy);
    world.style.transform = `translate3d(${VW / 2 - (cam.x + par.x) * z}px,${VH / 2 - (cam.y + par.y) * z}px,0) scale(${z})`;
    const far = z < baseZ * 0.55;
    if (far !== wall.classList.contains('far')) {
      // El cambio de brillo de las 144 fotos va sin transición: animarlo a la vez en todas
      // repintaba el muro en cada fotograma del zoom.
      wall.classList.add('instant');
      clearTimeout(instantTimer);
      instantTimer = setTimeout(() => wall.classList.remove('instant'), 80);
    }
    wall.classList.toggle('far', far);
    if (hot && far) setHot(null);
    pick();
  }

  /** El zoom al aparecer, dentro de los topes de esta pantalla. */
  const startZ = () => clamp(baseZ * START_ZOOM, minZ, maxZ);

  function measure() {
    // Mientras la sección carga está oculta: sin tamaño no hay nada que medir.
    if (!wall.clientWidth || !wall.clientHeight) return;
    VW = wall.clientWidth;
    VH = wall.clientHeight;
    minZ = Math.max(0.26, (VW / (2 * WW)) * 1.04, (VH / (2 * WH)) * 1.04);
    baseZ = VW < 700 ? clamp((VW * 0.6) / COLW, 0.45, 1) : clamp((VW * 0.215) / COLW, 0.5, 1);
    maxZ = Math.max(baseZ * 1.6, 1.4);
    travel = Math.round(WH * baseZ * WALL_TRAVEL);
    block.style.setProperty('--wall-travel', `${travel}px`);
    lastScroll = scrolled();
    if (!sized) {
      // Primera medida: la primera historia en el centro, alejada para el acercamiento inicial.
      sized = true;
      z = REDUCED.matches || started ? startZ() : Math.max(minZ, baseZ * 0.5);
      centerOn(cells.find((c) => c.s === 0), true);
      return;
    }
    z = clamp(z, minZ, maxZ);
    apply();
  }

  let thumbsLoaded = false;
  function loadThumbs() {
    if (thumbsLoaded) return;
    thumbsLoaded = true;
    tiles.forEach((tile) => {
      const img = tile.querySelector('img');
      img.src = img.dataset.src;
    });
  }

  function zoomAt(px, py, nz) {
    const wx = cam.x + par.x + (px - VW / 2) / z;
    const wy = cam.y + par.y + (py - VH / 2) / z;
    z = clamp(nz, minZ, maxZ);
    cam.x = wx - par.x - (px - VW / 2) / z;
    cam.y = wy - par.y - (py - VH / 2) / z;
    apply();
  }

  function wake() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function centerOn(cell, instant) {
    const x = cell.x + cell.w / 2 - par.x;
    const y = cell.y + cell.h / 2 - par.y;
    if (instant || REDUCED.matches) {
      cam.x = x;
      cam.y = y;
      tc = null;
      apply();
    } else {
      tc = { x, y };
      vx = 0;
      vy = 0;
      wake();
    }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(48, prev ? now - prev : 16);
    prev = now;
    let more = false;
    if (!drag && (Math.abs(vx) > 0.01 || Math.abs(vy) > 0.01)) {
      cam.x -= (vx * dt) / z;
      cam.y -= (vy * dt) / z;
      const f = 0.935 ** (dt / 16);
      vx *= f;
      vy *= f;
      more = true;
    }
    if (tc) {
      const k = 1 - Math.exp(-dt / 120);
      const dx = near(tc.x, cam.x, WW);
      const dy = near(tc.y, cam.y, WH);
      if (Math.hypot(dx, dy) < 0.5) {
        cam.x = tc.x;
        cam.y = tc.y;
        tc = null;
      } else {
        cam.x += dx * k;
        cam.y += dy * k;
        more = true;
      }
    }
    if (tz) {
      const k = 1 - Math.exp(-dt / 110);
      if (Math.abs(tz.z - z) < 0.002) {
        zoomAt(tz.px, tz.py, tz.z);
        tz = null;
      } else {
        zoomAt(tz.px, tz.py, z + (tz.z - z) * k);
        more = true;
      }
    }
    const pk = 1 - Math.exp(-dt / 420);
    const ax = (aim.x * VW * 0.34) / z;
    const ay = (aim.y * VH * 0.34) / z;
    if (Math.hypot(ax - par.x, ay - par.y) > 0.3) {
      par.x += (ax - par.x) * pk;
      par.y += (ay - par.y) * pk;
      more = true;
    }
    apply();
    if (stepShows(now, dt)) more = true;
    if (more) wake();
    else prev = 0;
  }

  function zoomBy(factor, px = VW / 2, py = VH / 2) {
    const target = clamp((tz ? tz.z : z) * factor, minZ, maxZ);
    if (REDUCED.matches) {
      tz = null;
      zoomAt(px, py, target);
    } else {
      tz = { z: target, px, py };
      wake();
    }
  }

  // Llegada por un enlace al muro (menú): la portada, puesta, y el scroll automático no la quita.
  // Termina con el primer gesto del usuario; desde ahí vuelve a contar lo recorrido.
  let arriving = false;
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((type) => {
    window.addEventListener(type, () => {
      if (!arriving) return;
      arriving = false;
      if (coverFrom !== null) coverFrom = scrolled();
    }, { capture: true, passive: true });
  });
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || !section.id || link.hash !== `#${section.id}`) return;
    arriving = true;
    setCover(true);
  }, true);

  // Scroll vertical de la página → muro, mientras la sección está fija (sticky).
  window.addEventListener('scroll', () => {
    const now = scrolled();
    const delta = now - lastScroll;
    lastScroll = now;
    if (!delta || reader.open) return;
    // La portada se queda al llegar al muro; se va al recorrerlo un poco con el scroll, hacia
    // arriba o hacia abajo, desde donde apareció.
    if (coverOn && coverFrom !== null && !arriving
      && Math.abs(now - coverFrom) > Math.min(160, travel * 0.2)) hideCover();
    tc = null;
    cam.y += delta / z;
    wake();
  }, { passive: true });

  // Un deslizamiento que empieza dentro del muro no sale de él por inercia (el scroll por pasos
  // del navegador lo llevaba a la Comunidad y lo devolvía): al llegar a un tope se corta la
  // inercia y se queda ahí. Para salir hace falta otro deslizamiento, como con la rueda.
  let flingInside = false;
  let flingTimer = 0;
  const wallRange = () => {
    const a = window.scrollY + block.getBoundingClientRect().top;
    return [a, a + travel];
  };
  window.addEventListener('touchstart', (e) => {
    clearTimeout(flingTimer);
    const [a, b] = wallRange();
    const y = window.scrollY;
    // Solo los toques en el propio muro: los del menú, que va por encima, no son deslizamientos.
    flingInside = block.contains(e.target) && travel > 0 && y > a + 2 && y < b - 2 && !reader.open;
  }, { passive: true });
  window.addEventListener('scroll', () => {
    if (!flingInside) return;
    clearTimeout(flingTimer);
    flingTimer = setTimeout(() => { flingInside = false; }, 260);
    const [a, b] = wallRange();
    const y = window.scrollY;
    if (y <= b + 1 && y >= a - 1) return;
    flingInside = false;
    const root = document.documentElement;
    root.classList.add('wall-hold');
    window.scrollTo({ top: y > b ? b : a, behavior: 'instant' });
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('wall-hold')));
  }, { passive: true });

  // Flecha de salida: aparece al llegar a un tope desde dentro del muro (en el sentido del
  // scroll) y se va al separarse de ese tope o al dejar de estar fijo.
  let exitEdge = '';
  let exitScroll = 0;
  function paintExit() {
    const { top } = block.getBoundingClientRect();
    const now = scrolled();
    const delta = now - exitScroll;
    exitScroll = now;
    const atEnd = now >= travel - 2;
    const atStart = now <= 2;
    let edge = exitEdge;
    if (top > 2 || top < -travel - 2 || reader.open) edge = '';
    else if (delta > 0 && atEnd) edge = 'down';
    else if (delta < 0 && atStart) edge = 'up';
    else if (!(edge === 'down' && atEnd) && !(edge === 'up' && atStart)) edge = '';
    if (edge === exitEdge) return;
    exitEdge = edge;
    exits.forEach((link) => { link.hidden = link.dataset.edge !== edge; });
  }
  if (exits.length) window.addEventListener('scroll', paintExit, { passive: true });
  exits.forEach((link) => link.addEventListener('click', () => {
    // El foco sigue al destino (como en el menú): la sección que lo contiene.
    const destination = document.getElementById(link.hash.slice(1))?.closest('main > .section');
    if (!destination) return;
    if (!destination.hasAttribute('tabindex')) destination.setAttribute('tabindex', '-1');
    destination.focus({ preventScroll: true, focusVisible: false });
  }));

  // Parallax suave con el ratón, y la protagonista bajo el cursor.
  wall.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reader.open) return;
    // El navegador repite la posición cuando el muro se mueve bajo el ratón quieto: eso no es
    // mover el ratón (no le quita la protagonista al teclado).
    const still = mouseAt && mouseAt.x === e.clientX && mouseAt.y === e.clientY;
    mouseAt = { x: e.clientX, y: e.clientY };
    if (still && !pointer) return;
    pointer = mouseAt;
    pick();
    if (REDUCED.matches) return;
    const p = local(e.clientX, e.clientY);
    aim.x = clamp((p.x / VW - 0.5) * 2, -1, 1);
    aim.y = clamp((p.y / VH - 0.5) * 2, -1, 1);
    wake();
  });
  // Con el lector encima, el parallax se queda como estaba: al cerrar se ve el muro igual (RM-030).
  // El pointerleave del dedo (al levantarlo) no cuenta: en táctil manda el centro.
  wall.addEventListener('pointerleave', (e) => {
    if (e.pointerType !== 'mouse') return;
    pointer = null;
    if (HOVER.matches) setHot(null);
    if (reader.open || transition) return;
    aim.x = 0;
    aim.y = 0;
    wake();
  });

  /* ─── Protagonista: expansión con redistribución local ─── */
  // Todo sale de la retícula base (celda + copia), en unidades del muro: no depende del zoom,
  // no se acumula y al soltar vuelve exactamente a la composición original. Solo se tocan la
  // protagonista y sus vecinas (left/top/width/height; la foto, object-fit: cover, se recorta y
  // no se deforma), y solo mientras dura la transición.
  const tileAt = new Map(tiles.map((tile) => [`${tile.ci},${tile.ox},${tile.oy}`, tile]));
  const PITCH = COLW + GAP;
  const baseRect = (tile) => ({
    x: tile.cell.x + tile.offset.x, y: tile.cell.y + tile.offset.y, w: tile.cell.w, h: tile.cell.h,
  });
  const column = (x) => tiles.filter((tile) => Math.abs(baseRect(tile).x - x) < 1);
  const crosses = (r, lo, hi) => r.y < hi && r.y + r.h > lo;

  /** Lo que se mueve cada borde (izquierdo, arriba, derecho, abajo) con la protagonista entera. */
  function spread(active) {
    const a = baseRect(active);
    const dx = (a.w * GROW) / 2;
    const dy = (a.h * GROW) / 2;
    const ex = dx * (1 - NEAR_SHARE);
    const ey = dy * (1 - NEAR_SHARE);
    const moves = new Map();
    const add = (tile, l, top, r, b) => {
      const m = moves.get(tile) || {
        l: 0, t: 0, r: 0, b: 0,
      };
      m.l += l;
      m.t += top;
      m.r += r;
      m.b += b;
      moves.set(tile, m);
    };
    add(active, -dx, -dy, dx, dy);
    // Misma columna: la de arriba sube su borde inferior y se desplaza un poco; la siguiente
    // recoge ese poco. Igual hacia abajo.
    const own = column(a.x).filter((tile) => tile !== active);
    const above = own.filter((tile) => baseRect(tile).y + tile.cell.h <= a.y + 1)
      .sort((p, q) => baseRect(q).y - baseRect(p).y);
    const below = own.filter((tile) => baseRect(tile).y >= a.y + a.h - 1)
      .sort((p, q) => baseRect(p).y - baseRect(q).y);
    if (above[0]) add(above[0], 0, -ey, 0, -dy);
    if (above[1]) add(above[1], 0, 0, 0, -ey);
    if (below[0]) add(below[0], 0, dy, 0, ey);
    if (below[1]) add(below[1], 0, ey, 0, 0);
    // Columnas de al lado: las que quedan a su altura (con el hueco, también las diagonales)
    // retiran el borde que da a ella; las de la columna siguiente que quedan a su altura, el resto.
    [-1, 1].forEach((side) => {
      const ring = column(a.x + side * PITCH)
        .filter((tile) => crosses(baseRect(tile), a.y - dy - GAP, a.y + a.h + dy + GAP));
      ring.forEach((tile) => {
        if (side < 0) add(tile, -ex, 0, -dx, 0);
        else add(tile, dx, 0, ex, 0);
      });
      column(a.x + 2 * side * PITCH)
        .filter((tile) => ring.some((near1) => {
          const r = baseRect(near1);
          return crosses(baseRect(tile), r.y - GAP, r.y + r.h + GAP);
        }))
        .forEach((tile) => {
          if (side < 0) add(tile, 0, 0, -ex, 0);
          else add(tile, ex, 0, 0, 0);
        });
    });
    return moves;
  }

  // Transiciones en curso: la que crece y las que se contraen (cada una con su peso p).
  const shows = [];
  const shaped = new Set();
  /** Intensidad en táctil: baja con el desplazamiento rápido y se recupera al frenar. */
  let vigor = 1;
  let speed = 0;
  let lastLook = null;
  let pointer = null;
  let mouseAt = null;
  let inSight = false;

  function place(tile, m) {
    const r = baseRect(tile);
    Object.assign(tile.style, {
      left: `${r.x + m.l}px`,
      top: `${r.y + m.t}px`,
      width: `${r.w + m.r - m.l}px`,
      height: `${r.h + m.b - m.t}px`,
    });
  }

  function paintShows() {
    // Dos a la vez (la que se va y la que llega): entre las dos nunca más de una expansión
    // entera, para que el hueco entre fichas no se gaste dos veces.
    const total = shows.reduce((sum, show) => sum + show.p, 0);
    const k = (total > 1 ? 1 / total : 1) * vigor;
    const sums = new Map();
    shows.forEach((show) => show.moves.forEach((m, tile) => {
      const w = show.p * k;
      const acc = sums.get(tile) || {
        l: 0, t: 0, r: 0, b: 0,
      };
      acc.l += m.l * w;
      acc.t += m.t * w;
      acc.r += m.r * w;
      acc.b += m.b * w;
      sums.set(tile, acc);
    }));
    shaped.forEach((tile) => {
      if (sums.has(tile)) return;
      place(tile, {
        l: 0, t: 0, r: 0, b: 0,
      });
      shaped.delete(tile);
    });
    sums.forEach((m, tile) => {
      place(tile, m);
      shaped.add(tile);
    });
  }

  function fade(tile, to) {
    let show = shows.find((item) => item.tile === tile);
    if (!show) {
      show = { tile, moves: spread(tile), p: 0 };
      shows.push(show);
    }
    if (REDUCED.matches) show.p = to;
    Object.assign(show, {
      from: show.p, to, t0: performance.now(), dur: to ? GROW_MS : SHRINK_MS,
    });
    wake();
  }

  /** Un fotograma de las transiciones; true si hay que seguir. */
  function stepShows(now, dt) {
    // Durante la pinza la expansión se queda como está: cambiar la forma de las fichas en cada
    // fotograma del zoom (layout y pintado del muro) lo hacía ir a tirones en el móvil.
    if (pinch) return false;
    let more = false;
    if (!HOVER.matches) {
      // La velocidad se mide en apply(); sin movimiento, se apaga sola.
      speed *= Math.exp(-dt / 110);
      const aimVigor = speed < 0.6 ? 1 : clamp(1 - (speed - 0.6) / 2.2, 0.35, 1);
      const next = vigor + (aimVigor - vigor) * (1 - Math.exp(-dt / 150));
      if (Math.abs(next - vigor) > 0.002 || speed > 0.05) more = true;
      vigor = Math.abs(aimVigor - next) < 0.002 ? aimVigor : next;
    } else vigor = 1;
    if (!shows.length && !shaped.size) return more;
    shows.forEach((show) => {
      const k = show.dur ? clamp((now - show.t0) / show.dur, 0, 1) : 1;
      show.p = show.from + (show.to - show.from) * EASE(k);
      if (k < 1) more = true;
    });
    for (let i = shows.length - 1; i >= 0; i -= 1) {
      if (!shows[i].to && shows[i].p <= 0.0005) shows.splice(i, 1);
    }
    paintShows();
    return more;
  }

  /** La protagonista (null: ninguna). La anterior se contrae mientras la nueva crece. */
  function setHot(tile) {
    if (hot === tile) return;
    if (hot) {
      hot.classList.remove('hot');
      fade(hot, 0);
    }
    hot = tile;
    if (tile) {
      tile.classList.add('hot');
      fade(tile, 1);
    }
  }

  /** Sin transición: todo a su sitio (al abrir el lector o salir del muro). */
  function settle() {
    if (hot) hot.classList.remove('hot');
    hot = null;
    shows.length = 0;
    paintShows();
  }

  /** La cámara ha dado la vuelta: cada transición pasa a la copia que ocupa su sitio. */
  function shiftShows(sx, sy) {
    const twin = (tile) => tileAt.get(`${tile.ci},${tile.ox - sx},${tile.oy - sy}`);
    if (hot) {
      hot.classList.remove('hot');
      hot = twin(hot) || null;
      if (hot) hot.classList.add('hot');
    }
    for (let i = shows.length - 1; i >= 0; i -= 1) {
      const show = shows[i];
      const tile = twin(show.tile);
      if (!tile) shows.splice(i, 1);
      else {
        show.tile = tile;
        show.moves = new Map([...show.moves].map(([key, m]) => [twin(key), m])
          .filter(([key]) => key));
      }
    }
    paintShows();
  }

  /** Dentro de un rectángulo del muro, ampliado en m por cada lado. */
  const within = (x, y, r, mx = 0, my = mx) => x >= r.x - mx && x <= r.x + r.w + mx
    && y >= r.y - my && y <= r.y + r.h + my;

  /** Elige la protagonista: bajo el cursor (hover) o la más cercana al centro (táctil). */
  function pick() {
    if (reader.open || transition || pinch || wall.classList.contains('far')) return;
    if (coverOn) {
      if (hot) setHot(null);
      return;
    }
    if (HOVER.matches) {
      if (!pointer || drag?.moved || hold) return;
      const p = local(pointer.x, pointer.y);
      const wx = cam.x + par.x + (p.x - VW / 2) / z;
      const wy = cam.y + par.y + (p.y - VH / 2) / z;
      // Mientras el cursor siga dentro de la protagonista ampliada, no cambia: su propio
      // crecimiento no dispara otro hover.
      if (hot) {
        const r = baseRect(hot);
        if (within(wx, wy, r, (r.w * GROW) / 2, (r.h * GROW) / 2)) return;
      }
      setHot(tiles.find((tile) => within(wx, wy, baseRect(tile))) || null);
      return;
    }
    // Táctil: la ficha cuyo centro (sin expandir) está más cerca del centro de la pantalla.
    const now = performance.now();
    if (lastLook) {
      const moved = Math.hypot(near(cam.x, lastLook.x, WW), near(cam.y, lastLook.y, WH)) * z;
      const dt = Math.max(8, now - lastLook.t);
      speed = Math.max(speed, moved / dt);
    }
    lastLook = { x: cam.x, y: cam.y, t: now };
    if (REDUCED.matches || pinch || hold || !inSight) {
      if (hot && (pinch || hold)) setHot(null);
      return;
    }
    const cx = cam.x + par.x;
    const cy = cam.y + par.y;
    const gap = (cell) => z * Math.hypot(
      near(cell.x + cell.w / 2, cx, WW),
      near(cell.y + cell.h / 2, cy, WH),
    );
    let best = 0;
    cells.forEach((cell, ci) => { if (gap(cell) < gap(cells[best])) best = ci; });
    if (hot && (hot.ci === best || gap(cells[best]) > gap(hot.cell) - PICK_MARGIN)) return;
    const cell = cells[best];
    const ox = clamp(Math.round((cx - cell.x - cell.w / 2) / WW), -1, 1);
    const oy = clamp(Math.round((cy - cell.y - cell.h / 2) / WH), -1, 1);
    setHot(tileAt.get(`${best},${ox},${oy}`) || null);
  }
  HOVER.addEventListener?.('change', () => settle());
  new IntersectionObserver(([entry]) => {
    inSight = entry.isIntersecting;
    if (!inSight) settle();
    else wake();
  }, { threshold: 0.3 }).observe(stage);

  // Arrastre (con inercia), pellizco y pulsación larga.
  wall.addEventListener('contextmenu', (e) => { if (hold || drag) e.preventDefault(); });
  // Las copias visuales no toman el foco al pulsarlas: está fuera del Tab y del lector de pantalla.
  wall.addEventListener('mousedown', (e) => {
    if (e.target.closest('.wall-tile')?.tabIndex < 0) e.preventDefault();
  });
  wall.addEventListener('pointerdown', (e) => {
    if (reader.open || (e.pointerType === 'mouse' && e.button !== 0)) return;
    dragged = false;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    vx = 0;
    vy = 0;
    tz = null;
    tc = null;
    clearTimeout(holdTimer);
    if (points.size === 1) {
      drag = {
        id: e.pointerId,
        touch: e.pointerType !== 'mouse',
        x: e.clientX,
        y: e.clientY,
        lx: e.clientX,
        ly: e.clientY,
        t: performance.now(),
        moved: false,
      };
      holdTimer = setTimeout(() => {
        if (!drag || drag.moved || pinch || reader.open) return;
        hold = { z };
        setHot(null);
        wall.classList.add('holding');
        const p = local(drag.x, drag.y);
        zoomBy(1 / 1.7, p.x, p.y);
      }, 380);
    } else if (points.size === 2) {
      const [a, b] = [...points.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z };
      hideCover();
      if (drag) drag.moved = true;
      suppress = performance.now() + 400;
    }
  });

  window.addEventListener('pointermove', (e) => {
    const point = points.get(e.pointerId);
    if (!point) return;
    point.x = e.clientX;
    point.y = e.clientY;
    if (pinch && points.size >= 2) {
      const [a, b] = [...points.values()];
      const p = local((a.x + b.x) / 2, (a.y + b.y) / 2);
      zoomAt(p.x, p.y, (pinch.z * Math.hypot(a.x - b.x, a.y - b.y)) / pinch.d);
      return;
    }
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) {
      drag.moved = true;
      clearTimeout(holdTimer);
      if (!drag.touch) setHot(null);
      wall.classList.add('dragging');
      try { wall.setPointerCapture(e.pointerId); } catch { /* el puntero ya no está */ }
    }
    if (!drag.moved) return;
    // En táctil, el gesto vertical es scroll: la portada se va con lo recorrido, no aquí.
    if (!drag.touch || Math.abs(e.clientX - drag.x) > Math.abs(e.clientY - drag.y)) hideCover();
    const now = performance.now();
    const dt = Math.max(8, now - drag.t);
    const dx = e.clientX - drag.lx;
    // En táctil el eje vertical es del scroll de la página.
    const dy = drag.touch ? 0 : e.clientY - drag.ly;
    cam.x -= dx / z;
    cam.y -= dy / z;
    apply();
    vx = 0.75 * (dx / dt) + 0.25 * vx;
    vy = 0.75 * (dy / dt) + 0.25 * vy;
    drag.lx = e.clientX;
    drag.ly = e.clientY;
    drag.t = now;
  });

  function release(e) {
    if (!points.has(e.pointerId)) return;
    points.delete(e.pointerId);
    if (points.size < 2 && pinch) {
      pinch = null;
      wake();
    }
    clearTimeout(holdTimer);
    if (hold && !points.size) {
      suppress = performance.now() + 350;
      const p = local(e.clientX, e.clientY);
      tz = REDUCED.matches ? null : { z: hold.z, px: p.x, py: p.y };
      if (REDUCED.matches) zoomAt(p.x, p.y, hold.z);
      hold = null;
      wall.classList.remove('holding');
      wake();
    }
    if (drag && e.pointerId === drag.id) {
      const done = drag;
      drag = null;
      wall.classList.remove('dragging');
      if (done.moved) {
        dragged = true;
        suppress = performance.now() + 300;
        if (performance.now() - done.t > 90 || REDUCED.matches) {
          vx = 0;
          vy = 0;
        }
        vx = clamp(vx, -3, 3);
        vy = clamp(vy, -3, 3);
        wake();
      }
    }
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  // Soltar un arrastre sobre una ficha no la abre (RM-027), tarde lo que tarde el clic; el clic
  // del teclado (Intro, Espacio; detail 0) siempre abre.
  wall.addEventListener('click', (e) => {
    const tile = e.target.closest('.wall-tile');
    const afterDrag = e.detail > 0 && (dragged || performance.now() < suppress);
    dragged = false;
    if (afterDrag || reader.open) return;
    // Con la portada delante, el toque solo la quita (no abre la ficha que hay debajo).
    if (coverOn) {
      hideCover();
      return;
    }
    if (!tile) return;
    openStory(Number(tile.dataset.story), tile, true);
  });

  // Rueda: la vertical es scroll de la página; Ctrl/⌘ (y el pellizco del trackpad) es zoom;
  // la horizontal del trackpad mueve el muro.
  wall.addEventListener('wheel', (e) => {
    if (reader.open) return;
    const k = [1, 16, VH][e.deltaMode] || 1;
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      hideCover();
      tz = null;
      tc = null;
      const p = local(e.clientX, e.clientY);
      zoomAt(p.x, p.y, z * Math.exp(-e.deltaY * k * 0.01));
    } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      e.preventDefault();
      hideCover();
      tc = null;
      vx = 0;
      cam.x += (e.deltaX * k) / z;
      apply();
    }
  }, { passive: false });

  document.addEventListener('keydown', () => { keyboard = true; }, true);
  document.addEventListener('pointerdown', () => { keyboard = false; }, true);
  // El foco que devuelve el lector al cerrar no mueve el muro (RM-030): solo el Tab lo centra.
  let restoring = false;
  wall.addEventListener('focusin', (e) => {
    const tile = e.target.closest('.wall-tile');
    if (tile && keyboard && !reader.open) hideCover();
    if (tile && keyboard && !reader.open && !restoring) centerOn(tile.cell, false);
    // Con teclado, la ficha con foco es la protagonista (como el hover); el ratón quieto no se
    // la quita hasta que se mueva.
    if (tile && keyboard && !reader.open && !wall.classList.contains('far')) {
      pointer = null;
      setHot(tile);
    }
  });
  wall.addEventListener('focusout', (e) => {
    if (keyboard && e.target === hot && !wall.contains(e.relatedTarget)) setHot(null);
  });

  /**
   * La ficha pasa a ser la accesible de su historia: cambia su sitio en el orden del Tab y sus
   * atributos con la que lo era. Así el foco vuelve a la tarjeta de origen aunque fuera una copia.
   */
  function promote(tile) {
    const i = Number(tile.dataset.story);
    const old = reachable[i];
    if (!old || old === tile) return;
    const mark = document.createComment('');
    tile.replaceWith(mark);
    old.replaceWith(tile);
    mark.replaceWith(old);
    tile.setAttribute('aria-label', old.getAttribute('aria-label'));
    tile.removeAttribute('aria-hidden');
    tile.tabIndex = 0;
    old.removeAttribute('aria-label');
    old.setAttribute('aria-hidden', 'true');
    old.tabIndex = -1;
    reachable[i] = tile;
  }
  stage.addEventListener('keydown', (e) => {
    if (reader.open || e.altKey || e.ctrlKey || e.metaKey || !wall.contains(e.target)) return;
    if (['+', '=', '-', '_'].includes(e.key) || e.key.startsWith('Arrow')) hideCover();
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      zoomBy(1.4);
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      zoomBy(1 / 1.4);
    } else if (e.key.startsWith('Arrow') && !e.target.closest('.wall-tile')) {
      e.preventDefault();
      const s = 260 / z;
      const [ax, ay] = {
        ArrowRight: [s, 0], ArrowLeft: [-s, 0], ArrowDown: [0, s], ArrowUp: [0, -s],
      }[e.key] || [0, 0];
      centerOn({
        x: cam.x + par.x + ax, y: cam.y + par.y + ay, w: 0, h: 0,
      }, false);
    }
  });

  /* ─── Botones − / + e índice ──────────────────────────── */

  zoomIn.addEventListener('click', () => {
    hideCover();
    zoomBy(1.4);
  });
  zoomOut.addEventListener('click', () => {
    hideCover();
    zoomBy(1 / 1.4);
  });

  stories.forEach((story, i) => {
    const item = el('button', 'wall-index-item', { type: 'button', 'aria-label': `${yearOf(i)} · ${story.title}` });
    const img = el('img', '', {
      alt: '', loading: 'lazy', decoding: 'async', draggable: 'false',
    });
    img.dataset.src = thumbs[i];
    img.style.objectPosition = story.focus;
    const cap = el('span', 'wall-index-cap', { 'aria-hidden': 'true' });
    const date = el('small');
    date.textContent = yearOf(i);
    const name = el('span');
    name.textContent = story.label || story.title;
    cap.append(date, name);
    item.append(img, cap);
    item.addEventListener('click', () => {
      panel.close();
      hideCover();
      loadThumbs();
      if (Math.abs(z - startZ()) > 0.001) zoomAt(VW / 2, VH / 2, startZ());
      centerOn(cells.find((c) => c.s === i), true);
      // eslint-disable-next-line no-use-before-define
      openStory(i, nearestTile(i), true);
    });
    links.append(item);
  });
  listButton.addEventListener('click', () => {
    if (reader.open) return;
    links.querySelectorAll('img[data-src]').forEach((img) => {
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
    });
    document.documentElement.classList.add('wall-index-open');
    panel.showModal();
    panel.scrollTop = 0;
  });
  panelClose.addEventListener('click', () => panel.close());
  panel.addEventListener('close', () => {
    document.documentElement.classList.remove('wall-index-open');
  });

  /* ─── Lector ──────────────────────────────────────────── */

  let still = null;
  let inView = -1;
  let pos = 0;
  let transition = false;
  let sourceCard = null;
  let paused = REDUCED.matches;
  let preview = -1;
  let elapsed = 0;
  let duration = 1;
  let last = null;
  let tick = 0;
  let epoch = 0;
  let timeout = 0;
  let player = null;

  // Tab en el lector abierto con ratón o dedo: vuelve a verse el foco (ver openStory).
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') reader.classList.remove('pointer-opened');
  }, true);

  const shareUi = createShare({
    label: t('story-share'),
    buttonClass: 'reader-share',
    data: () => {
      if (inView < 0) return null;
      const { title, slug } = stories[inView];
      // Enlace de la historia: la página, sin parámetros, con el ancla de la historia.
      const url = `${window.location.origin}${window.location.pathname}${slug ? `#${slug}` : ''}`;
      return { title, text: t('story-share-text', { title }), url };
    },
  });
  if (sharing) toolEnd.prepend(shareUi.root);
  const segments = [];
  const fills = [];

  stories.forEach((story, i) => {
    const segment = el('button', '', { type: 'button', 'aria-label': `${i + 1}. ${yearOf(i)} · ${story.title}` });
    const bar = el('span', 'reader-fill');
    segment.append(bar);
    index.append(segment);
    segments.push(segment);
    fills.push(bar);
    segment.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') showHint(i); });
    segment.addEventListener('pointerleave', () => {
      if (preview === i && !(keyboard && document.activeElement === segment)) showHint(-1);
    });
    segment.addEventListener('focus', () => { if (keyboard) showHint(i); });
    segment.addEventListener('blur', () => { if (preview === i) showHint(-1); });
    segment.addEventListener('click', () => go(i, i > pos ? 1 : -1, true));
  });

  function showHint(i) {
    preview = i;
    if (i < 0) hint.hidden = true;
    else {
      hint.textContent = `${yearOf(i)} · ${stories[i].title}`;
      hint.hidden = false;
      const box = controls.getBoundingClientRect();
      const r = segments[i].getBoundingClientRect();
      hint.style.left = `${clamp(r.left - box.left + (r.width - hint.offsetWidth) / 2, 0, box.width - hint.offsetWidth)}px`;
    }
    sync();
  }

  const paragraphNodes = (texts) => texts.map((text) => {
    const p = el('p');
    p.textContent = text;
    return p;
  });

  function fill(i) {
    const story = stories[i];
    // Texto nuevo desde arriba.
    reading.scrollTop = 0;
    const year = el('b');
    year.textContent = yearOf(i);
    const label = el('span');
    label.textContent = story.label;
    meta.replaceChildren(year, el('i'), label);
    headline.textContent = keepShortWords(story.title);
    copy.replaceChildren(...paragraphNodes(story.body));
    extra.replaceChildren(...paragraphNodes(story.more));
    extra.hidden = !story.more.length;
    // Con texto largo, la sombra más oscura para leerlo sobre la foto.
    reader.classList.toggle('expanded', story.more.length > 0);
    count.textContent = `${pad(pos + 1)} / ${pad(N)}`;
    segments.forEach((segment, k) => {
      if (k === pos) segment.setAttribute('aria-current', 'step');
      else segment.removeAttribute('aria-current');
      let progress = 0;
      if (k < pos) progress = 1;
      else if (k === pos) progress = elapsed / duration;
      fills[k].style.transform = `scaleX(${progress})`;
    });
    requestAnimationFrame(syncRail);
  }

  /** La barrita: visible si el texto no cabe; su tramo es lo que se ve y por dónde va. */
  function syncRail() {
    const { scrollHeight, clientHeight, scrollTop } = reading;
    const over = scrollHeight - clientHeight;
    rail.hidden = over < 4;
    if (rail.hidden) return;
    const style = getComputedStyle(reading);
    const top = reading.offsetTop + parseFloat(style.paddingTop);
    const height = clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const thumb = Math.max(28, (height * clientHeight) / scrollHeight);
    rail.style.top = `${top}px`;
    rail.style.height = `${height}px`;
    railThumb.style.height = `${thumb}px`;
    railThumb.style.transform = `translateY(${((height - thumb) * clamp(scrollTop / over, 0, 1)).toFixed(1)}px)`;
  }

  // El scroll del texto solo mueve la barrita: el pase se para únicamente con Pausa (RM-025).
  reading.addEventListener('scroll', syncRail, { passive: true });
  new ResizeObserver(syncRail).observe(article);
  new ResizeObserver(syncRail).observe(reading);

  /** Foto del lector: la del muro (ya en caché) y, encima, la grande cuando llega. */
  function layer(i) {
    const story = stories[i];
    const img = el('img', 'reader-frame', { alt: story.alt, draggable: 'false' });
    img.src = thumbs[i];
    img.style.objectPosition = story.focus;
    const big = new Image();
    big.src = mediaUrl(story.img, 'webply', readerWidth());
    (big.decode ? big.decode() : Promise.resolve()).then(() => {
      if (img.isConnected || still === img) img.src = big.src;
    }).catch(() => {});
    return img;
  }

  // Solo Pausa (o la pestaña oculta) para el pase: ni tocar, ni el scroll del texto, ni el ratón
  // sobre la barra de historias (su rótulo se ve, pero el pase sigue).
  const running = () => reader.open && !transition && !paused && !document.hidden;

  function step(now) {
    tick = 0;
    if (!running()) {
      last = null;
      return;
    }
    if (last !== null) elapsed += now - last;
    last = now;
    if (elapsed >= duration) {
      go(pos + 1, 1);
      return;
    }
    fills[pos].style.transform = `scaleX(${(elapsed / duration).toFixed(5)})`;
    tick = requestAnimationFrame(step);
  }

  function mediaPause(on) {
    if (!player) return;
    if (on) player.pause();
    else player.play().catch(() => {});
  }

  function sync() {
    cancelAnimationFrame(tick);
    tick = 0;
    last = null;
    reader.classList.toggle('paused', paused);
    playButton.setAttribute('aria-label', t(paused ? 'story-play' : 'story-pause'));
    mediaPause(paused || document.hidden);
    if (running()) tick = requestAnimationFrame(step);
  }
  // Analítica (125/scripts/analytics.js): solo lo que hace el usuario, nunca el pase automático.
  function trackStory(event, i) {
    const story = stories[i];
    trackVideo(event, ANALYTICS.storiesModule, {
      name: story.title,
      id: ANALYTICS.storyId(story.position),
      href: story.video,
      video: i === inView && player ? player : undefined,
    });
  }
  function togglePase() {
    paused = !paused;
    sync();
    trackStory(paused ? 'videoPause' : 'videoPlay', pos);
  }
  playButton.addEventListener('click', togglePase);
  nextButton.addEventListener('click', () => go(pos + 1, 1, true));
  prevButton.addEventListener('click', () => go(pos - 1, -1, true));
  document.addEventListener('visibilitychange', sync);

  // Vídeo de fondo: solo el .mp4 de DA, y solo con la historia abierta.
  function clearPlayer() {
    epoch += 1;
    clearTimeout(timeout);
    if (player) {
      player.pause();
      player.removeAttribute('src');
      player.load();
    }
    player = null;
    screen.classList.remove('live');
    screen.replaceChildren();
  }

  function startMedia(i) {
    clearPlayer();
    const story = stories[i];
    if (!story.video || !reader.open || inView !== i) return;
    const token = epoch;
    const video = el('video', '', { 'aria-hidden': 'true' });
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.playsInline = true;
    video.disablePictureInPicture = true;
    video.preload = 'auto';
    video.style.objectPosition = story.filmFocus;
    const fail = () => { if (token === epoch) clearPlayer(); };
    video.addEventListener('playing', () => {
      if (token !== epoch) return;
      clearTimeout(timeout);
      screen.classList.add('live');
    }, { once: true });
    video.addEventListener('error', fail, { once: true });
    timeout = setTimeout(() => { if (!screen.classList.contains('live')) fail(); }, 12000);
    screen.append(video);
    player = video;
    video.src = story.video;
    if (!paused && !document.hidden) video.play().catch(() => {});
  }

  function fadePlayer() {
    epoch += 1;
    clearTimeout(timeout);
    if (!player || !screen.classList.contains('live') || REDUCED.matches) {
      clearPlayer();
      return Promise.resolve();
    }
    screen.classList.remove('live');
    return new Promise((done) => {
      setTimeout(() => {
        clearPlayer();
        done();
      }, 330);
    });
  }

  // Apertura y cierre: la foto crece desde la tarjeta del muro y vuelve a ella.
  function morph(open) {
    const box = sourceCard.getBoundingClientRect();
    const width = reader.clientWidth;
    const height = reader.clientHeight;
    const dur = open ? 700 : 540;
    const rect = `inset(${box.top}px ${width - box.right}px ${height - box.bottom}px ${box.left}px round ${10 * z}px)`;
    const r = still.getBoundingClientRect();
    const [fx, fy] = stories[inView].focus.split(/\s+/).map((k) => (parseFloat(k) || 50) / 100);
    const { width: iw, height: ih } = stories[inView];
    const sc = Math.max(box.width / iw, box.height / ih) / Math.max(r.width / iw, r.height / ih);
    const tx = box.left + fx * (box.width - r.width * sc) - r.left;
    const ty = box.top + (fy || 0.5) * (box.height - r.height * sc) - r.top;
    const options = {
      duration: dur,
      fill: 'none',
      direction: open ? 'normal' : 'reverse',
      easing: open ? 'cubic-bezier(.68,.02,.16,1)' : 'cubic-bezier(.43,0,.24,1)',
    };
    const motion = [
      animate(reader, [{ clipPath: rect }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], options),
      animate(still, [
        { transformOrigin: '0 0', transform: `translate3d(${tx}px,${ty}px,0) scale(${sc})` },
        { transformOrigin: '0 0', transform: 'none' },
      ], options),
      animate(shade, [{ opacity: 0 }, { opacity: 1 }], options),
    ];
    if (open) {
      [[tools, 0.34, 'translateY(-13px)'], [meta, 0.38, 'translateY(22px)'], [headline, 0.3, 'translateY(25px)'],
        [copy, 0.5, 'translateY(22px)'], [extra, 0.56, 'translateY(18px)'], [controls, 0.46, 'translateY(16px)'],
      ].forEach(([node, delay, from]) => motion.push(animate(node, [
        { opacity: 0, transform: from }, { opacity: 1, transform: 'none' },
      ], {
        duration: dur * (1.12 - delay), delay: dur * delay, fill: 'backwards', easing: 'cubic-bezier(.18,.72,.24,1)',
      })));
    }
    return Promise.all(motion);
  }

  /**
   * Posición en la tabla de la historia abierta, en <html data-open-story>: el selector de
   * idioma la usa para abrir la misma historia en el otro idioma, que tiene otros slugs.
   */
  function markOpen(i) {
    if (i < 0) delete document.documentElement.dataset.openStory;
    else document.documentElement.dataset.openStory = stories[i].position;
  }

  /** Ancla de la historia en la URL: al abrir se añade una entrada; al pasar, se reemplaza. */
  function writeHash(i, push) {
    const { slug } = stories[i];
    const url = `${window.location.pathname}${window.location.search}${slug ? `#${slug}` : ''}`;
    if (push) window.history.pushState({ storiesWall: true }, '', url);
    else window.history.replaceState(window.history.state, '', url);
  }

  async function openStory(i, card, push) {
    if (transition || reader.open) return;
    transition = true;
    sourceCard = card;
    inView = i;
    pos = i;
    vx = 0;
    vy = 0;
    tc = null;
    tz = null;
    if (push) writeHash(i, true);
    markOpen(i);
    frames.replaceChildren();
    still = layer(i);
    frames.append(still);
    elapsed = 0;
    last = null;
    duration = timeFor(stories[i]);
    fill(i);
    stage.classList.add('reader-open');
    document.documentElement.classList.add('wall-reader-open');
    reader.showModal();
    // El foco va a la ✕, pero su anillo solo se ve si se llegó con el teclado (focusVisible; la
    // clase pointer-opened lo oculta donde no se admite, hasta que se pulse Tab).
    reader.classList.toggle('pointer-opened', !keyboard);
    close.focus({ preventScroll: true, focusVisible: keyboard });
    await morph(true);
    // Con el lector encima, el muro en reposo: sin protagonista ni transiciones.
    settle();
    transition = false;
    startMedia(i);
    sync();
  }

  /** user: la ha pedido el usuario (flechas, swipe, teclado, barra), no el pase ni el ancla. */
  async function go(target, dir, user = false) {
    if (!reader.open || transition) return;
    const i = mod(target, N);
    if (i === pos) return;
    shareUi.close();
    if (user) trackStory(dir > 0 ? 'videoNext' : 'videoPrevious', i);
    transition = true;
    cancelAnimationFrame(tick);
    showHint(-1);
    const old = still;
    pos = i;
    inView = i;
    elapsed = 0;
    last = null;
    duration = timeFor(stories[i]);
    writeHash(i, false);
    markOpen(i);
    // Sin parpadeo: se apaga lo que hay mientras la foto nueva se decodifica.
    const next = layer(i);
    const soft = !REDUCED.matches && Boolean(article.animate);
    const out = soft ? article.animate([
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `translateX(${dir * -18}px)` },
    ], { duration: 240, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }) : null;
    await Promise.all([
      fadePlayer(),
      next.decode ? next.decode().catch(() => {}) : null,
      out ? out.finished.catch(() => {}) : null,
    ]);
    still = next;
    frames.insertBefore(still, old);
    fill(i);
    status.textContent = `${count.textContent}. ${stories[i].title}`;
    const shown = animate(article, [
      { opacity: 0, transform: `translateX(${dir * 18}px)` }, { opacity: 1, transform: 'none' },
    ], { duration: 520, easing: 'cubic-bezier(.2,.7,.25,1)', fill: 'backwards' });
    out?.cancel();
    const wipe = { duration: 620, easing: 'cubic-bezier(.65,.02,.2,1)', fill: 'both' };
    await Promise.all([
      animate(old, [
        { clipPath: 'inset(0 0 0 0)', transform: 'scale(1.015)' },
        { clipPath: dir > 0 ? 'inset(0 100% 0 0)' : 'inset(0 0 0 100%)', transform: `scale(1.06) translateX(${-dir * 3}%)` },
      ], wipe),
      animate(still, [{ transform: `translateX(${dir * 6}%) scale(1.08)` }, { transform: 'none' }], wipe),
      shown,
    ]);
    old.remove();
    still.getAnimations?.().forEach((a) => a.cancel());
    transition = false;
    startMedia(i);
    sync();
    // Se adelantan las fotos vecinas para que el siguiente paso tampoco espere.
    [mod(i + 1, N), mod(i - 1, N)].forEach((k) => {
      const im = new Image();
      im.src = mediaUrl(stories[k].img, 'webply', readerWidth());
      im.decode?.().catch(() => {});
    });
  }

  const onScreen = (node) => {
    if (!node) return false;
    const r = node.getBoundingClientRect();
    const box = wall.getBoundingClientRect();
    return r.right > box.left && r.left < box.right && r.bottom > box.top && r.top < box.bottom;
  };

  function nearestTile(i) {
    const box = wall.getBoundingClientRect();
    let best = null;
    let distance = Infinity;
    tiles.forEach((tile) => {
      if (Number(tile.dataset.story) !== i) return;
      const r = tile.getBoundingClientRect();
      const d = Math.hypot(
        r.left + r.width / 2 - box.left - VW / 2,
        r.top + r.height / 2 - box.top - VH / 2,
      );
      if (d < distance) {
        distance = d;
        best = tile;
      }
    });
    return best;
  }

  /** Lleva la página al muro (la sección fija, arriba), sin animación. */
  function scrollToWall() {
    const { top } = block.getBoundingClientRect();
    if (top > 1 || top < -travel - 1) {
      window.scrollTo({ top: window.scrollY + top, behavior: 'instant' });
    }
    lastScroll = scrolled();
  }

  async function closeStory() {
    if (transition || !reader.open) return;
    shareUi.close();
    transition = true;
    cancelAnimationFrame(tick);
    clearPlayer();
    showHint(-1);
    reader.classList.add('moving');
    scrollToWall();
    // Se vuelve a la tarjeta de origen, con el mismo zoom y la misma posición (RM-030); si se ha
    // pasado a otra historia, a la suya más cercana.
    let card = sourceCard;
    if (!card || Number(card.dataset.story) !== inView || !onScreen(card)) {
      card = nearestTile(inView);
      if (!onScreen(card)) {
        centerOn(card.cell, true);
        card = nearestTile(inView);
      }
    }
    sourceCard = card;
    await morph(false);
    // Al cerrarse, el diálogo devuelve el foco a lo que lo tenía antes: tampoco mueve el muro.
    restoring = true;
    reader.close();
    reader.classList.remove('moving', 'expanded');
    stage.classList.remove('reader-open');
    document.documentElement.classList.remove('wall-reader-open');
    markOpen(-1);
    lastScroll = scrolled();
    // El foco, a esa misma tarjeta (RM-026), que pasa a ser la accesible de la historia.
    promote(card);
    card.focus({ preventScroll: true, focusVisible: keyboard });
    restoring = false;
    inView = -1;
    transition = false;
    // Vuelve la protagonista (la del centro en táctil; en ordenador, al mover el ratón).
    wake();
  }

  /** Cerrar desde el lector: si la abrimos nosotros, atrás; si se entró con el ancla, quitarla. */
  function requestClose() {
    if (transition || !reader.open) return;
    if (window.history.state?.storiesWall) window.history.back();
    else {
      window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
      closeStory();
    }
  }

  reader.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (shareUi.isOpen()) {
      shareUi.close();
      shareUi.button.focus({ preventScroll: true });
      return;
    }
    requestClose();
  });
  back.addEventListener('click', requestClose);
  close.addEventListener('click', requestClose);
  reader.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(pos + 1, 1, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(pos - 1, -1, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      go(0, -1, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      go(N - 1, 1, true);
    } else if (e.key === ' ' && !e.target.closest('button, a')) {
      e.preventDefault();
      togglePase();
    }
  });

  // Swipe horizontal en táctil para pasar de historia.
  let swipe = null;
  reader.addEventListener('pointerdown', (e) => {
    swipe = e.pointerType === 'touch' && !e.target.closest('button, .reader-controls')
      ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  });
  reader.addEventListener('pointerup', (e) => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x;
    const dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > 1.45 * Math.abs(dy)) {
      const dir = dx < 0 ? 1 : -1;
      go(pos + dir, dir, true);
    }
  });

  /* ─── Anclas ──────────────────────────────────────────── */

  const bySlug = new Map(stories.map((story, i) => [story.slug, i]).filter(([slug]) => slug));
  const hashSlug = () => {
    try {
      return decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return window.location.hash.slice(1);
    }
  };

  /** Desde un ancla: baja al muro, centra la tarjeta y abre la historia. */
  function reveal(i) {
    hideCover();
    loadThumbs();
    scrollToWall();
    measure();
    started = true;
    if (Math.abs(z - startZ()) > 0.001) zoomAt(VW / 2, VH / 2, startZ());
    const cell = cells.find((c) => c.s === i);
    centerOn(cell, true);
    openStory(i, nearestTile(i), false);
  }

  /**
   * Ancla del selector de idioma (#story=3): la historia en esa posición de la tabla, que
   * pasa a llevar su propio slug en la URL. -1 si no lo es o no existe esa posición.
   */
  function byPosition(hash) {
    const match = /^story=(\d+)$/.exec(hash);
    if (!match) return -1;
    const i = stories.findIndex((story) => story.position === Number(match[1]));
    const url = `${window.location.pathname}${window.location.search}${i >= 0 && stories[i].slug ? `#${stories[i].slug}` : ''}`;
    window.history.replaceState(window.history.state, '', url);
    return i;
  }

  /** La URL manda: ancla de historia → abierta; otra cosa → cerrada. */
  function followHash(event) {
    const slug = hashSlug();
    let found = bySlug.has(slug) ? bySlug.get(slug) : -1;
    if (found < 0) found = byPosition(slug);
    if (found >= 0) {
      if (!reader.open) reveal(found);
      else if (found !== pos) go(found, found > pos ? 1 : -1);
      return;
    }
    if (reader.open) {
      closeStory();
      return;
    }
    // Un ancla que no es de nada de la página (una historia que ya no existe): solo el muro.
    if (slug && event?.type !== 'popstate' && !document.getElementById(slug)) scrollToWall();
  }
  window.addEventListener('popstate', followHash);
  window.addEventListener('hashchange', followHash);

  /* ─── Arranque ────────────────────────────────────────── */

  // Lejos de la pantalla el muro duerme: no se pinta ni tiene capas (memoria del móvil, RM-001)
  // y los cambios de tamaño (el giro del móvil en el spot) se miden una sola vez al volver.
  let dormant = false;
  let staleSize = false;
  function remeasure() {
    if (dormant) { staleSize = true; return; }
    staleSize = false;
    measure();
    if (preview >= 0) showHint(preview);
  }
  new IntersectionObserver(([entry]) => {
    dormant = !entry.isIntersecting;
    stage.classList.toggle('dormant', dormant);
    if (!dormant && staleSize) remeasure();
  }, { rootMargin: '60% 0px' }).observe(block);
  // Medidas: también cuando la sección pasa de oculta (cargando) a visible.
  new ResizeObserver(remeasure).observe(stage);
  REDUCED.addEventListener?.('change', () => {
    if (REDUCED.matches) paused = true;
    sync();
  });

  measure();
  // Miniaturas: las 12 de una vez cuando el muro está a una pantalla.
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    loadThumbs();
  }, { rootMargin: '100% 0px' }).observe(block);
  // Ayuda de zoom: una vez, sin historia abierta y si su texto está en la hoja. Se va al tocar,
  // al hacer zoom o mover el muro con la rueda, al usar el teclado o a los PINCH_HINT_MS. No
  // recibe toques. La rueda vertical sin Ctrl/⌘ es scroll de la página: no cuenta.
  let pinchTimer = 0;
  const pinchEnd = ['pointerdown', 'wheel', 'keydown'];
  function hidePinch(e) {
    if (e?.type === 'wheel' && !e.ctrlKey && !e.metaKey
      && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    clearTimeout(pinchTimer);
    pinchHint.classList.remove('shown');
    pinchEnd.forEach((type) => stage.removeEventListener(type, hidePinch, true));
  }
  function showPinch() {
    if (reader.open || !pinchHint.textContent) return;
    pinchHint.classList.add('shown');
    pinchTimer = setTimeout(() => hidePinch(), PINCH_HINT_MS);
    const options = { capture: true, passive: true };
    pinchEnd.forEach((type) => stage.addEventListener(type, hidePinch, options));
  }

  // La portada, en cada llegada al muro: al salir queda puesta y al entrar la cruza la luz. Fuera
  // es menos de un 20 % a la vista: en la Comunidad asoma una franja bajo la cabecera.
  new IntersectionObserver((entries) => {
    const { intersectionRatio: seen } = entries[entries.length - 1];
    if (seen < 0.2) {
      if (reader.open) return;
      setCover(true);
      coverFrom = null;
    } else if (seen >= 0.35 && coverFrom === null) {
      coverFrom = scrolled();
      if (coverOn) lightCover();
    }
  }, { threshold: [0.2, 0.35] }).observe(stage);

  // El acercamiento inicial del diseño, al entrar el muro en pantalla.
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    // La indicación, cuando el acercamiento ha terminado.
    setTimeout(showPinch, started || REDUCED.matches ? 300 : 1100);
    if (started) return;
    started = true;
    if (REDUCED.matches) return;
    setTimeout(() => {
      tz = { z: startZ(), px: VW / 2, py: VH / 2 };
      wake();
    }, 250);
  }, { threshold: 0.35 }).observe(stage);

  // Entrada con ancla (de historia, o una que no existe): cuando la sección ya se ve.
  const entry = hashSlug();
  if (bySlug.has(entry) || (entry && !document.getElementById(entry))) {
    const whenShown = () => {
      if (wall.clientWidth) requestAnimationFrame(() => requestAnimationFrame(() => followHash()));
      else requestAnimationFrame(whenShown);
    };
    whenShown();
  }
  /* eslint-enable no-use-before-define */
}
