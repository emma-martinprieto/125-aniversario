/*
 * Estadio del prólogo (V13: .stadium-parallax y .hero-lockup) — bloque «Stadium Hero».
 *
 * Contenido de la tabla, reconocido por su contenido:
 *   - 1.ª imagen: la foto aérea del estadio (texto alternativo incluido). Es el LCP.
 *   - 2.ª imagen: la ciudad alrededor (escritorio); 3.ª, opcional: la ciudad en el móvil.
 *   - 1.er texto (o el encabezado, si lo hay): el titular; cada salto de línea
 *     (Mayús + Intro, <br>) es una línea del titular.
 *   - 2.º texto: la entradilla.
 *   - un enlace, opcional: destino de la flecha (por defecto, el ancla del spot).
 *
 * La foto se compone en cuanto existe (fitComposition, la misma cámara del V13), así que el
 * LCP no espera a nada. El relieve WebGL y la vida en miniatura se cargan con import()
 * cuando las fotos ya están cargadas; sin WebGL, o con movimiento reducido, queda la foto.
 */
import { scrollGlyph } from '../../scripts/glyphs.js';
import { el, mediaUrl } from '../../scripts/dom.js';
import { blend, onFrame } from '../../scripts/journey.js';
import { BACKPLATE, fitComposition } from './stadium-geometry.js';

const PHONE = '(max-width:700px), (max-width:1000px) and (max-height:520px) and (pointer:coarse)';

function photoPicture(img, className, sources = []) {
  const picture = el('picture');
  sources.forEach(({ media, image }) => {
    const source = el('source', '', { type: 'image/webp', srcset: mediaUrl(image, 'webply') });
    if (media) source.setAttribute('media', media);
    picture.append(source);
  });
  const photo = el('img', className, { src: mediaUrl(img), alt: img.getAttribute('alt') || '' });
  picture.append(photo);
  return { picture, photo };
}

/** Titular: cada línea autorada (separada por <br>) en su <span>. */
function buildTitle(source) {
  const title = el('h1', 'hero-anniversary-title');
  const lines = [''];
  source?.childNodes.forEach((node) => {
    if (node.nodeName === 'BR') lines.push('');
    else lines[lines.length - 1] += node.textContent;
  });
  lines.map((line) => line.trim()).filter(Boolean).forEach((line, i) => {
    const span = el('span');
    span.textContent = line;
    if (i) title.append(' ');
    title.append(span);
  });
  return title;
}

/**
 * Textos de la tabla en orden de lectura. En DA el texto de una celda llega suelto
 * (EDS lo envuelve en <p>) o como encabezado; las celdas de imagen no cuentan.
 */
function textBlocks(block) {
  return [...block.querySelectorAll(':scope > div > div')].flatMap((cell) => {
    if (cell.querySelector('picture, img')) return [];
    const nodes = [...cell.querySelectorAll('h1, h2, h3, h4, h5, h6, p')];
    if (nodes.length) return nodes.filter((node) => node.textContent.trim());
    return cell.textContent.trim() ? [cell] : [];
  });
}

/**
 * @param {Element} block
 */
export default function decorate(block) {
  // Un solo estadio por página: una segunda tabla con este nombre no pinta otra escena encima.
  if (document.querySelector('.stadium-hero .stadium-scene')) {
    // eslint-disable-next-line no-console
    console.warn('stadium-hero: ya hay un estadio en la página; se ignora esta tabla.');
    block.closest('.stadium-hero-wrapper')?.remove();
    block.remove();
    return;
  }
  const images = [...block.querySelectorAll('img')];
  const texts = textBlocks(block);
  const heading = texts.find((node) => /^H[1-6]$/.test(node.tagName)) || texts[0];
  const deckSource = texts.find((node) => node !== heading);
  const link = block.querySelector('a[href]');
  const [stadium, cityWide, cityPhone] = images;

  const vista = el('div', 'stadium-parallax');
  const scene = el('div', 'stadium-scene', { id: 'stadium-scene' });
  const canvas = el('canvas', 'stadium-canvas', { id: 'stadium-canvas', 'aria-hidden': 'true' });
  let photo = null;
  let city = null;
  if (stadium) {
    const built = photoPicture(stadium, 'stadium-fallback', [{ image: stadium }]);
    photo = built.photo;
    photo.setAttribute('fetchpriority', 'high');
    photo.loading = 'eager';
    scene.append(built.picture);
  }
  if (cityWide) {
    const sources = cityPhone ? [{ media: PHONE, image: cityPhone }] : [];
    sources.push({ image: cityWide });
    const built = photoPicture(cityWide, 'stadium-city', sources);
    city = built.photo;
    city.id = 'stadium-city';
    city.alt = '';
    city.setAttribute('aria-hidden', 'true');
    city.decoding = 'async';
    scene.append(built.picture);
  }
  scene.append(canvas);
  vista.append(scene, el('div', 'stadium-shade', { 'aria-hidden': 'true' }));

  const copy = el('div', 'hero-lockup', { id: 'hero-lockup' });
  const discover = el('a', 'discover', { href: link?.getAttribute('href') || '#spot' });
  discover.append(buildTitle(heading));
  if (deckSource) {
    const deck = el('p', 'hero-anniversary-deck');
    deck.textContent = deckSource.textContent.trim();
    discover.append(deck);
  }
  discover.append(scrollGlyph());
  copy.append(discover);
  // Alto de la cabecera (--head) aunque el header aún no haya cargado.
  const probe = el('span', 'stadium-probe', { 'aria-hidden': 'true' });
  block.replaceChildren(vista, copy, probe);

  // Composición de la foto: entre la cabecera y el titular (V13, resize del script 9).
  const frame = () => block.closest('.prologue-frame') || block;
  let relief = null;
  let layoutKey = '';
  function compose() {
    const outer = frame();
    const w = outer.clientWidth;
    const h = outer.clientHeight;
    const cw = scene.clientWidth;
    const ch = scene.clientHeight;
    if (!cw || !ch || !w || !h) return;
    const nav = document.querySelector('.topnav');
    const logo = nav?.querySelector('.brand-home .brand-art');
    const head = nav?.offsetHeight || probe.offsetHeight;
    const logoHeight = logo?.offsetHeight || 34;
    const key = [w, h, cw, ch, copy.offsetTop, head, logoHeight, window.devicePixelRatio].join('/');
    if (key === layoutKey) return;
    layoutKey = key;
    const view = fitComposition(w, h, head, logoHeight, copy.offsetTop, w <= 700 && h > w, cw, ch);
    scene.style.setProperty('--map-w', `${view.photoH * BACKPLATE.aspect}px`);
    scene.style.setProperty('--map-h', `${view.photoH}px`);
    scene.style.setProperty('--map-y', `${view.cy}px`);
    relief?.resize(cw, ch);
  }

  const observer = new ResizeObserver(compose);
  [scene, copy].forEach((node) => observer.observe(node));
  requestAnimationFrame(() => observer.observe(frame()));
  // La cabecera llega en la fase lazy: se observa en cuanto aparece.
  const watchHeader = new MutationObserver(() => {
    const logo = document.querySelector('.topnav .brand-home .brand-art');
    if (!logo) return;
    watchHeader.disconnect();
    observer.observe(logo.closest('.topnav'));
    observer.observe(logo);
    compose();
  });
  watchHeader.observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', compose, { passive: true });
  document.fonts?.ready.then(compose);
  document.addEventListener('rm125:frame', compose);

  // Salida del estadio con el scroll (V13, prologueState).
  let sceneVisible = true;
  onFrame((s) => {
    const departure = blend(s.p, 0.095, 0.355);
    const pace = s.reduced ? 0 : 1;
    const exposed = departure < 0.999;
    if (exposed !== sceneVisible) {
      sceneVisible = exposed;
      scene.style.visibility = exposed ? 'visible' : 'hidden';
      relief?.setVisible(exposed);
    }
    vista.style.opacity = String(1 - departure);
    vista.style.transform = `translate3d(0,${(-11 * departure * pace).toFixed(3)}%,0)`;
    copy.style.opacity = String(1 - blend(s.p, 0.095, 0.29));
    copy.inert = s.p > 0.275;
    copy.style.translate = `0 ${(-92 * departure * pace).toFixed(2)}px`;
  });

  // Relieve y vida: solo cuando las dos fotos han cargado (después del LCP).
  if (!photo || !city) return;
  const loaded = (img) => (img.complete && img.naturalWidth
    ? Promise.resolve()
    : new Promise((ok) => { img.addEventListener('load', ok, { once: true }); }));
  Promise.all([loaded(photo), loaded(city)])
    .then(() => import('./stadium-relief.js'))
    .then(({ default: startRelief }) => {
      relief = startRelief({
        scene, photo, city, canvas,
      });
      relief.setVisible(sceneVisible);
      layoutKey = '';
      compose();
      relief.resize(scene.clientWidth, scene.clientHeight);
    })
    .catch(() => { /* sin relieve: queda la foto */ });
}
