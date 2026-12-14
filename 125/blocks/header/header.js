/*
 * Cabecera (#topbar), menú móvil (#phone-menu) y sonido ambiente — V13, scripts 6 y 13.
 *
 * Contenido: fragmento /125/nav (o el metadato Nav). Sin tablas; cada parte se reconoce:
 *   - el escudo :escudo-125: enlazado (vuelta al inicio)  → centro de la cabecera
 *   - la lista de enlaces a capítulos                      → mitad izquierda / mitad derecha
 *   - el enlace a la pista de audio (.mp4, .m4a, .mp3…)    → botón de sonido; su texto es el rótulo
 *   - una imagen                                           → fondo del menú móvil
 *   - (opcional) un enlace cuyo texto es lang-es o lang-en → ese idioma pasa a ser enlace
 * Textos (hoja /125/placeholders): header-nav, header-home, menu-title, menu-open,
 * menu-close, menu-dismiss, sound-on, sound-off, lang-group, lang-es, lang-es-name,
 * lang-en, lang-en-name.
 * El recorrido (journey) da la opacidad, la paleta (noche, papel, tinta), el paso de
 * capítulo y el enlace activo; el sonido sigue la presencia del estadio.
 */
import { getMetadata } from '../../scripts/aem.js';
import { loadFragment } from '../fragment/fragment.js';
import { glyph, inlineIcon } from '../../scripts/glyphs.js';
import { el, cleanHref } from '../../scripts/dom.js';
import { loadPlaceholders, sitePath, t } from '../../scripts/placeholders.js';
import { onFrame } from '../../scripts/journey.js';
import createAmbience from './ambience.js';

const PHONE = window.matchMedia('(max-width:700px), (max-width:1000px) and (max-height:520px) and (pointer:coarse)');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
const AUDIO = /\.(mp4|m4a|aac|mp3|ogg|oga|opus|wav)(?:[?#]|$)/i;
/** Idiomas del selector: código y atributo lang de su etiqueta. */
const LANGUAGES = [['es', 'es'], ['en', 'en-GB']];

/** Metadato Nav; si no, /125/nav (o /125/drafts/nav en borradores). */
function navPath() {
  const navMeta = getMetadata('nav');
  return navMeta ? new URL(navMeta, window.location).pathname : sitePath('nav');
}

/** Enlace de capítulo: texto en un <span> (el menú móvil lo anima por líneas). */
function chapterLink(source) {
  const a = el('a', '', { href: cleanHref(source) });
  const line = el('span');
  line.textContent = source.textContent.trim();
  a.append(line);
  return a;
}

/** Fondo del menú: la variante grande de la imagen autorada (con <source> webp). */
function plateUrl(picture) {
  const sources = [...picture.querySelectorAll('source[type="image/webp"]')];
  const big = sources.find((s) => s.media) || sources[0];
  return big?.srcset.split(/\s+/)[0] || picture.querySelector('img')?.src || '';
}

function soundButton(caption) {
  const button = el('button', 'sound-switch', { type: 'button', 'aria-pressed': 'false', id: 'stadium-sound' });
  button.append(glyph('0 0 24 24', [
    'M3 9h4l5-4v14l-5-4H3Z',
    { d: 'M15.5 8.5a5 5 0 0 1 0 7m2.8-10a9 9 0 0 1 0 13', className: 'sound-waves' },
    { d: 'm16 9 5 6m0-6-5 6', className: 'sound-off' },
  ]));
  const label = el('span', 'sound-caption');
  label.textContent = caption;
  button.append(label);
  return button;
}

/**
 * Selector de idioma «ES / EN». Sin enlace autorado, cada idioma es un botón que solo
 * marca el activo (aria-pressed) y no hace nada; con enlace en /125/nav (texto lang-es
 * o lang-en), es un enlace a esa versión, y el activo lleva aria-current.
 * @param {Object<string, string>} hrefs código de idioma → URL autorada
 */
function languageSwitch(hrefs) {
  const active = (document.documentElement.lang || LANGUAGES[0][0]).slice(0, 2);
  const group = el('div', 'rm-language', { role: 'group', 'aria-label': t('lang-group') });
  LANGUAGES.forEach(([code, lang], index) => {
    if (index) {
      const divider = el('span', 'rm-language-divider', { 'aria-hidden': 'true' });
      divider.textContent = '/';
      group.append(divider);
    }
    const current = code === active;
    const choice = hrefs[code]
      ? el('a', 'rm-language-choice', { href: hrefs[code], hreflang: lang })
      : el('button', 'rm-language-choice', { type: 'button', 'aria-pressed': String(current) });
    if (hrefs[code] && current) choice.setAttribute('aria-current', 'page');
    choice.lang = lang;
    choice.dataset.rmLanguage = code;
    choice.setAttribute('aria-label', t(`lang-${code}-name`));
    choice.textContent = t(`lang-${code}`);
    group.append(choice);
  });
  return group;
}

/**
 * Menú móvil: en «teléfono» los enlaces, el botón de sonido y el selector de idioma se
 * mueven (no se duplican) al <dialog>; al volver a escritorio, a su sitio.
 */
function phoneMenu(header, topbar, nav, trigger, sound, language, plate) {
  const menu = el('dialog', '', { id: 'phone-menu', 'aria-labelledby': 'menu-heading' });
  const inner = el('div', 'phone-menu-inner');
  const head = el('div', 'phone-menu-head');
  const title = el('h2', '', { id: 'menu-heading' });
  title.textContent = t('menu-title');
  const close = el('button', 'phone-close', { type: 'button', 'aria-label': t('menu-close') });
  close.autofocus = true;
  const dismiss = el('span');
  dismiss.textContent = t('menu-dismiss');
  close.append(dismiss, glyph('0 0 24 24', ['m5 5 14 14m0-14L5 19']));
  head.append(title, close);
  const menuLinks = el('nav', 'phone-links', { 'aria-label': t('menu-title') });
  inner.append(head, menuLinks);
  const audioSlot = sound ? el('div', 'phone-pref', { id: 'menu-audio' }) : null;
  const languageSlot = el('div', 'phone-pref', { id: 'menu-language' });
  const languageLabel = el('span', 'phone-pref-label');
  languageLabel.textContent = t('lang-group');
  languageSlot.append(languageLabel);
  const preferences = el('div', 'phone-preferences');
  preferences.append(...[audioSlot, languageSlot].filter(Boolean));
  inner.append(preferences);
  menu.append(inner);
  if (plate) menu.style.setProperty('--drawer-plate', `url("${plate}")`);
  header.append(menu);

  const transfers = [
    [nav.querySelector('.navleft'), menuLinks],
    [nav.querySelector('.navright'), menuLinks],
    [sound, audioSlot],
    [language, languageSlot],
  ].filter(([node, destination]) => node && destination).map(([node, destination]) => {
    const slot = document.createComment('navigation');
    node.before(slot);
    return { node, slot, destination };
  });

  const focusTrigger = () => {
    if (PHONE.matches && !topbar.inert) trigger.focus({ preventScroll: true });
  };
  const reflect = (open) => {
    trigger.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('menu-open', open);
  };
  let focusAfterClose = null;
  let closing = false;
  let closeTimer;

  function finishClose() {
    clearTimeout(closeTimer);
    closing = false;
    if (menu.open) menu.close();
    menu.classList.remove('drawer-leaving');
    reflect(false);
  }
  function closeMenu(immediate = false) {
    if (!menu.open) return;
    if (immediate === true || REDUCED.matches) { finishClose(); return; }
    if (closing) return;
    closing = true;
    menu.classList.add('drawer-leaving');
    closeTimer = setTimeout(finishClose, 350);
  }

  menu.addEventListener('animationend', (e) => {
    if (closing && e.target === menu && e.animationName === 'drawer-out') finishClose();
  });
  menu.addEventListener('cancel', (e) => { e.preventDefault(); closeMenu(); });
  menu.addEventListener('close', () => {
    if (menu.open) return;
    reflect(false);
    if (focusAfterClose) {
      const fn = focusAfterClose;
      focusAfterClose = null;
      fn();
    } else focusTrigger();
  });
  close.addEventListener('click', () => closeMenu());
  menu.addEventListener('click', (event) => {
    if (event.target !== menu) return;
    const box = menu.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right
      || event.clientY < box.top || event.clientY > box.bottom) closeMenu();
  });
  trigger.addEventListener('click', () => {
    if (menu.open) { closeMenu(); return; }
    menu.showModal();
    reflect(true);
    close.focus({ preventScroll: true });
  });
  menuLinks.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;
    event.preventDefault();
    if (closing) return;
    focusAfterClose = () => {
      if (window.location.hash !== link.hash) window.location.hash = link.hash;
      else target.scrollIntoView({ block: 'start', behavior: REDUCED.matches ? 'instant' : 'smooth' });
      if (link.hash === '#spot') return;
      if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    };
    closeMenu();
  });

  function distribute() {
    if (!PHONE.matches) closeMenu(true);
    transfers.forEach(({ node, slot, destination }) => {
      if (PHONE.matches) destination.append(node);
      else slot.after(node);
    });
  }
  PHONE.addEventListener('change', distribute);
  distribute();
}

/**
 * loads and decorates the header (#topbar)
 * @param {Element} block The header block element
 */
export default async function decorate(block) {
  const path = navPath();
  const [fragment] = await Promise.all([loadFragment(path), loadPlaceholders()]);
  block.textContent = '';
  if (!fragment) return;

  const links = [...fragment.querySelectorAll('a[href]')];
  const brandSource = links.find((a) => a.querySelector('.icon'));
  const soundSource = links.find((a) => AUDIO.test(a.getAttribute('href')));
  const languageSources = LANGUAGES
    .map(([code]) => [code, t(`lang-${code}`)])
    .map(([code, text]) => [code, text && links.find((a) => a.textContent.trim() === text)])
    .filter(([, a]) => a);
  const chapterSources = links.filter((a) => a !== brandSource && a !== soundSource
    && !languageSources.some(([, source]) => source === a));
  const picture = fragment.querySelector('picture');

  const topbar = block;
  topbar.id = 'topbar';
  topbar.classList.add('topbar');

  const nav = el('nav', 'topnav', { 'aria-label': t('header-nav') });
  const left = el('div', 'navside navleft');
  const right = el('div', 'navside navright');
  const half = Math.ceil(chapterSources.length / 2);
  const marks = chapterSources.map(chapterLink);
  left.append(...marks.slice(0, half));
  right.append(...marks.slice(half));

  const brand = el('a', 'brand-home', {
    href: brandSource ? cleanHref(brandSource) : '#',
    'aria-label': t('header-home'),
  });
  const art = el('span', 'brand-art');
  const icon = brandSource?.querySelector('.icon');
  if (icon) {
    icon.replaceChildren(); // sin la <img> de decorateIcons: el SVG va en línea
    art.append(icon);
    inlineIcon(icon, 'brand-crest');
  }
  brand.append(art);

  const trigger = el('button', 'menu-trigger', {
    type: 'button',
    id: 'phone-menu-button',
    'aria-label': t('menu-open'),
    'aria-expanded': 'false',
    'aria-haspopup': 'dialog',
    'aria-controls': 'phone-menu',
  });
  trigger.append(glyph('0 0 32 32', ['M3 8h26M3 16h26M3 24h26']));
  nav.append(left, brand, right, trigger);

  let ambience = null;
  let sound = null;
  if (soundSource) {
    const src = new URL(soundSource.getAttribute('href'), new URL(path, window.location)).href;
    sound = soundButton(soundSource.textContent.trim());
    ambience = createAmbience({
      button: sound,
      src,
      paint: (playing) => {
        const label = t(playing ? 'sound-on' : 'sound-off');
        sound.setAttribute('aria-pressed', String(playing));
        sound.setAttribute('aria-label', label);
        sound.title = label;
      },
    });
    topbar.append(sound);
  }
  topbar.append(nav);
  const language = languageSwitch(Object.fromEntries(languageSources
    .map(([code, a]) => [code, a.getAttribute('href')])));
  topbar.append(language);

  const plate = picture ? plateUrl(picture) : '';
  phoneMenu(block.closest('header') || document.body, topbar, nav, trigger, sound, language, plate);

  // Estado del recorrido
  const tinted = [...marks, sound, language].filter(Boolean);
  let lastNav = null;
  onFrame((s) => {
    topbar.style.setProperty('--nav-opacity', s.navAlpha.toFixed(3));
    topbar.inert = s.navAlpha < 0.08 || s.fullMode;
    topbar.classList.toggle('on-night', s.palette.night);
    topbar.classList.toggle('on-paper', s.palette.paper);
    topbar.classList.toggle('ink-dark', s.palette.ink);
    const crossing = s.pushPanel > 0 && s.pushPanel < 1 && !s.reduced;
    topbar.classList.toggle('chapter-crossing', crossing);
    if (crossing) {
      tinted.forEach((node) => {
        const box = node.getBoundingClientRect();
        node.classList.toggle('over-light', (box.left + box.width * 0.5) < s.pushPanel * window.innerWidth);
      });
    }
    if (lastNav !== s.current) {
      marks.forEach((a) => {
        if (s.current && a.hash === `#${s.current}`) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
      lastNav = s.current;
    }
    ambience?.perspective(s.stadiumGain);
  });
}
