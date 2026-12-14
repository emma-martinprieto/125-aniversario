/*
 * Pie del club (#club-footer) — V13.
 *
 * Contenido: fragmento /125/footer (o el metadato Footer). Sin tablas; cada parte se reconoce:
 *   - el escudo :escudo-125: enlazado (vuelta al inicio)     → marca
 *   - un párrafo de texto («Real Madrid Club de Fútbol»)     → nombre junto al escudo
 *   - un párrafo con un enlace («Volver arriba» → #inicio)   → botón de volver arriba
 *   - cada encabezado seguido de una lista de enlaces        → una columna del pie
 *   - una lista de enlaces sin encabezado                    → enlaces legales
 *   - un párrafo con © («Real Madrid ©»)                     → copyright; el año lo pone el código
 *   - una imagen                                             → fondo del pie
 * Textos (hoja /125/placeholders): footer-home, footer-nav, footer-legal.
 */
import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import { glyph, inlineIcon } from '../../scripts/glyphs.js';
import { el, cleanHref } from '../../scripts/dom.js';
import { loadPlaceholders, sitePath, t } from '../../scripts/placeholders.js';

/** Metadato Footer; si no, /125/footer (o /125/drafts/footer en borradores). */
function footerPath() {
  const footerMeta = getMetadata('footer');
  return footerMeta ? new URL(footerMeta, window.location).pathname : sitePath('footer');
}

/** Copia un enlace autorado (solo href y texto). */
function plainLink(source) {
  const a = el('a', '', { href: cleanHref(source) });
  a.textContent = source.textContent.trim();
  return a;
}

/** Recorre el fragmento y separa sus partes por contenido. */
function readFragment(fragment) {
  const parts = {
    home: null, name: '', back: null, columns: [], legal: [], copyright: '', picture: null,
  };
  let column = null;
  const nodes = [...fragment.querySelectorAll('.default-content-wrapper > *')];
  nodes.forEach((node) => {
    const picture = node.querySelector('picture') || (node.matches('picture') ? node : null);
    if (picture) {
      parts.picture ||= picture;
      return;
    }
    if (/^H[1-6]$/.test(node.tagName)) {
      column = { title: node.textContent.trim(), links: [] };
      parts.columns.push(column);
      return;
    }
    if (node.matches('ul, ol')) {
      const links = [...node.querySelectorAll('a[href]')];
      if (column && !column.links.length) column.links = links;
      else parts.legal.push(...links);
      column = null;
      return;
    }
    column = null;
    const text = node.textContent.trim();
    const link = node.querySelector('a[href]');
    if (link?.querySelector('.icon')) parts.home ||= link;
    else if (text.includes('©')) parts.copyright ||= text;
    else if (link) parts.back ||= link;
    else if (text) parts.name ||= text;
  });
  return parts;
}

function buildMark({ home, name, back }) {
  const mark = el('div', 'footer-mark');
  if (home) {
    const a = el('a', 'footer-home', { href: cleanHref(home), 'aria-label': t('footer-home') });
    const icon = home.querySelector('.icon');
    icon.replaceChildren(); // sin la <img> de decorateIcons: el SVG va en línea
    a.append(icon);
    inlineIcon(icon, 'footer-crest');
    mark.append(a);
  }
  if (name) {
    const span = el('span');
    span.textContent = name;
    mark.append(span);
  }
  if (back) {
    const a = el('a', 'back-top', { href: cleanHref(back) });
    const label = el('span');
    label.textContent = back.textContent.trim();
    a.append(label, glyph('0 0 24 24', ['M12 20V4m-6 6 6-6 6 6']));
    mark.append(a);
  }
  return mark;
}

function buildNav(columns) {
  const nav = el('nav', 'footer-nav', { 'aria-label': t('footer-nav') });
  columns.forEach(({ title, links }) => {
    const group = el('div');
    const heading = el('h3');
    heading.textContent = title;
    const list = el('ul');
    links.forEach((source) => {
      const item = el('li');
      item.append(plainLink(source));
      list.append(item);
    });
    group.append(heading, list);
    nav.append(group);
  });
  return nav;
}

function buildLegal({ copyright, legal }) {
  const row = el('div', 'footer-legal');
  const owner = el('span');
  const year = el('span', '', { 'data-footer-year': '' });
  year.textContent = new Date().getFullYear();
  // El año autorado, si lo hay, se sustituye por el actual.
  owner.append(`${copyright.replace(/\s*\d{4}\s*$/, '')} `, year);
  const nav = el('nav', '', { 'aria-label': t('footer-legal') });
  nav.append(...legal.map(plainLink));
  row.append(owner, nav);
  return row;
}

/**
 * @param {Element} block
 */
export default async function decorate(block) {
  const [fragment] = await Promise.all([loadFragment(footerPath()), loadPlaceholders()]);
  block.textContent = '';
  if (!fragment) return;

  const parts = readFragment(fragment);
  block.id = 'club-footer';
  block.classList.add('club-footer');

  if (parts.picture) {
    const plate = el('div', 'footer-plate', { 'aria-hidden': 'true' });
    parts.picture.querySelector('img')?.setAttribute('alt', '');
    plate.append(parts.picture);
    block.append(plate);
  }
  block.append(buildMark(parts));
  if (parts.columns.length) block.append(buildNav(parts.columns));
  if (parts.copyright || parts.legal.length) block.append(buildLegal(parts));
}
