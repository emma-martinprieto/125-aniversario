/*
 * Comunidad Madridista (V13: section.rm-join#comunidad) — bloque «Join», sin formulario.
 *
 * Contenido de la tabla, reconocido por su contenido:
 *   - 1.er encabezado: el titular. La cursiva marca el final («historia imposible»).
 *   - 1.er párrafo: el texto que lo acompaña.
 *   - 2.º encabezado y 2.º párrafo: el título y el texto de la tarjeta.
 *   - un enlace: el botón de la tarjeta (su texto y su URL; # si aún no hay URL).
 *   - imágenes: las miniaturas que orbitan en el fondo (hasta 12, en tres anillos).
 *   - :paper-words: la textura de papel del fondo.
 */
import { el, cleanHref, mediaUrl } from '../../scripts/dom.js';
import liquidAction from '../../scripts/liquid.js';

const ARROW = 'M2 8h12m-5-5 5 5-5 5';
// Tres anillos de cuatro miniaturas (V13, .orbit-print): ángulo de partida e inclinación.
const RINGS = [
  {
    angles: [18, 112, 211, 301], tilts: [-7, 4, 9, -3], revolution: 360, period: 76,
  },
  {
    angles: [-47, 44, 138, 238], tilts: [4, 9, -3, -7], revolution: -360, period: 98,
  },
  {
    angles: [-12, 75, 174, 257], tilts: [9, -3, -7, 4], revolution: 360, period: 128,
  },
];

/** Encabezado con su cursiva (em) y sin otros formatos. */
function headingWithEnding(source, tag, id) {
  const heading = el(tag, '', id ? { id } : {});
  if (!source) return heading;
  [...source.childNodes].forEach((node) => {
    if (node.nodeName === 'EM' || node.nodeName === 'I') {
      const em = el('em');
      em.textContent = node.textContent;
      heading.append(em);
    } else heading.append(node.textContent);
  });
  return heading;
}

function orbit(images) {
  const field = el('div', 'story-orbit', { 'aria-hidden': 'true' });
  if (!images.length) return field;
  RINGS.forEach((ring, r) => {
    ring.angles.forEach((angle, i) => {
      const source = images[(r * ring.angles.length + i) % images.length];
      const print = el('i', `orbit-print ring-${r}`);
      print.style.setProperty('--angle', `${angle}deg`);
      print.style.setProperty('--revolution', `${ring.revolution}deg`);
      print.style.setProperty('--tilt', `${ring.tilts[i]}deg`);
      print.style.setProperty('--period', `${ring.period}s`);
      const img = el('img', '', {
        loading: 'lazy', decoding: 'async', alt: '', src: mediaUrl(source, 'webply', 500),
      });
      print.append(img);
      field.append(print);
    });
  });
  const sync = (on) => field.classList.toggle('is-visible', on && !document.hidden);
  let inView = false;
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    sync(inView);
  }).observe(field);
  document.addEventListener('visibilitychange', () => sync(inView));
  return field;
}

/**
 * @param {Element} block
 */
export default function decorate(block) {
  const headings = [...block.querySelectorAll('h1, h2, h3, h4, h5, h6')]
    .filter((node) => node.textContent.trim());
  const texts = [...block.querySelectorAll('p')]
    .filter((p) => p.textContent.trim() && !p.querySelector('a, img, picture, .icon'));
  const link = [...block.querySelectorAll('a[href]')].find((a) => !a.querySelector('img'));
  const images = [...block.querySelectorAll('picture img')];
  const paperImg = block.querySelector('.icon img');

  const root = block.closest('.section') || block;
  root.setAttribute('aria-labelledby', 'rm-join-title');

  const paper = el('div', 'intro-paper community-paper', { 'aria-hidden': 'true' });
  if (paperImg) paper.style.setProperty('--paper-tile', `url("${paperImg.getAttribute('src')}")`);
  paper.append(...Array.from({ length: 6 }, () => el('i')));

  const wrap = el('div', 'join-wrap');
  const editorial = el('div', 'join-editorial');
  editorial.append(headingWithEnding(headings[0], 'h2', 'rm-join-title'));
  if (texts[0]) {
    const p = el('p');
    p.textContent = texts[0].textContent.trim();
    editorial.append(p);
  }

  const panel = el('div', 'join-panel');
  if (headings[1]) {
    const h3 = el('h3');
    h3.textContent = headings[1].textContent.trim();
    panel.append(h3);
  }
  if (texts[1]) {
    const p = el('p');
    p.textContent = texts[1].textContent.trim();
    panel.append(p);
  }
  if (link) {
    const { action, label } = liquidAction('a', 'join-button', { href: cleanHref(link) }, ARROW);
    label.textContent = link.textContent.trim();
    panel.append(action);
  }
  wrap.append(editorial, panel);

  block.replaceChildren(paper, orbit(images), wrap);
}
