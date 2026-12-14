/*
 * Portada (#opening) — V13, script 1 («Threshold and first frame»).
 * Se autora como tabla «Opening» en la página (DA), en la primera sección:
 *   | Opening |
 *   | :sello-125: |       ← icono del sello (125/icons/sello-125.svg)
 *   | <imagen> |          ← foto nocturna del fondo
 * Textos (hoja /125/placeholders): opening-label, opening-enter.
 * La tabla sale del flujo antes de decorar bloques: no es un bloque y no carga JS ni CSS propios.
 * Eventos: rm125:frame (primer pase bajo la portada opaca) y rm125:enter (el usuario entra).
 */
import { scrollGlyph, inlineIcon } from './glyphs.js';
import { loadPlaceholders, t } from './placeholders.js';

const root = document.documentElement;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const directLink = () => Boolean(window.location.hash && window.location.hash !== '#inicio');

// Se resuelve cuando la primera sección (estadio) ha cargado:
// scripts.js llama a openingFirstFrame().
let resolveFirstFrame;
const firstFrame = new Promise((resolve) => { resolveFirstFrame = resolve; });

/** Avisa de que la primera sección ya está en la página (imágenes del estadio incluidas). */
export function openingFirstFrame() {
  resolveFirstFrame();
}

function startCover(gate, action) {
  if (gate.open || directLink()) return;
  const events = new AbortController();
  const options = { signal: events.signal, passive: false };
  let asked = false;
  let ready = false;
  let running = false;
  let finished = false;
  let y0 = null;
  let deadline = 0;
  let keyboard = false;
  const restoration = window.history.scrollRestoration;
  try { window.history.scrollRestoration = 'manual'; } catch { /* sin soporte */ }

  function finish() {
    if (finished) return;
    finished = true;
    clearTimeout(deadline);
    events.abort();
    root.classList.remove('opening-wait', 'opening-run');
    if (gate.open) {
      if (typeof gate.close === 'function') gate.close();
      else gate.removeAttribute('open');
    }
    try { window.history.scrollRestoration = restoration; } catch { /* sin soporte */ }
    if (keyboard && !directLink()) document.getElementById('inicio')?.focus({ preventScroll: true });
  }

  function resetTop() {
    if (!directLink() && window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function reveal() {
    if (finished || running || !ready || !asked) return;
    if (directLink()) { finish(); return; }
    running = true;
    resetTop();
    root.classList.replace('opening-wait', 'opening-run');
    deadline = setTimeout(finish, reduced.matches ? 155 : 1580);
  }

  function enter() {
    if (asked || finished) return;
    asked = true;
    gate.dataset.entered = 'true';
    document.dispatchEvent(new CustomEvent('rm125:enter'));
    reveal();
  }

  function boot() {
    if (finished) return;
    resetTop();
    // Fuente responsive, métricas de las fuentes y primer pase del canvas, bajo la portada opaca.
    const settled = firstFrame.then(() => Promise.allSettled([
      ...['.stadium-fallback', '.stadium-city'].map((q) => document.querySelector(q)?.decode?.()),
      ...['400 34px Arizona', '400 16px "RM Neue"'].map((f) => document.fonts?.load(f)),
    ]));
    const paint = () => requestAnimationFrame(() => {
      if (finished) return;
      document.dispatchEvent(new CustomEvent('rm125:frame'));
      requestAnimationFrame(() => requestAnimationFrame(() => { ready = true; reveal(); }));
    });
    Promise.race([settled, new Promise((ok) => { setTimeout(ok, 3200); })]).then(paint, paint);
  }

  gate.dataset.entered = 'false';
  root.classList.add('opening-wait');
  try { gate.showModal(); } catch { gate.setAttribute('open', ''); }
  gate.addEventListener('cancel', (e) => { e.preventDefault(); enter(); }, options);
  action.addEventListener('click', enter, options);
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (Math.abs(e.deltaY) > 0) enter();
  }, options);
  gate.addEventListener('touchstart', (e) => {
    y0 = e.touches.length === 1 ? e.touches[0].clientY : null;
  }, { signal: events.signal, passive: true });
  gate.addEventListener('touchmove', (e) => {
    if (y0 === null || e.touches.length !== 1) return;
    if (e.cancelable) e.preventDefault();
    if (Math.abs(y0 - e.touches[0].clientY) > 7) enter();
  }, options);
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || !['Enter', ' ', 'ArrowDown', 'PageDown', 'End', 'Escape'].includes(e.key)) return;
    e.preventDefault();
    keyboard = true;
    enter();
  }, options);
  window.addEventListener('hashchange', () => { if (directLink()) finish(); }, options);
  window.addEventListener('pagehide', finish, options);
  boot();
}

/**
 * Saca la tabla «Opening» del contenido y abre la portada. Va antes de decorar secciones.
 * @param {Element} main
 */
export function buildOpening(main) {
  const block = main.querySelector(':scope > div > div.opening');
  if (!block) return;
  const icon = block.querySelector('span.icon');
  const picture = block.querySelector('picture');
  const section = block.parentElement;
  block.remove();
  if (!section.children.length) section.remove();

  const gate = document.createElement('dialog');
  gate.id = 'opening';
  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'opening-start';
  action.autofocus = true;

  const field = document.createElement('span');
  field.className = 'opening-field';
  field.setAttribute('aria-hidden', 'true');
  const light = document.createElement('span');
  light.className = 'opening-light';
  if (picture) {
    const plate = document.createElement('span');
    plate.className = 'opening-plate';
    const img = picture.querySelector('img');
    if (img) {
      img.alt = '';
      img.loading = 'eager';
    }
    plate.append(picture);
    light.append(plate);
  }
  field.append(light);

  const mark = document.createElement('span');
  mark.className = 'opening-mark';
  if (icon) {
    icon.replaceChildren(); // sin la <img> de decorateIcons: el SVG va en línea
    mark.append(icon);
    inlineIcon(icon, 'opening-seal');
  }

  const guide = document.createElement('span');
  guide.className = 'opening-guide';
  guide.append(scrollGlyph('opening-cue'));

  action.append(field, mark, guide);
  gate.append(action);
  document.body.prepend(gate);

  loadPlaceholders().then(() => {
    gate.setAttribute('aria-label', t('opening-label'));
    action.setAttribute('aria-label', t('opening-enter'));
  });

  const navigation = performance.getEntriesByType?.('navigation')?.[0]?.type;
  // Solo una recarga explícita vuelve a la portada si en la URL quedó el ancla de un capítulo.
  if (navigation === 'reload' && directLink()) {
    try {
      window.history.replaceState(window.history.state, '', window.location.href.split('#')[0]);
    } catch {
      window.location.hash = 'inicio';
    }
  }
  if (navigation !== 'back_forward' || window.scrollY < 2) startCover(gate, action);
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && window.scrollY < 2 && !directLink()) startCover(gate, action);
  });
}
