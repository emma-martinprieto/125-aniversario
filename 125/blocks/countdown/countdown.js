/*
 * Cuenta atrás del 125 aniversario (V13: .time-art y .clock-panel) — bloque «Countdown».
 *
 * Contenido de la tabla, reconocido por su contenido:
 *   - una imagen: el fondo del capítulo (la luz de medianoche).
 *   - la fecha y hora del aniversario en ISO, con zona: 2027-03-06T00:00:00+01:00
 *   - 1.er texto: la fecha tal como se lee («6 de marzo de 2027»).
 *   - 2.º texto: el detalle («El 125 aniversario del Real Madrid»).
 * Textos (hoja /125/placeholders): clock-remaining, clock-elapsed, clock-until, clock-since,
 * clock-until-label, clock-since-label, clock-days, clock-hours, clock-minutes, clock-seconds.
 *
 * Al llegar la fecha, el reloj pasa a contar el tiempo desde el aniversario. Con el scroll,
 * la cámara entra en el hueco de una cifra (reloj vectorial, clock-art.js).
 */
import { el } from '../../scripts/dom.js';
import { loadPlaceholders, t } from '../../scripts/placeholders.js';
import {
  blend, smooth, onFrame, onLayout, queue,
} from '../../scripts/journey.js';
import createClockArt from './clock-art.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/;
const UNITS = ['clock-days', 'clock-hours', 'clock-minutes', 'clock-seconds'];

/** Textos de la tabla en orden de lectura (las celdas de imagen no cuentan). */
function textCells(block) {
  return [...block.querySelectorAll(':scope > div > div')]
    .filter((cell) => !cell.querySelector('picture, img'))
    .map((cell) => cell.textContent.trim())
    .filter(Boolean);
}

/**
 * @param {Element} block
 */
export default async function decorate(block) {
  await loadPlaceholders();
  const picture = block.querySelector('picture');
  const texts = textCells(block);
  const iso = texts.find((text) => ISO_DATE.test(text));
  const [dateText = '', detailText = ''] = texts.filter((text) => text !== iso);
  const target = Date.parse(iso || '');

  const art = el('div', 'time-art', { 'aria-hidden': 'true' });
  const gradient = el('div', 'time-gradient');
  if (picture) {
    picture.querySelector('img')?.setAttribute('alt', '');
    gradient.append(picture);
  }
  art.append(gradient);

  const panel = el('section', 'clock-panel', { 'aria-labelledby': 'counter-title' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = 'clock-ink';
  ['aria-hidden', 'focusable'].forEach((name, i) => svg.setAttribute(name, i ? 'false' : 'true'));
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('shape-rendering', 'geometricPrecision');

  const layout = el('div', 'clock-layout');
  const title = el('h2', 'clock-caption', { id: 'counter-title' });
  const clock = el('div', 'clock', { id: 'clock', role: 'timer', 'aria-live': 'off' });
  const grid = el('div', 'clock-grid');
  const digits = UNITS.map((key) => {
    const unit = el('div', 'clock-unit');
    const number = el('span', 'clock-number');
    number.textContent = '00';
    const label = el('span', 'clock-label');
    label.textContent = t(key);
    unit.append(number, label);
    grid.append(unit);
    return number;
  });
  const tilt = el('div', 'clock-tilt');
  tilt.append(grid);
  clock.append(tilt);

  const foot = el('div', 'clock-foot');
  const when = el('p', 'clock-caption');
  const prefix = el('span', '', { id: 'date-prefix' });
  const time = el('time');
  if (iso) time.setAttribute('datetime', iso.slice(0, 10));
  time.textContent = dateText;
  when.append(prefix, ' ', time);
  const detail = el('p', 'clock-detail');
  detail.textContent = detailText;
  foot.append(when, detail);
  layout.append(title, clock, foot);
  panel.append(svg, layout);
  block.replaceChildren(art, panel);

  // Reloj vectorial: contornos de Arizona servidos con el código (125/fonts).
  let vector = null;
  let lastT = -1;
  let lastLayout = -1;
  fetch(`${window.hlx.codeBasePath}/fonts/arizona-clock-outlines.json`)
    .then((resp) => (resp.ok ? resp.json() : null))
    .then((json) => {
      if (!json?.styles) return;
      layout.style.transform = '';
      vector = createClockArt(panel, svg, json.styles);
      document.fonts?.ready.then(() => vector.measure());
      new ResizeObserver(() => vector.measure()).observe(panel);
      lastT = -1;
      queue();
    })
    .catch(() => { /* sin contornos: queda el reloj de texto */ });
  onLayout(() => vector?.measure());

  // Cuenta (V13, refreshClock): a partir de la fecha, tiempo transcurrido.
  let elapsedMode = null;
  function refreshClock() {
    if (Number.isNaN(target)) return;
    const now = Date.now();
    const elapsed = now >= target;
    const seconds = elapsed ? Math.floor((now - target) / 1000) : Math.ceil((target - now) / 1000);
    const units = [
      Math.floor(seconds / 86400),
      Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ];
    units.forEach((value, i) => {
      const s = String(value).padStart(2, '0');
      if (digits[i].textContent !== s) digits[i].textContent = s;
    });
    if (elapsed !== elapsedMode) {
      title.textContent = t(elapsed ? 'clock-elapsed' : 'clock-remaining');
      prefix.textContent = t(elapsed ? 'clock-since' : 'clock-until');
      clock.setAttribute('aria-label', t(elapsed ? 'clock-since-label' : 'clock-until-label'));
      elapsedMode = elapsed;
      vector?.measure();
    }
    vector?.tick();
    setTimeout(refreshClock, Math.max(50, 1015 - (Date.now() % 1000)));
  }
  refreshClock();

  // Acercamiento axial con el scroll y salida del reloj (V13, renderChapters).
  onFrame((s) => {
    if (s.t === lastT && s.layoutVersion === lastLayout) return;
    lastT = s.t;
    lastLayout = s.layoutVersion;
    const push = blend(s.t, 0.1, 0.405);
    const zoom = s.reduced ? 1 : 1 / (1 - 0.982 * push);
    const track = s.reduced ? 0 : smooth(push);
    if (vector) vector.camera(zoom, track);
    else layout.style.transform = `scale(${zoom.toFixed(5)})`;
    panel.style.opacity = String(1 - blend(s.t, 0.326, 0.421));
    panel.style.visibility = s.t >= 0.422 ? 'hidden' : 'visible';
    panel.inert = s.t > 0.34;
  });
}
