/*
 * Botón «líquido» del V13 (.liquid-action): etiqueta, disco con el signo y una piel que se
 * funde con el filtro SVG #rm-liquid. Lo usan las historias («Descubre más») y la Comunidad.
 * Estilos en styles.css (.liquid-action).
 */
import { el } from './dom.js';
import { glyph } from './glyphs.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Inserta una vez el filtro que funde la etiqueta y el disco (V13: svg.liquid-defs). */
function ensureFilter() {
  if (document.getElementById('rm-liquid')) return;
  const node = (tag, attrs) => {
    const n = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([name, value]) => n.setAttribute(name, value));
    return n;
  };
  const svg = node('svg', {
    class: 'liquid-defs', width: '0', height: '0', focusable: 'false', 'aria-hidden': 'true',
  });
  const filter = node('filter', {
    id: 'rm-liquid',
    x: '-25%',
    y: '-50%',
    width: '150%',
    height: '200%',
    'color-interpolation-filters': 'sRGB',
  });
  filter.append(
    node('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: '3.1', result: 'soft' }),
    node('feColorMatrix', {
      in: 'soft',
      type: 'matrix',
      values: '1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -8',
      result: 'bridge',
    }),
    node('feComposite', { in: 'SourceGraphic', in2: 'bridge', operator: 'over' }),
  );
  const defs = node('defs', {});
  defs.append(filter);
  svg.append(defs);
  document.body.prepend(svg);
}

/**
 * @param {string} tag 'button' o 'a'
 * @param {string} className clases además de liquid-action
 * @param {Object} [attrs]
 * @param {string} [sign] trazo del signo del disco (por defecto, «+»)
 * @returns {{ action: HTMLElement, label: HTMLElement }}
 */
export default function liquidAction(tag, className, attrs = {}, sign = 'M2 8h12m-6-6v12') {
  ensureFilter();
  const action = el(tag, `${className} liquid-action`.trim(), attrs);
  if (tag === 'button') action.type = 'button';
  const label = el('span', 'dossier-label');
  const disc = el('span', 'dossier-sign', { 'aria-hidden': 'true' });
  disc.append(glyph('0 0 16 16', [sign]));
  const skin = el('span', 'dossier-skin', { 'aria-hidden': 'true' });
  action.append(label, disc, skin);
  return { action, label };
}
