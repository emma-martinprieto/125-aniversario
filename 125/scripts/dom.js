/* Ayudas de DOM compartidas por los bloques que montan su marcado (header, footer). */

/**
 * Crea un elemento con clase y atributos.
 * @param {string} tag
 * @param {string} [className]
 * @param {Object<string, string>} [attrs]
 * @returns {HTMLElement}
 */
export function el(tag, className, attrs = {}) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
  return node;
}

/**
 * URL de una imagen de DA a través del servicio de medios de EDS (ancho y formato).
 * @param {HTMLImageElement} img
 * @param {string} [format] p. ej. 'webply'; por defecto, la extensión original
 * @param {number} [width]
 * @returns {string}
 */
export function mediaUrl(img, format, width = 2000) {
  const { pathname } = new URL(img.getAttribute('src'), window.location.href);
  const ext = format || pathname.split('.').pop();
  return `${pathname}?width=${width}&format=${ext}&optimize=medium`;
}

/**
 * Los enlaces autorados pueden venir como URL completa a esta misma página
 * (https://…/125/#comunidad): se deja solo el ancla.
 * @param {HTMLAnchorElement} a
 * @returns {string}
 */
export function cleanHref(a) {
  const href = a.getAttribute('href') || '#';
  try {
    const url = new URL(href, window.location);
    const samePage = url.origin === window.location.origin
      && url.pathname === window.location.pathname;
    if (url.hash && samePage) return url.hash;
  } catch { /* href relativo raro: tal cual */ }
  return href;
}
