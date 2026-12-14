/*
 * El spot del prólogo (V13: #film-stage) — bloque «Film».
 *
 * Contenido de la tabla, reconocido por su contenido:
 *   - un enlace al vídeo (.mp4, .webm, .mov, .m4v): el spot
 *   - una imagen: el póster; su texto alternativo describe el vídeo
 * Textos (hoja /125/placeholders): film-label, film-play, film-pause, film-full,
 * film-exit-full, film-position, film-next, rotate-enjoying, rotate-turn, rotate-stay.
 *
 * El recorrido (journey) decide cuándo el spot ocupa el prólogo: entonces se reproduce
 * (mudo, como en el V13) y responde al scroll. El vídeo y el póster no se piden hasta que
 * el usuario se acerca al spot, para no competir con el LCP del estadio.
 */
import { glyph, scrollGlyph } from '../../scripts/glyphs.js';
import { el, mediaUrl } from '../../scripts/dom.js';
import { loadPlaceholders, t } from '../../scripts/placeholders.js';
import {
  blend, clamp, ramp, onFrame, queue, setFlag,
} from '../../scripts/journey.js';

const VIDEO = /\.(mp4|webm|mov|m4v)(?:[?#]|$)/i;
const SVG_NS = 'http://www.w3.org/2000/svg';
const PHONE = window.matchMedia('(max-width:700px), (max-width:1000px) and (max-height:520px) and (pointer:coarse)');
const PORTRAIT = window.matchMedia('(orientation:portrait)');
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');

/** Móvil girándose (aviso de vertical): el dibujo del V13. */
function rotateGlyph() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 50 62');
  svg.setAttribute('aria-hidden', 'true');
  const body = document.createElementNS(SVG_NS, 'g');
  body.setAttribute('class', 'rotate-phone-body');
  const rect = document.createElementNS(SVG_NS, 'rect');
  Object.entries({
    x: 14, y: 6, width: 22, height: 36, rx: 3.5,
  }).forEach(([k, v]) => rect.setAttribute(k, v));
  const speaker = document.createElementNS(SVG_NS, 'path');
  speaker.setAttribute('d', 'M21 10h8m-7 27h6');
  body.append(rect, speaker);
  const hand = document.createElementNS(SVG_NS, 'path');
  hand.setAttribute('opacity', '.75');
  hand.setAttribute('d', 'M11 45c-1-2-2-3-3-2-2 1-1 3 0 5l5 8c1 2 4 3 8 3h7c4 0 6-3 7-7l2-9m-17 6-3-5c-1-2-3-2-4-1-1 1-1 2 0 4l2 4');
  svg.append(body, hand);
  return svg;
}

const fmt = (time) => {
  const s = Math.floor(Math.max(0, time || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * @param {Element} block
 */
export default async function decorate(block) {
  await loadPlaceholders();
  const source = [...block.querySelectorAll('a[href]')].find((a) => VIDEO.test(a.getAttribute('href')))
    || block.querySelector('a[href]');
  const poster = block.querySelector('img');

  const stage = el('section', 'film-stage', { id: 'film-stage', 'aria-label': t('film-label') });
  stage.inert = true;
  const film = el('video', '', {
    id: 'anniversary-film', playsinline: '', muted: '', preload: 'metadata',
  });
  film.muted = true;
  film.defaultMuted = true;
  if (poster?.getAttribute('alt')) film.setAttribute('aria-label', poster.getAttribute('alt'));

  const notice = el('aside', 'rotate-note', { id: 'rotate-note' });
  notice.hidden = true;
  const noticeCopy = el('div');
  const enjoying = el('p');
  enjoying.textContent = t('rotate-enjoying');
  const turn = el('p');
  turn.textContent = t('rotate-turn');
  const stay = el('button', 'rotate-continue', { type: 'button' });
  stay.textContent = t('rotate-stay');
  noticeCopy.append(enjoying, turn, stay);
  notice.append(rotateGlyph(), noticeCopy);

  const toggle = el('button', 'media-btn', { type: 'button', id: 'film-toggle', 'aria-label': t('film-play') });
  toggle.append(glyph('0 0 24 24', ['m8 5 11 7-11 7Z'], 'play-ico'), glyph('0 0 24 24', ['M9 5v14m6-14v14'], 'pause-ico'));
  const seek = el('input', '', {
    type: 'range', min: '0', max: '1000', step: '1', value: '0', id: 'film-seek', 'aria-label': t('film-position'),
  });
  const timeText = el('span', '', { id: 'film-time' });
  const expand = el('button', 'media-btn', { type: 'button', id: 'fullscreen', 'aria-label': t('film-full') });
  expand.append(glyph('0 0 24 24', ['M3.5 9V3.5H9m6 0h5.5V9m0 6v5.5H15m-6 0H3.5V15']));
  const strip = el('div', 'film-strip');
  strip.append(toggle, seek, timeText, expand);
  const next = el('a', 'film-next journey-link', { href: '#aniversario', 'aria-label': t('film-next') });
  next.append(scrollGlyph());
  const desk = el('div', 'film-desk');
  desk.append(strip, next);
  stage.append(film, notice, desk);
  block.replaceChildren(stage);

  // Vídeo y póster: se piden al acercarse al spot o al pulsar reproducir.
  let sourced = false;
  function ensureSource() {
    if (sourced) return;
    sourced = true;
    if (poster) film.poster = mediaUrl(poster, 'webply');
    if (source) film.src = source.getAttribute('href');
  }

  // Reproducción y scrub con el scroll (V13, script 12).
  let filmActive = false;
  let pausedByUser = false;
  let seeking = false;
  let shouldResume = false;
  let seekTimer = 0;
  let lastSeek = 0;
  let lastFraction = 0;
  let resumeOnTurn = false;
  let beforeSeek = false;

  const fullElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  const isFull = () => {
    const full = fullElement();
    return Boolean((full && (full === stage || full === film))
      || stage.classList.contains('expanded-film'));
  };

  function updateControls() {
    const duration = Number.isFinite(film.duration) ? film.duration : 10;
    const moving = (!film.paused && !film.ended) || (shouldResume && !pausedByUser);
    toggle.classList.toggle('is-playing', moving);
    toggle.setAttribute('aria-label', t(moving ? 'film-pause' : 'film-play'));
    if (!seeking) seek.value = Math.round(((film.currentTime || 0) / duration) * 1000);
    seek.style.setProperty('--played', `${Number(seek.value) / 10}%`);
    const text = `${fmt(film.currentTime)} / ${fmt(duration)}`;
    timeText.textContent = text;
    seek.setAttribute('aria-valuetext', text);
  }

  function setTime(value) {
    if (!Number.isFinite(film.duration) || film.readyState < 1 || !Number.isFinite(value)) return;
    try {
      film.currentTime = clamp(value, 0, Math.max(0, film.duration - 0.04));
    } catch { /* aún sin datos */ }
  }

  function playFilm() {
    if (!filmActive || document.hidden) return;
    ensureSource();
    if (film.ended) setTime(0);
    const attempt = film.play();
    if (attempt) attempt.catch(updateControls);
  }

  function visibility(on) {
    filmActive = on;
    stage.inert = !on;
    if (on) {
      if (!pausedByUser && !REDUCED.matches) playFilm();
    } else {
      film.pause();
      clearTimeout(seekTimer);
      shouldResume = false;
    }
  }

  function scrubWithScroll(fraction) {
    if (pausedByUser || seeking || REDUCED.matches || film.readyState < 1
      || document.fullscreenElement || stage.classList.contains('expanded-film')) return;
    const value = fraction * film.duration;
    if (!Number.isFinite(value)) return;
    shouldResume = true;
    if (!film.paused) film.pause();
    const now = performance.now();
    if (now - lastSeek > 70 && Math.abs(film.currentTime - value) > 0.09) {
      setTime(value);
      lastSeek = now;
    }
    clearTimeout(seekTimer);
    seekTimer = setTimeout(() => {
      if (!filmActive || !shouldResume || pausedByUser || seeking) return;
      setTime(lastFraction * film.duration);
      shouldResume = false;
      playFilm();
    }, 145);
  }

  onFrame((s) => {
    const { p } = s;
    if (p >= 0.2) ensureSource();
    const filmOpacity = blend(p, 0.407, 0.635);
    const pace = s.reduced ? 0 : 1;
    if (!s.fullMode && s.isFilm !== filmActive) visibility(s.isFilm);
    stage.style.opacity = s.fullMode ? '1' : String(filmOpacity);
    stage.style.translate = s.fullMode ? 'none' : `0 ${(3.2 * (1 - filmOpacity) * pace).toFixed(3)}%`;
    stage.style.setProperty('--desk-alpha', String(s.fullMode ? 1 : blend(p, 0.54, 0.64)));
    lastFraction = ramp(p, 0.652, 0.978);
    if (s.isFilm && s.prevY !== null && s.y !== s.prevY && p > 0.652 && p < 0.98) {
      scrubWithScroll(lastFraction);
    }
    if (resumeOnTurn) {
      resumeOnTurn = false;
      if (s.isFilm && film.paused && !pausedByUser && !REDUCED.matches && !seeking) playFilm();
    }
  });

  // Al girar el móvil en el spot, se reanuda donde iba (V13, resumeFilmOnTurn).
  document.addEventListener('rm125:turn', ({ detail }) => {
    if (detail.zone !== 'prologue' || !filmActive || detail.vertical) return;
    clearTimeout(seekTimer);
    shouldResume = false;
    resumeOnTurn = !pausedByUser && !REDUCED.matches && !seeking;
  });

  toggle.addEventListener('click', () => {
    clearTimeout(seekTimer);
    if (!film.paused || shouldResume) {
      pausedByUser = true;
      shouldResume = false;
      film.pause();
    } else {
      pausedByUser = false;
      playFilm();
    }
    updateControls();
  });
  seek.addEventListener('pointerdown', () => {
    seeking = true;
    beforeSeek = !film.paused || shouldResume;
    shouldResume = false;
    clearTimeout(seekTimer);
    film.pause();
  });
  seek.addEventListener('input', () => {
    setTime((Number(seek.value) / 1000) * film.duration);
    updateControls();
  });
  function finishSeek() {
    if (!seeking) return;
    seeking = false;
    if (beforeSeek && !pausedByUser) playFilm();
    updateControls();
  }
  ['pointerup', 'pointercancel', 'change', 'blur'].forEach((name) => seek.addEventListener(name, finishSeek));
  ['timeupdate', 'playing', 'play', 'pause', 'ended', 'loadedmetadata', 'seeked']
    .forEach((name) => film.addEventListener(name, updateControls));

  // Pantalla completa: nativa, la del vídeo en iOS o, si no hay, el escenario a toda la ventana.
  function fullControls() {
    const full = isFull();
    expand.setAttribute('aria-label', t(full ? 'film-exit-full' : 'film-full'));
    expand.setAttribute('aria-pressed', String(full));
    setFlag('fullMode', full);
    queue();
  }
  expand.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
      else if (stage.classList.contains('expanded-film')) stage.classList.remove('expanded-film');
      else if (stage.requestFullscreen) await stage.requestFullscreen();
      else if (stage.webkitRequestFullscreen) stage.webkitRequestFullscreen();
      else if (film.webkitEnterFullscreen) film.webkitEnterFullscreen();
      else stage.classList.add('expanded-film');
    } catch {
      stage.classList.toggle('expanded-film');
    }
    fullControls();
  });
  document.addEventListener('fullscreenchange', fullControls);
  document.addEventListener('webkitfullscreenchange', fullControls);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    stage.classList.remove('expanded-film');
    fullControls();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) film.pause();
    else if (filmActive && !pausedByUser && !REDUCED.matches) playFilm();
  });
  REDUCED.addEventListener('change', () => {
    if (REDUCED.matches) film.pause();
    queue();
  });

  // Aviso de girar el móvil (V13, script 13): solo en teléfono y en vertical.
  let dismissed = false;
  function setRotationHint() {
    notice.hidden = dismissed || !PHONE.matches || !PORTRAIT.matches;
    if (document.activeElement === stay && notice.hidden) toggle.focus({ preventScroll: true });
  }
  stay.addEventListener('click', () => {
    dismissed = true;
    setRotationHint();
    toggle.focus({ preventScroll: true });
  });
  PORTRAIT.addEventListener('change', () => {
    if (!PORTRAIT.matches && !stage.inert) dismissed = true;
    setRotationHint();
  });
  PHONE.addEventListener('change', setRotationHint);
  setRotationHint();
  updateControls();
}
