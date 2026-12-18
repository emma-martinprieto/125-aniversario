/*
 * Recorrido por capítulos — V13, script 8 (coreografía de scroll).
 *
 * 1. decorateChapters(main), en eager: reconoce las secciones de DA por sus bloques y monta la
 *    estructura del V13 (ids, marcos sticky, anclas y saltos de capítulo):
 *      section.prologue#inicio      → div.prologue-frame (sticky)  ← stadium-hero, film
 *      section.time-chapter#aniversario → div.time-sticky (sticky)
 *                                    ← countdown, pattern, stories-intro
 *      section#archivo-125          ← stories
 *      section#comunidad            ← join
 *    Los wrappers de los bloques dentro de los marcos son display:contents (styles.css): los
 *    bloques se colocan como los hijos directos del marco en el V13.
 *
 * 2. startJourney(): un solo bucle rAF mide el recorrido y calcula los valores compartidos de
 *    cada frame (state). Cada bloque pinta lo suyo con onFrame(fn) y vuelve a medir con
 *    onLayout(fn); el motor solo pinta lo que es del recorrido (saltos de capítulo y el puente
 *    de color hacia las historias). Las fórmulas son las del V13, con los mismos umbrales.
 *
 * Textos (hoja /125/placeholders): skip-to-stories, chapter-prologue, chapter-time,
 * journey-clock-next, journey-pattern-next, journey-intro-down.
 */
import { scrollGlyph } from './glyphs.js';
import { loadPlaceholders, t } from './placeholders.js';

/* ─── Curvas del V13 (las usan también los bloques) ───── */

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const ramp = (x, a, b) => clamp((x - a) / (b - a));
export const smooth = (x) => x * x * (3 - 2 * x);
export const blend = (x, a, b) => smooth(ramp(x, a, b));

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ─── Estructura ──────────────────────────────────────── */

const CHAPTERS = {
  prologue: ['stadium-hero', 'film'],
  time: ['countdown', 'pattern', 'stories-intro'],
  archive: ['stories', 'stories-wall'],
  community: ['join'],
};

const dom = {};

/**
 * Sección de un capítulo. Si sus bloques llegan repartidos en varias secciones (un salto
 * de sección de más en DA), se reúnen en la primera, en orden, y se quitan las vacías.
 */
function sectionWith(main, blocks) {
  const selector = blocks.map((name) => `:scope > div > .${name}`).join(', ');
  const [home, ...rest] = [...main.querySelectorAll(':scope > .section')]
    .filter((section) => section.querySelector(selector));
  rest.forEach((section) => {
    section.querySelectorAll(selector).forEach((block) => home.append(block.parentElement));
    const leftover = [...section.children].some((child) => child.textContent.trim()
      || child.querySelector('img, picture, video, iframe, .block'));
    if (!leftover) section.remove();
  });
  return home;
}

/** Mete los wrappers de bloque de una sección en un marco sticky. */
function frameSection(section, className) {
  const frame = document.createElement('div');
  frame.className = className;
  frame.append(...section.children);
  section.append(frame);
  return frame;
}

function landmark(id, className) {
  const span = document.createElement('span');
  span.id = id;
  span.className = className;
  span.setAttribute('aria-hidden', 'true');
  return span;
}

function jumpLink(className, hash, key) {
  const a = document.createElement('a');
  a.className = `${className} journey-link`;
  a.href = hash;
  a.dataset.label = key;
  a.append(scrollGlyph());
  return a;
}

/**
 * Monta la estructura de capítulos del V13 sobre las secciones de DA.
 * @param {Element} main
 */
export function decorateChapters(main) {
  const prologue = sectionWith(main, CHAPTERS.prologue);
  if (prologue) {
    prologue.classList.add('prologue');
    prologue.id = 'inicio';
    prologue.tabIndex = -1;
    prologue.dataset.label = 'chapter-prologue';
    dom.prologue = prologue;
    dom.frame = frameSection(prologue, 'prologue-frame');
    dom.frame.id = 'prologue-frame';
    prologue.prepend(landmark('spot', 'spot-landmark'));
  }

  const time = sectionWith(main, CHAPTERS.time);
  if (time) {
    time.classList.add('time-chapter');
    time.id = 'aniversario';
    time.dataset.label = 'chapter-time';
    dom.time = time;
    dom.sticky = frameSection(time, 'time-sticky');
    dom.sticky.id = 'time-sticky';
    dom.sticky.dataset.step = 'clock';
    const jumps = document.createElement('div');
    jumps.className = 'chap-jumps';
    jumps.append(
      jumpLink('clock-next', '#lema', 'journey-clock-next'),
      jumpLink('pattern-next', '#historias', 'journey-pattern-next'),
      jumpLink('intro-down', '#archivo-125', 'journey-intro-down'),
    );
    dom.sticky.append(jumps);
    time.prepend(landmark('lema', 'claim-landmark'), landmark('historias', 'stories-landmark'));
  }

  const archive = sectionWith(main, CHAPTERS.archive);
  if (archive) {
    archive.id = 'archivo-125';
    dom.archive = archive;
  }

  const community = sectionWith(main, CHAPTERS.community);
  if (community) {
    community.id = 'comunidad';
    dom.community = community;
  }

  if (archive) {
    const skip = document.createElement('a');
    skip.className = 'skip';
    skip.href = '#archivo-125';
    skip.dataset.label = 'skip-to-stories';
    const gate = document.getElementById('opening');
    if (gate) gate.after(skip);
    else document.body.prepend(skip);
  }

  loadPlaceholders().then(() => {
    document.querySelectorAll('.skip[data-label], .journey-link[data-label]').forEach((el) => {
      if (el.classList.contains('skip')) el.textContent = t(el.dataset.label);
      else el.setAttribute('aria-label', t(el.dataset.label));
    });
    main.querySelectorAll(':scope > .section[data-label]').forEach((section) => {
      section.setAttribute('aria-label', t(section.dataset.label));
    });
  });
}

/* ─── Motor ───────────────────────────────────────────── */

const frameListeners = new Set();
const layoutListeners = new Set();
const flags = { fullMode: false };

/**
 * Estado compartido de cada frame (mismos nombres que en el V13):
 *  y, prevY          scroll actual y del frame anterior (null en el primero)
 *  view              alto del marco sticky (100svh)
 *  p                 avance del prólogo (estadio → spot), 0–1
 *  t                 avance del capítulo sticky (reloj → patrón → intro), 0–1
 *  pushPanel         paso horizontal patrón → intro, 0–1
 *  bridge            puente de color de la intro a las historias, 0–1
 *  isFilm            el spot ocupa el prólogo (se reproduce y responde al scroll)
 *  cover             entrada del capítulo sticky sobre el prólogo, 0–1
 *  navAlpha          opacidad de la cabecera
 *  palette           { night, paper, ink } clases de la cabecera
 *  current           ancla del capítulo activo: 'spot', 'aniversario', 'archivo-125',
 *                    'comunidad' o ''
 *  stadiumGain       presencia del estadio (1 − salida), para el sonido ambiente
 *  layoutVersion     cambia en cada medición: los bloques que cachean deben repintar
 *  reduced, fullMode
 */
export const state = {
  y: 0,
  prevY: null,
  view: 1,
  prologueHeight: 1,
  timeTop: Infinity,
  timeHeight: 1,
  archiveTop: Infinity,
  formTop: Infinity,
  footerTop: Infinity,
  p: 0,
  isFilm: false,
  t: 0,
  pushPanel: 0,
  bridge: 0,
  cover: 0,
  navAlpha: 1,
  palette: { night: false, paper: false, ink: false },
  current: '',
  stadiumGain: 1,
  layoutVersion: 0,
  reduced: reduced.matches,
  fullMode: false,
};

let frameId = 0;
let started = false;
let lastStep = '';
let lastCue = -1;
let lastBridge = -1;
let lastOrientation = window.innerHeight >= window.innerWidth;

const docTop = (el) => (el ? el.getBoundingClientRect().top + window.scrollY : Infinity);

/** Pinta en el siguiente frame. */
export function queue() {
  // eslint-disable-next-line no-use-before-define
  if (!frameId && started) frameId = requestAnimationFrame(paint);
}

/**
 * Suscribe un bloque a cada frame del recorrido.
 * @param {(s: typeof state) => void} fn
 * @returns {() => void} para darse de baja
 */
export function onFrame(fn) {
  frameListeners.add(fn);
  queue();
  return () => frameListeners.delete(fn);
}

/**
 * Suscribe un bloque a cada medición (resize, giro, fuentes, carga).
 * @param {(s: typeof state) => void} fn
 * @returns {() => void}
 */
export function onLayout(fn) {
  layoutListeners.add(fn);
  return () => layoutListeners.delete(fn);
}

/** Estado que aporta un bloque al recorrido (p. ej. film: fullMode). */
export function setFlag(name, value) {
  if (flags[name] === value) return;
  flags[name] = value;
  queue();
}

function rotationAnchor() {
  const { prevY: y } = state;
  if (state.view === 1 || y === null) return null;
  if (y < state.timeTop) return { zone: 'prologue', f: y / state.prologueHeight };
  if (y < state.archiveTop) return { zone: 'time', f: (y - state.timeTop) / state.timeHeight };
  if (y < state.formTop) return { zone: 'archive', f: (y - state.archiveTop) / state.view };
  if (y < state.footerTop) {
    return { zone: 'community', f: (y - state.formTop) / Math.max(1, state.footerTop - state.formTop) };
  }
  return { zone: 'footer', f: (y - state.footerTop) / state.view };
}

function measureTops() {
  state.formTop = docTop(dom.community);
  state.footerTop = docTop(document.querySelector('body > footer'));
  state.archiveTop = docTop(dom.archive);
}

/** Mide el recorrido; en un giro de móvil, conserva el punto de lectura. */
export function layout() {
  const vertical = window.innerHeight >= window.innerWidth;
  const mobileTurn = vertical !== lastOrientation
    && (window.matchMedia('(pointer:coarse)').matches || Math.min(window.innerWidth, window.innerHeight) <= 700);
  const anchor = mobileTurn ? rotationAnchor() : null;
  // El spot decide si se reanuda tras el giro (V13: resumeFilmOnTurn).
  if (anchor) document.dispatchEvent(new CustomEvent('rm125:turn', { detail: { ...anchor, vertical } }));
  lastOrientation = vertical;

  state.view = dom.frame?.offsetHeight || dom.sticky?.offsetHeight || window.innerHeight;
  state.prologueHeight = Math.max(1, (dom.prologue?.offsetHeight ?? 0) - state.view);
  state.timeHeight = Math.max(1, (dom.time?.offsetHeight ?? 0) - state.view);
  state.timeTop = docTop(dom.time);
  measureTops();

  if (anchor) {
    const { f, zone } = anchor;
    let dest;
    if (zone === 'prologue') dest = f * state.prologueHeight;
    else if (zone === 'time') dest = state.timeTop + f * state.timeHeight;
    else if (zone === 'archive') dest = state.archiveTop + f * state.view;
    else if (zone === 'community') dest = state.formTop + f * (state.footerTop - state.formTop);
    else dest = state.footerTop + f * state.view;
    window.scrollTo({ top: Math.max(0, dest), behavior: 'instant' });
    state.prevY = window.scrollY;
  }

  state.layoutVersion += 1;
  lastBridge = -1;
  layoutListeners.forEach((fn) => fn(state));
  queue();
}

/** Puente de color de la intro (papel) al archivo (noche). */
function paintArchive() {
  const { bridge } = state;
  if (bridge === lastBridge) return;
  const channel = (end) => Math.round(255 + (end - 255) * bridge);
  const colour = `rgb(${[8, 9, 12].map(channel).join(',')})`;
  dom.archive?.style.setProperty('--story-enter', String(bridge));
  dom.sticky?.style.setProperty('--intro-ground', colour);
  dom.sticky?.style.setProperty('--intro-exit', String(1 - blend(bridge, 0.06, 0.65)));
  lastBridge = bridge;
}

/** Dentro del capítulo sticky, una sola flecha guía en el eje óptico en las dos transiciones. */
function paintGuide() {
  if (!dom.sticky) return;
  const { t: time, bridge } = state;
  let step = 'intro';
  if (time < 0.36) step = 'clock';
  else if (time < 0.685) step = 'pattern';
  const cue = (1 - blend(time, 0.11, 0.21) + blend(time, 0.37, 0.44))
    * (1 - blend(bridge, 0.06, 0.65));
  if (lastStep !== step) {
    dom.sticky.dataset.step = step;
    lastStep = step;
  }
  if (lastCue !== cue) {
    dom.sticky.style.setProperty('--cue-alpha', String(cue));
    dom.sticky.classList.toggle('guide-hidden', cue < 0.06);
    lastCue = cue;
  }
}

function paint() {
  frameId = 0;
  const y = window.scrollY;
  const {
    view, timeTop, formTop, footerTop,
  } = state;
  state.y = y;
  state.reduced = reduced.matches;
  state.fullMode = flags.fullMode;

  // Prólogo: estadio → spot
  const p = clamp(y / state.prologueHeight);
  const departure = blend(p, 0.095, 0.355);
  state.p = p;
  state.stadiumGain = 1 - departure;
  state.cover = clamp((y - (timeTop - view)) / view);
  state.navAlpha = Math.max(1 - blend(p, 0.16, 0.35), blend(state.cover, 0.76, 1));
  const isFilm = p >= 0.64 && y < timeTop - view * 0.21;
  state.isFilm = isFilm;

  // Capítulo sticky: reloj → patrón → intro
  state.t = clamp((y - timeTop) / state.timeHeight);
  state.pushPanel = blend(state.t, 0.545, 0.825);
  const pale = state.pushPanel > 0.5;
  const paper = state.pushPanel > 0.997;

  // Puente hacia las historias
  state.bridge = dom.archive ? blend((view + y - state.archiveTop) / view, 0.035, 0.94) : 0;
  paintArchive();
  paintGuide();

  // Cabecera
  const inFooter = y >= footerTop - view * 0.08;
  const communityVisible = !inFooter && y >= formTop - view * 0.08;
  const night = inFooter || (state.bridge > 0.57 && !communityVisible);
  state.palette = {
    night,
    paper: (paper && !night && state.bridge < 0.28) || communityVisible,
    ink: (!night && (paper || pale)) || communityVisible,
  };
  let current = '';
  if (y >= formTop - view * 0.42) current = 'comunidad';
  else if (state.t > 0.85) current = 'archivo-125';
  else if (y >= timeTop - view * 0.27) current = 'aniversario';
  else if (isFilm) current = 'spot';
  state.current = current;

  frameListeners.forEach((fn) => fn(state));
  state.prevY = y;
}

/** Arranca el recorrido. Mide de nuevo cuando cambian las fuentes, el tamaño o los bloques. */
export function startJourney() {
  if (started) return;
  started = true;
  window.addEventListener('scroll', queue, { passive: true });
  window.addEventListener('resize', layout, { passive: true });
  window.addEventListener('load', layout, { once: true });
  const main = document.querySelector('main');
  if (main && 'ResizeObserver' in window) {
    // Las secciones lazy y los bloques cambian la altura del documento al cargar.
    let first = true;
    new ResizeObserver(() => {
      if (first) { first = false; return; }
      state.timeTop = docTop(dom.time);
      state.prologueHeight = Math.max(1, (dom.prologue?.offsetHeight ?? 0) - state.view);
      state.timeHeight = Math.max(1, (dom.time?.offsetHeight ?? 0) - state.view);
      measureTops();
      queue();
    }).observe(main);
  }
  document.fonts?.ready.then(layout);
  reduced.addEventListener?.('change', () => {
    state.layoutVersion += 1;
    queue();
  });
  layout();
}
