/*
 * Botón de compartir (v14 de la galería), común al lector del muro y al spot (README, «Compartir»).
 *
 * - En táctil, si el navegador tiene navigator.share: el menú nativo del teléfono (el usuario
 *   elige la app). Cerrarlo sin compartir no es un error; si falla por otra causa, el menú propio.
 * - Si no: un menú con WhatsApp, X, Facebook y Copiar enlace, con sus animaciones.
 * - El menú se cierra con Esc, al pulsar fuera, al abrir un enlace, después de copiar y cuando
 *   lo pide quien lo usa (close()).
 *
 * Textos (hoja /125/placeholders): story-share-whatsapp, story-share-x, story-share-facebook,
 * story-share-copy, story-share-copied, story-share-copy-failed y las direcciones
 * story-share-whatsapp-url, story-share-x-url y story-share-facebook-url ({text} y {url}, ya
 * codificados). El nombre del botón y el texto que se comparte los da quien lo usa.
 */
import { loadCSS } from './aem.js';
import { el } from './dom.js';
import { glyph } from './glyphs.js';
import { t } from './placeholders.js';

const TIP_MS = 1600; // lo que dura «Enlace copiado» antes de cerrar el menú (v14)
const FADE_MS = 380; // transición de salida del menú (v14)
const COARSE = window.matchMedia('(pointer: coarse)');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

const ICON = {
  share: ['M16 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'M4 13a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
    'M16 20a3 3 0 1 0 6 0a3 3 0 1 0-6 0', 'm9.6 11.5 6.8-4M9.6 14.5l6.8 4'],
  link: ['M10 13.5a4.2 4.2 0 0 0 6.2.4l2.7-2.7a4.2 4.2 0 0 0-6-6l-1.4 1.4',
    'M14 10.5a4.2 4.2 0 0 0-6.2-.4l-2.7 2.7a4.2 4.2 0 0 0 6 6l1.4-1.4'],
  ok: 'm5 12.5 4.5 4.5L19 7.5',
  // marcas (v14): WhatsApp y X van rellenos; Facebook, en trazo
  whatsapp: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z',
  x: 'M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z',
  facebook: 'M17 2.8h-2.6a4.6 4.6 0 0 0-4.6 4.6v2.7H7.2v3.7h2.6v7.4h3.7v-7.4h2.8l.8-3.7h-3.6V7.6c0-.6.5-1 1-1H17Z',
};
const NETWORKS = [
  ['whatsapp', 'is-fill'],
  ['x', 'is-fill'],
  ['facebook', ''],
];

let menus = 0;

/** Copia al portapapeles; sin permiso (o en navegadores antiguos), con un textarea oculto. */
async function copyText(text, host) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* sigue con el textarea */ }
  const area = el('textarea', '', { readonly: '' });
  area.value = text;
  area.style.cssText = 'position:fixed;opacity:0';
  host.append(area); // dentro del diálogo modal, si lo hay: fuera no se puede seleccionar
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch { /* no se pudo */ }
  area.remove();
  return ok;
}

/**
 * Crea el botón de compartir con su menú.
 * @param {object} options
 * @param {string} options.label nombre del botón y del menú («Compartir esta historia»)
 * @param {() => ({title: string, text: string, url: string} | null)} options.data lo que se
 *   comparte en este momento (null: nada que compartir)
 * @param {string} [options.className] clases extra del contenedor (share-up: menú hacia arriba)
 * @param {string} [options.buttonClass] clases extra del botón (para el estilo de cada barra)
 * @returns {{ root: HTMLElement, button: HTMLButtonElement, close: () => void,
 *   isOpen: () => boolean }}
 */
export default function createShare({
  label, data, className = '', buttonClass = '',
}) {
  loadCSS(`${window.hlx.codeBasePath}/styles/share.css`);
  menus += 1;
  const menuId = `share-menu-${menus}`;
  const root = el('div', ['share', className].filter(Boolean).join(' '));
  const button = el('button', ['share-button', buttonClass].filter(Boolean).join(' '), {
    type: 'button', 'aria-label': label, 'aria-expanded': 'false', 'aria-controls': menuId,
  });
  button.append(glyph('0 0 26 26', ICON.share));
  const menu = el('div', 'share-menu', { id: menuId, role: 'group', 'aria-label': label });
  menu.hidden = true;
  const links = NETWORKS.map(([name, iconClass]) => {
    const link = el('a', `share-${name}`, {
      target: '_blank', rel: 'noopener', 'aria-label': t(`story-share-${name}`),
    });
    link.append(glyph('0 0 24 24', [ICON[name]], iconClass));
    return link;
  });
  const copy = el('button', 'share-copy', { type: 'button', 'aria-label': t('story-share-copy') });
  copy.append(glyph('0 0 24 24', ICON.link, 'is-link'), glyph('0 0 24 24', [ICON.ok], 'is-ok'));
  const tip = el('span', 'share-tip', { role: 'status', 'aria-live': 'polite' });
  menu.append(...links, copy);
  root.append(button, menu, tip);

  const isOpen = () => button.getAttribute('aria-expanded') === 'true';
  let timer = 0;
  let current = null;

  function set(on) {
    clearTimeout(timer);
    const opening = Boolean(on && current);
    if (opening) {
      const vars = { text: encodeURIComponent(current.text), url: encodeURIComponent(current.url) };
      links.forEach((link, k) => {
        link.href = t(`story-share-${NETWORKS[k][0]}-url`, vars);
      });
      copy.classList.remove('done');
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('on'));
    } else if (!menu.hidden) {
      menu.classList.remove('on');
      tip.classList.remove('on');
      timer = setTimeout(() => {
        if (!menu.classList.contains('on')) menu.hidden = true;
      }, REDUCED.matches ? 0 : FADE_MS);
    }
    button.setAttribute('aria-expanded', String(opening));
  }

  const nativeShare = (shared) => COARSE.matches && typeof navigator.share === 'function'
    && (typeof navigator.canShare !== 'function' || navigator.canShare(shared));
  let nativeOpen = false;

  button.addEventListener('click', async () => {
    if (isOpen()) {
      set(false);
      return;
    }
    current = data();
    if (!current) return;
    if (nativeShare(current)) {
      if (nativeOpen) return; // ya está abierto (doble toque)
      nativeOpen = true;
      try {
        await navigator.share(current);
      } catch (error) {
        // Cerrarlo sin compartir (AbortError) no es un error; si falla por otra causa, menú propio.
        if (error?.name !== 'AbortError') set(true);
      } finally {
        nativeOpen = false;
      }
      return;
    }
    set(true);
  });
  copy.addEventListener('click', async () => {
    if (!current) return;
    const ok = await copyText(current.url, root);
    tip.textContent = t(ok ? 'story-share-copied' : 'story-share-copy-failed');
    tip.classList.add('on');
    copy.classList.toggle('done', ok);
    clearTimeout(timer);
    timer = setTimeout(() => set(false), TIP_MS);
  });
  menu.addEventListener('click', (e) => {
    if (e.target.closest('a')) setTimeout(() => set(false), 150);
  });
  // Pulsar fuera lo cierra (también dentro de un diálogo modal: el evento llega al documento).
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !root.contains(e.target)) set(false);
  }, true);
  // Esc cierra el menú y no lo que lo contiene (el lector, la pantalla completa simulada).
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    set(false);
    button.focus({ preventScroll: true });
  }, true);

  return {
    root, button, close: () => set(false), isOpen,
  };
}
