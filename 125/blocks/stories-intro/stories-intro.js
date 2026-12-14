/*
 * Intro de las historias (V13: section.stories-intro) — bloque «Stories Intro».
 *
 * Contenido de la tabla, reconocido por su contenido:
 *   - el titular: el encabezado (o el texto con saltos de línea). Cada línea, un salto
 *     (Mayús+Intro); la palabra en cursiva es el final del titular.
 *   - los otros dos textos, en orden: la entradilla de arriba y el párrafo de abajo.
 *   - una fila con dos iconos (:year-1902: | :year-2027:): los años de los márgenes. Su texto
 *     alternativo es el texto de la celda o, si no hay, el año del nombre del icono.
 *   - una fila con un solo icono (:paper-words:): la textura de papel del fondo.
 *
 * Entra desde la izquierda empujando al patrón (pushPanel, journey.js).
 */
import { el } from '../../scripts/dom.js';
import { onFrame } from '../../scripts/journey.js';

const PAPER_ROWS = 6;

/** Celdas de texto en orden de lectura: sus encabezados y párrafos, o la propia celda. */
function textBlocks(block) {
  return [...block.querySelectorAll(':scope > div > div')]
    .filter((cell) => !cell.querySelector('picture, img, .icon'))
    .flatMap((cell) => {
      const parts = [...cell.querySelectorAll('h1, h2, h3, h4, h5, h6, p')]
        .filter((node) => node.textContent.trim());
      if (parts.length) return parts;
      return cell.textContent.trim() ? [cell] : [];
    });
}

/** Titular en líneas (V13: un span por línea; la cursiva es .intro-ending). */
function buildTitle(source) {
  const title = el('h2', '', { id: 'intro-title' });
  if (!source) return title;
  let line = el('span');
  const lines = [line];
  [...source.childNodes].forEach((node) => {
    if (node.nodeName === 'BR') {
      line = el('span');
      lines.push(line);
      return;
    }
    if (node.nodeName === 'EM' || node.nodeName === 'I') {
      const ending = el('i', 'intro-ending');
      ending.textContent = node.textContent;
      line.append(ending);
      return;
    }
    line.append(node.textContent);
  });
  lines.filter((span) => span.textContent.trim()).forEach((span, i) => {
    if (i) title.append(' ');
    span.normalize();
    title.append(span);
  });
  // Los espacios de los extremos de cada línea los pone el separador.
  title.querySelectorAll(':scope > span').forEach((span) => {
    const first = span.firstChild;
    const last = span.lastChild;
    if (first?.nodeType === Node.TEXT_NODE) first.data = first.data.trimStart();
    if (last?.nodeType === Node.TEXT_NODE) last.data = last.data.trimEnd();
  });
  return title;
}

/** Año del margen: imagen con su texto alternativo. */
function marginYear(cell, side) {
  const img = cell?.querySelector('img');
  if (!img) return null;
  const name = img.dataset.iconName || '';
  img.alt = cell.textContent.trim() || name.match(/\d{4}/)?.[0] || '';
  img.removeAttribute('width');
  img.removeAttribute('height');
  img.loading = 'eager';
  const year = el('span', `margin-year margin-year-${side}`);
  year.append(img);
  return year;
}

/**
 * @param {Element} block
 */
export default function decorate(block) {
  const texts = textBlocks(block);
  const heading = texts.find((node) => /^H[1-6]$/.test(node.nodeName))
    || texts.find((node) => node.querySelector('br'))
    || texts[1];
  const [overlineSource, deckSource] = texts.filter((node) => node !== heading);

  const iconRows = [...block.querySelectorAll(':scope > div')]
    .map((row) => [...row.children].filter((cell) => cell.querySelector('img')))
    .filter((cells) => cells.length);
  const years = iconRows.find((cells) => cells.length >= 2) || [];
  const paperImg = iconRows.find((cells) => cells.length === 1)?.[0].querySelector('img');

  const intro = el('section', 'stories-intro', { id: 'stories-intro' });
  intro.inert = true;
  const paper = el('div', 'intro-paper', { 'aria-hidden': 'true' });
  if (paperImg) paper.style.setProperty('--paper-tile', `url("${paperImg.getAttribute('src')}")`);
  paper.append(...Array.from({ length: PAPER_ROWS }, () => el('i')));

  const body = el('div', 'intro-body');
  if (overlineSource) {
    const overline = el('p', 'overline');
    overline.textContent = overlineSource.textContent.trim();
    body.append(overline);
  }
  const title = buildTitle(heading);
  body.append(title);
  if (title.textContent.trim()) intro.setAttribute('aria-labelledby', 'intro-title');
  if (deckSource) {
    const deck = el('p', 'intro-deck');
    deck.textContent = deckSource.textContent.trim();
    body.append(deck);
  }

  intro.append(paper);
  const left = marginYear(years[0], 'left');
  const right = marginYear(years[1], 'right');
  if (left) intro.append(left);
  intro.append(body);
  if (right) intro.append(right);
  intro.style.setProperty('--text-progress', '1');
  block.replaceChildren(intro);

  // Paso horizontal patrón → intro (V13, frame del capítulo sticky).
  let lastPush = -1;
  let lastReduced = null;
  onFrame((s) => {
    const { pushPanel, reduced } = s;
    if (pushPanel === lastPush && reduced === lastReduced) return;
    lastPush = pushPanel;
    lastReduced = reduced;
    intro.style.visibility = pushPanel > 0 ? 'visible' : 'hidden';
    if (reduced) {
      intro.style.transform = 'none';
      intro.style.opacity = String(pushPanel);
    } else {
      intro.style.opacity = '1';
      intro.style.transform = `translate3d(${((pushPanel - 1) * 100).toFixed(4)}%,0,0)`;
    }
    intro.inert = pushPanel < 0.995;
  });
}
