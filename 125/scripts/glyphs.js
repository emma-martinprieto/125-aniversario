/*
 * Glifos de interfaz (trazos de los controles, no contenido) e iconos SVG autorados.
 * Los trazos son los del V13 y se dibujan con currentColor, así que van en línea.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Crea un SVG de interfaz decorativo.
 * @param {string} viewBox
 * @param {Array<string|{d: string, className: string}>} paths atributos d de cada trazo
 *   (con clase, si el CSS muestra u oculta ese trazo)
 * @param {string} [className]
 * @returns {SVGSVGElement}
 */
export function glyph(viewBox, paths, className) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', viewBox);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (className) svg.setAttribute('class', className);
  paths.forEach((item) => {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', typeof item === 'string' ? item : item.d);
    if (item.className) path.setAttribute('class', item.className);
    svg.append(path);
  });
  return svg;
}

/** Flecha guía hacia abajo («seguir»), la de la portada, el hero y los saltos de capítulo. */
export function scrollGlyph(extraClass) {
  return glyph('0 0 22 38', ['M11 2v31.5m-6.2-6.2L11 33.5l6.2-6.2'], ['scroll-glyph', extraClass].filter(Boolean).join(' '));
}

const icons = new Map();

/**
 * Pone en línea un icono autorado (:nombre: en DA → <span class="icon icon-nombre">),
 * para que herede currentColor y admita animaciones CSS como el SVG del V13.
 * @param {Element} span el span.icon que genera decorateIcons
 * @param {string} [className] clase para el <svg>
 * @returns {Promise<SVGSVGElement|null>}
 */
export async function inlineIcon(span, className) {
  const name = [...(span?.classList || [])].find((c) => c.startsWith('icon-'))?.slice(5);
  if (!name) return null;
  if (!icons.has(name)) {
    icons.set(name, fetch(`${window.hlx.codeBasePath}/icons/${name}.svg`)
      .then((resp) => (resp.ok ? resp.text() : ''))
      .catch(() => ''));
  }
  const text = await icons.get(name);
  const svg = new DOMParser().parseFromString(text, 'image/svg+xml').querySelector('svg');
  if (!svg) return null;
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (className) svg.setAttribute('class', className);
  span.replaceWith(svg);
  return svg;
}
