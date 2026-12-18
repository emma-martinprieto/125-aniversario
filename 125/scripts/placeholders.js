/*
 * Rutas de la landing y textos de interfaz (aria-labels, unidades del reloj, estados de
 * los controles…), que se autoran en la hoja /125/placeholders de DA (columnas Key y Text).
 * fetchPlaceholders es la implementación del boilerplate (aem.js ya no la incluye).
 * No hay textos de reserva en el código: si falta una clave, t() devuelve '' y lo avisa.
 */
import { toCamelCase } from './aem.js';

/** Carpeta de la landing: realmadrid.com/125/. head.html y 404.html la llevan escrita. */
export const SITE_ROOT = '/125';

/** Ruta comparable: sin barra final ni index (/125/ = /125, /125/index = /125). */
export function normalizePath(path) {
  return path.replace(/\/(index(\.html)?)?$/, '') || '/';
}

/** Código del idioma de la página: el de <html lang>, que pone scripts.js. */
export function pageLanguage() {
  return document.documentElement.lang || 'es';
}

/** Portada de la landing. */
export function homePath() {
  return `${SITE_ROOT}/`;
}

/** Ruta de un documento de la landing (nav, footer, placeholders), o de borradores. */
export function sitePath(name) {
  const drafts = `${SITE_ROOT}/drafts/`;
  return window.location.pathname.startsWith(drafts) ? `${drafts}${name}` : `${SITE_ROOT}/${name}`;
}

/**
 * Gets placeholders object.
 * @param {string} [prefix] Location of placeholders
 * @returns {Promise<object>} Window placeholders object
 */
export async function fetchPlaceholders(prefix = 'default') {
  window.placeholders = window.placeholders || {};
  if (!window.placeholders[prefix]) {
    window.placeholders[prefix] = new Promise((resolve) => {
      fetch(`${prefix === 'default' ? '' : prefix}/placeholders.json`)
        .then((resp) => (resp.ok ? resp.json() : {}))
        .then((json) => {
          const placeholders = {};
          (json.data || [])
            .filter((placeholder) => placeholder.Key)
            .forEach((placeholder) => {
              placeholders[toCamelCase(placeholder.Key)] = placeholder.Text;
            });
          window.placeholders[prefix] = placeholders;
          resolve(window.placeholders[prefix]);
        })
        .catch(() => {
          // error loading placeholders
          window.placeholders[prefix] = {};
          resolve(window.placeholders[prefix]);
        });
    });
  }
  return window.placeholders[`${prefix}`];
}

let dictionary = {};
let loading;
const missing = new Set();

/**
 * Carga (una sola vez, compartida entre bloques) la hoja de textos de interfaz.
 * Los bloques la esperan antes de poner sus textos; t() la lee después.
 * @returns {Promise<object>}
 */
export function loadPlaceholders() {
  if (!loading) {
    loading = fetchPlaceholders(SITE_ROOT).then((json) => {
      dictionary = json;
      return dictionary;
    });
  }
  return loading;
}

/**
 * Texto de interfaz de la hoja /125/placeholders.
 * @param {string} key clave de la hoja, tal cual (film-play)
 * @param {object} [vars] valores para los huecos {nombre} del texto
 * @returns {string} el texto, o '' si la clave no existe o está vacía
 */
export function t(key, vars = {}) {
  const value = dictionary[toCamelCase(key)];
  const text = typeof value === 'string' ? value.trim() : '';
  if (!text && !missing.has(key)) {
    missing.add(key);
    // eslint-disable-next-line no-console
    console.warn(`placeholders: falta la clave «${key}» en ${SITE_ROOT}/placeholders`);
  }
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}
