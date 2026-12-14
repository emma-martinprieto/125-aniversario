/*
 * Historias imposibles (V13: section.story-show#archivo-125) — bloque «Stories».
 *
 * Una fila por historia, en el orden en que se pasan. Columnas:
 *   1 imagen (su alt describe la foto) · 2 etiqueta · 3 título · 4 texto · 5 año ·
 *   6 más (párrafos del detalle) · 7 vídeo (enlace .mp4) · 8 encuadre (opcional).
 * El año vacío se muestra como «Hoy» (story-today). El encuadre es la posición de la foto
 * («49% 39%») y, tras una barra, la del vídeo («49% 39% / 50% 54%»).
 *
 * Pase automático con barra de progreso, transición en cuña, detalle con vídeo («Descubre
 * más»), modo cine en el móvil, gestos y teclado. El vídeo solo se pide al abrir el detalle.
 * Textos (hoja /125/placeholders): story-archive, story-role, story-nav, story-next,
 * story-previous, story-pause, story-play, story-more, story-close, story-video-play,
 * story-video-pause, story-retry, story-today, story-full, story-back, journey-archive-next.
 */
import { el } from '../../scripts/dom.js';
import { glyph, scrollGlyph } from '../../scripts/glyphs.js';
import liquidAction from '../../scripts/liquid.js';
import { loadPlaceholders, t } from '../../scripts/placeholders.js';

const VIDEO = /\.(mp4|mov|m4v)(?:[?#]|$)/i;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)');
const ICON = {
  expand: 'M3.5 9V3.5H9m6 0h5.5V9m0 6v5.5H15m-6 0H3.5V15',
  close: 'm5 5 14 14m0-14L5 19',
  pause: 'M9 5v14m6-14v14',
  play: 'm8 5 11 7-11 7Z',
  previous: 'M19 12H5m7-7-7 7 7 7',
  next: 'M5 12h14m-7-7 7 7-7 7',
};

/** Textos de una celda: sus párrafos (o la celda entera). */
function paragraphs(cell) {
  if (!cell) return [];
  const parts = [...cell.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li')]
    .map((node) => node.textContent.trim())
    .filter(Boolean);
  if (parts.length) return parts;
  const text = cell.textContent.trim();
  return text ? [text] : [];
}

/** Una historia por fila (columnas en el orden del README). */
function readStories(block) {
  return [...block.querySelectorAll(':scope > div')].map((row) => {
    const cells = [...row.children];
    const text = (i) => paragraphs(cells[i]).join(' ');
    const picture = row.querySelector('picture');
    const video = [...row.querySelectorAll('a[href]')]
      .find((a) => VIDEO.test(a.getAttribute('href')));
    const [photoFocus, filmFocus] = text(7).split('/').map((part) => part.trim());
    return {
      picture,
      alt: picture?.querySelector('img')?.getAttribute('alt') || '',
      label: text(1),
      title: text(2),
      body: paragraphs(cells[3]),
      date: text(4),
      more: paragraphs(cells[5]),
      video: video?.getAttribute('href') || '',
      focus: photoFocus || '',
      filmFocus: filmFocus || '',
    };
  }).filter((story) => story.title);
}

/** Lee la etiqueta y el título para dar tiempo a leerlos (V13, timeFor). */
function timeFor(story) {
  const words = [story.label, story.title].filter(Boolean).join(' ').trim().split(/\s+/).length;
  return Math.max(6500, Math.min(11000, Math.round((4 + (words * 60) / 165) * 1000)));
}

/** Vídeo de una historia (V13, makePlayer con un solo .mp4). */
function filmPlayer(layer, src, focus, failed) {
  layer.style.setProperty('--film-focus', focus || '50% 48%');
  layer.setAttribute('aria-busy', 'true');
  let video = null;
  let wanted = false;
  let healthy = false;
  let finished = false;
  let watch = 0;
  const stopWatch = () => { clearTimeout(watch); watch = 0; };
  const remove = () => {
    if (!video) return;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    video = null;
  };
  const fail = () => {
    if (finished) return;
    finished = true;
    stopWatch();
    remove();
    layer.setAttribute('aria-busy', 'false');
    failed();
  };
  const start = () => {
    video.play()?.catch((error) => { if (error.name !== 'AbortError' && wanted) fail(); });
  };
  return {
    play() {
      if (finished || wanted) return;
      wanted = true;
      if (!video) {
        video = el('video', 'story-film', { 'aria-hidden': 'true' });
        video.loop = true;
        video.muted = true;
        video.defaultMuted = true;
        video.playsInline = true;
        video.preload = 'auto';
        video.addEventListener('playing', () => {
          if (healthy || !wanted) return;
          healthy = true;
          stopWatch();
          video.classList.add('is-playing');
          layer.setAttribute('aria-busy', 'false');
        });
        video.addEventListener('error', fail);
        layer.append(video);
        video.src = src;
      }
      start();
      if (!healthy && !watch) watch = setTimeout(fail, 12000);
    },
    pause() {
      if (!wanted) return;
      wanted = false;
      stopWatch();
      video?.pause();
    },
    destroy() {
      wanted = false;
      finished = true;
      stopWatch();
      remove();
      layer.setAttribute('aria-busy', 'false');
    },
  };
}

function iconButton(className, paths, attrs = {}) {
  const button = el('button', className, { type: 'button', ...attrs });
  button.append(glyph('0 0 24 24', paths));
  return button;
}

/**
 * @param {Element} block
 */
export default async function decorate(block) {
  await loadPlaceholders();
  const records = readStories(block);
  block.replaceChildren();
  if (!records.length) return;

  const root = block.closest('.section') || block;
  root.setAttribute('aria-roledescription', t('story-role'));
  root.setAttribute('aria-label', t('story-archive'));
  root.tabIndex = -1;

  // Escenario (V13: .story-stage)
  const stage = el('div', 'story-stage');
  const photos = el('div', 'story-photos');
  const shade = el('div', 'story-shade', { 'aria-hidden': 'true' });
  const fullButton = iconButton('archive-expand', [ICON.expand], { 'aria-label': t('story-full') });
  const cinemaBar = el('div', 'cinema-tools');
  const pauseCinemaButton = iconButton('cinema-toggle', [
    { d: ICON.pause, className: 'cinema-pause' },
    { d: ICON.play, className: 'cinema-play' },
  ]);
  const exitCinemaButton = iconButton('cinema-close', [ICON.close], { 'aria-label': t('story-back') });
  cinemaBar.append(pauseCinemaButton, exitCinemaButton);

  const reading = el('div', 'story-reading');
  const copy = el('article', 'story-copy', { 'aria-labelledby': 'story-title' });
  const label = el('p', 'story-label');
  const title = el('h2', '', { id: 'story-title' });
  const disclosure = el('div', '', { id: 'story-more' });
  disclosure.hidden = true;
  const body = el('div', 'story-body');
  const extra = el('div', 'story-extra');
  disclosure.append(body, extra);
  const { action: sheet, label: sheetLabel } = liquidAction('button', 'story-dossier', {
    'aria-expanded': 'false',
    'aria-controls': 'story-more',
  });
  const retry = el('button', 'story-retry', { type: 'button' });
  retry.hidden = true;
  copy.append(label, title, disclosure, sheet, retry);
  reading.append(copy);

  const controls = el('nav', 'story-controls', { 'aria-label': t('story-nav') });
  const count = el('span', 'story-count', { 'aria-hidden': 'true' });
  const index = el('div', 'story-index');
  const actions = el('div', 'story-actions');
  const previousButton = iconButton('', [ICON.previous], {
    'data-command': 'previous', 'aria-label': t('story-previous'),
  });
  const toggler = iconButton('', [
    { d: ICON.pause, className: 'ss-pause-icon' },
    { d: ICON.play, className: 'ss-play-icon' },
  ], { 'data-command': 'play' });
  const nextButton = iconButton('', [ICON.next], {
    'data-command': 'next', 'aria-label': t('story-next'),
  });
  const onward = el('a', 'archive-next journey-link', {
    href: '#comunidad', 'aria-label': t('journey-archive-next'),
  });
  onward.append(scrollGlyph());
  actions.append(previousButton, toggler, nextButton, onward);
  const hint = el('span', 'story-hint', { 'aria-hidden': 'true' });
  hint.hidden = true;
  controls.append(count, index, actions, hint);
  const status = el('span', 'story-status visually-hidden', {
    'aria-live': 'polite', 'aria-atomic': 'true',
  });

  stage.append(photos, shade, fullButton, cinemaBar, reading, controls, status);
  block.append(stage);

  let current = 0;
  let elapsed = 0;
  let duration = 1;
  let last = null;
  let raf = 0;
  let visible = false;
  let paused = REDUCED.matches;
  let details = false;
  let preview = -1;
  let motion = [];
  let copyMotion = null;
  let activeLayer = null;
  let press = null;
  let ignoreClick = false;
  let keyboard = false;
  let video = null;
  let videoPaused = false;
  let videoFailed = false;
  let expansion = null;
  let cinema = false;
  let pendingFull = false;
  const buttons = [];
  const fills = [];

  /* eslint-disable no-use-before-define */
  function cinemaLabels() {
    const stopped = videoPaused || videoFailed;
    pauseCinemaButton.setAttribute('aria-label', t(stopped ? 'story-video-play' : 'story-video-pause'));
    pauseCinemaButton.classList.toggle('is-stopped', stopped);
  }

  const fullElement = () => document.fullscreenElement || document.webkitFullscreenElement;

  function showCinema(on) {
    cinema = on;
    stage.classList.toggle('is-cinema', on);
    root.classList.toggle('cinema-host', on);
    document.documentElement.classList.toggle('archive-cinema-open', on);
    if (on) {
      stage.setAttribute('role', 'dialog');
      stage.setAttribute('aria-modal', 'true');
      stage.setAttribute('aria-label', records[current].title);
      exitCinemaButton.focus({ preventScroll: true });
    } else {
      ['role', 'aria-modal', 'aria-label'].forEach((name) => stage.removeAttribute(name));
    }
    cinemaLabels();
  }

  function finishCinema() {
    if (!cinema) return;
    showCinema(false);
    pendingFull = false;
    if (details) {
      root.scrollIntoView({ block: 'start', behavior: 'instant' });
      fullButton.focus({ preventScroll: true });
    }
    sync();
  }

  function exitCinema() {
    if (fullElement() === stage) {
      try {
        const leaving = document.exitFullscreen
          ? document.exitFullscreen() : document.webkitExitFullscreen();
        leaving?.catch(finishCinema);
      } catch {
        finishCinema();
      }
    } else finishCinema();
  }

  fullButton.addEventListener('click', async () => {
    if (!details || cinema) return;
    showCinema(true);
    try {
      pendingFull = Boolean(stage.requestFullscreen || stage.webkitRequestFullscreen);
      if (stage.requestFullscreen) await stage.requestFullscreen();
      else if (stage.webkitRequestFullscreen) stage.webkitRequestFullscreen();
      else {
        // iPhone: la superficie nativa del vídeo para los .mp4 16:9.
        const clip = activeLayer.querySelector('video.story-film.is-playing');
        const ratio = clip?.videoHeight ? clip.videoWidth / clip.videoHeight : 0;
        if (clip?.webkitEnterFullscreen && Math.abs(ratio - 16 / 9) < 0.04) {
          clip.addEventListener('webkitendfullscreen', finishCinema, { once: true });
          try {
            clip.webkitEnterFullscreen();
          } catch {
            clip.removeEventListener('webkitendfullscreen', finishCinema);
          }
        }
      }
    } catch {
      pendingFull = false;
    }
    if (cinema) {
      exitCinemaButton.focus({ preventScroll: true });
      playDetail();
    }
  });

  function nativeFullChanged() {
    if (!cinema) return;
    if (fullElement() === stage) pendingFull = true;
    else if (pendingFull) finishCinema();
  }
  document.addEventListener('fullscreenchange', nativeFullChanged);
  document.addEventListener('webkitfullscreenchange', nativeFullChanged);
  exitCinemaButton.addEventListener('click', exitCinema);
  pauseCinemaButton.addEventListener('click', () => { toggle(); cinemaLabels(); });
  document.addEventListener('keydown', (e) => {
    if (!cinema) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      exitCinema();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      (document.activeElement === exitCinemaButton ? pauseCinemaButton : exitCinemaButton).focus();
    }
  }, true);

  // Detalle: texto completo y vídeo (V13, setDetails)
  function removeVideo() {
    const old = video;
    video = null;
    old?.destroy();
    videoPaused = false;
    videoFailed = false;
    retry.hidden = true;
  }

  function playDetail() {
    if (video && !videoPaused && !videoFailed && (visible || cinema) && !document.hidden) {
      video.play();
    }
  }

  function installVideo() {
    removeVideo();
    const story = records[current];
    if (!story.video) return;
    video = filmPlayer(activeLayer, story.video, story.filmFocus, () => {
      if (!details) return;
      videoFailed = true;
      retry.hidden = false;
      sync();
    });
    playDetail();
  }

  function setDetails(on) {
    const wasOpen = details;
    const { top } = copy.getBoundingClientRect();
    if (expansion) {
      expansion.cancel();
      expansion = null;
    }
    details = on;
    sheet.setAttribute('aria-expanded', String(on));
    disclosure.hidden = !on;
    stage.classList.toggle('is-expanded', on);
    sheetLabel.textContent = t(on ? 'story-close' : 'story-more');
    if (on) installVideo();
    else removeVideo();
    copy.scrollTop = 0;
    if (wasOpen !== on) {
      document.dispatchEvent(new CustomEvent('rm125:reading', { detail: on }));
      const shift = top - copy.getBoundingClientRect().top;
      if (on && copy.animate && !REDUCED.matches && Math.abs(shift) > 1) {
        expansion = copy.animate(
          [{ transform: `translateY(${shift}px)` }, { transform: 'translateY(0)' }],
          { duration: 480, easing: 'cubic-bezier(.16,.76,.21,1)' },
        );
      }
    }
  }
  retry.addEventListener('click', () => {
    if (!details) return;
    installVideo();
    sync();
  });

  function positionHint() {
    if (preview < 0) return;
    const box = controls.getBoundingClientRect();
    const target = buttons[preview].getBoundingClientRect();
    hint.textContent = records[preview].title;
    hint.hidden = false;
    const left = Math.max(0, Math.min(
      box.width - hint.offsetWidth,
      target.left - box.left + (target.width - hint.offsetWidth) * 0.5,
    ));
    hint.style.left = `${left}px`;
  }

  function showHint(i) {
    preview = i;
    if (i < 0) hint.hidden = true;
    else positionHint();
    sync();
  }

  function refreshText() {
    const story = records[current];
    label.textContent = [story.date || t('story-today'), story.label].filter(Boolean).join('   /   ');
    title.textContent = story.title.replace(/\b([yaoeu]) (?=\S)/gi, '$1 ');
    body.replaceChildren(...story.body.map((text) => {
      const p = el('p');
      p.textContent = text;
      return p;
    }));
    extra.replaceChildren(...story.more.map((text) => {
      const p = el('p');
      p.textContent = text;
      return p;
    }));
    retry.textContent = t('story-retry');
    sheetLabel.textContent = t(details ? 'story-close' : 'story-more');
    count.textContent = `${String(current + 1).padStart(2, '0')} / ${String(records.length).padStart(2, '0')}`;
    buttons.forEach((segment, i) => {
      segment.setAttribute('aria-label', `${i + 1}. ${records[i].title}`);
      if (i === current) segment.setAttribute('aria-current', 'step');
      else segment.removeAttribute('aria-current');
      let progress = 0;
      if (i < current) progress = 1;
      else if (i === current) progress = elapsed / duration;
      fills[i].style.transform = `scaleX(${progress})`;
    });
    if (preview >= 0) positionHint();
  }

  function makePhoto(story) {
    const frame = el('div', 'story-photo is-current');
    frame.style.setProperty('--focus', story.focus || '50% 40%');
    frame.style.setProperty('--hold', `${duration}ms`);
    if (story.picture) {
      const picture = story.picture.cloneNode(true);
      const image = picture.querySelector('img');
      image.alt = story.alt;
      image.draggable = false;
      image.loading = visible ? 'eager' : 'lazy';
      frame.append(picture);
    }
    return frame;
  }

  // Transición en cuña (V13, animateSlide): el mismo borde recorta la foto que sale
  // y desplaza la que entra.
  function animateSlide(oldLayer, newLayer) {
    motion.forEach((animation) => animation.cancel());
    motion = [];
    copyMotion?.cancel();
    [...photos.children].forEach((layer) => {
      if (layer !== oldLayer && layer !== newLayer) layer.remove();
    });
    if (!oldLayer || REDUCED.matches || !newLayer.animate || !visible) {
      oldLayer?.remove();
      return;
    }
    oldLayer.classList.remove('is-current');
    oldLayer.setAttribute('aria-hidden', 'true');
    oldLayer.style.zIndex = '2';
    newLayer.style.zIndex = '1';
    const transport = { duration: 245, fill: 'both', easing: 'linear' };
    const frames = Array.from({ length: 25 }, (_, i) => {
      const offset = i / 24;
      const p = Math.max(0, Math.min(1, (offset - 0.085) / 0.895));
      const x = 100 * (p < 0.5 ? 4 * p * p * p : 1 - ((-2 * p + 2) ** 3) / 2);
      const slant = 0.85 * Math.sin((Math.PI * x) / 100);
      return { offset, top: x - slant, bottom: x + slant };
    });
    const outgoing = oldLayer.animate(frames.map(({ offset, top, bottom }) => ({
      offset,
      clipPath: `polygon(${top.toFixed(3)}% 0,100% 0,100% 100%,${bottom.toFixed(3)}% 100%)`,
    })), transport);
    const incoming = newLayer.animate(frames.map(({ offset, bottom }) => ({
      offset,
      transform: `translateX(${Math.min(0, bottom - 99.85).toFixed(3)}%)`,
    })), transport);
    const oldImage = oldLayer.querySelector('img');
    const newImage = newLayer.querySelector('img');
    const kick = oldImage?.animate([
      { transform: 'scale(1.015) rotate(0deg)' },
      { transform: 'scale(1.052) rotate(.65deg)', offset: 0.52 },
      { transform: 'scale(1.06) rotate(.85deg)' },
    ], { ...transport, easing: 'cubic-bezier(.27,.55,.3,1)' });
    const parallax = newImage?.animate([
      { transform: 'translateX(4%) scale(1.085)' },
      { transform: 'translateX(0) scale(1)' },
    ], { ...transport, easing: 'cubic-bezier(.2,.66,.23,1)' });
    motion = [outgoing, incoming, kick, parallax].filter(Boolean);
    incoming.onfinish = () => {
      oldLayer.remove();
      newLayer.style.zIndex = '';
      if (activeLayer === newLayer) {
        motion.forEach((animation) => animation.cancel());
        motion = [];
      }
    };
    copyMotion = copy.animate([
      { opacity: 0, translate: '-24px 0', offset: 0 },
      { opacity: 0, translate: '-24px 0', offset: 0.27 },
      { opacity: 1, translate: '0 0', offset: 1 },
    ], { duration: 295, easing: 'cubic-bezier(.2,.7,.25,1)' });
  }

  function go(target, user = false) {
    if (cinema) exitCinema();
    const to = (target + records.length) % records.length;
    const old = activeLayer;
    if (old && current === to && !user) return;
    current = to;
    elapsed = 0;
    last = null;
    duration = timeFor(records[current]);
    const incoming = makePhoto(records[current]);
    activeLayer = incoming;
    photos.append(incoming);
    setDetails(false);
    refreshText();
    animateSlide(old, incoming);
    status.textContent = user ? `${count.textContent}. ${records[current].title}` : '';
    sync();
  }

  const running = () => visible && !document.hidden && !paused && !details && preview < 0;

  function step(now) {
    raf = 0;
    if (!running()) return;
    if (last !== null) elapsed += Math.max(0, now - last);
    last = now;
    if (elapsed >= duration) {
      go(current + 1);
      return;
    }
    fills[current].style.transform = `scaleX(${(elapsed / duration).toFixed(5)})`;
    raf = requestAnimationFrame(step);
  }

  function sync() {
    cinemaLabels();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = null;
    const on = running();
    stage.classList.toggle('is-running', on);
    stage.classList.toggle('is-paused', paused);
    // Con el detalle abierto, el botón manda sobre el vídeo (si la historia lo tiene).
    if (details && records[current].video) {
      const stopped = videoPaused || videoFailed;
      stage.classList.toggle('is-paused', stopped);
      toggler.setAttribute('aria-label', t(stopped ? 'story-video-play' : 'story-video-pause'));
      if (document.hidden || (!visible && !cinema) || videoPaused) video?.pause();
      else playDetail();
    } else toggler.setAttribute('aria-label', t(paused ? 'story-play' : 'story-pause'));
    if (on) raf = requestAnimationFrame(step);
  }

  function toggle() {
    if (details && records[current].video) {
      if (videoFailed) installVideo();
      else videoPaused = !videoPaused;
    } else paused = !paused;
    sync();
  }
  /* eslint-enable no-use-before-define */

  records.forEach((_, i) => {
    const segment = el('button', '', { type: 'button' });
    const fill = el('span', 'story-fill');
    segment.append(fill);
    index.append(segment);
    buttons.push(segment);
    fills.push(fill);
    segment.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') showHint(i); });
    segment.addEventListener('pointerleave', () => {
      if (preview === i && !(keyboard && document.activeElement === segment)) showHint(-1);
    });
    segment.addEventListener('focus', () => { if (keyboard) showHint(i); });
    segment.addEventListener('blur', () => { if (preview === i) showHint(-1); });
    segment.addEventListener('click', () => go(i, true));
  });
  index.style.setProperty('--stories', String(records.length));

  document.addEventListener('keydown', () => { keyboard = true; }, true);
  document.addEventListener('pointerdown', () => { keyboard = false; }, true);
  toggler.addEventListener('click', toggle);
  nextButton.addEventListener('click', () => go(current + 1, true));
  previousButton.addEventListener('click', () => go(current - 1, true));
  sheet.addEventListener('click', () => {
    setDetails(!details);
    sync();
  });
  stage.addEventListener('click', (e) => {
    if (cinema) return;
    if (ignoreClick) {
      ignoreClick = false;
      return;
    }
    if (e.target.closest('button, a, .story-copy, .story-controls')
      || window.getSelection()?.toString()) return;
    go(current + 1, true);
  });
  stage.addEventListener('pointerdown', (e) => {
    press = !cinema && e.pointerType === 'touch' && !e.target.closest('button, a, .story-controls')
      ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null;
  });
  stage.addEventListener('pointercancel', () => { press = null; });
  stage.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    press = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > 1.45 * Math.abs(dy)) {
      ignoreClick = true;
      setTimeout(() => { ignoreClick = false; }, 450);
      go(current + (dx < 0 ? 1 : -1), true);
    }
  });
  root.addEventListener('keydown', (e) => {
    if (cinema) return;
    if (e.key === 'Escape' && details) {
      setDetails(false);
      sheet.focus();
      sync();
      return;
    }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const keys = {
      ArrowRight: current + 1,
      ArrowLeft: current - 1,
      Home: 0,
      End: records.length - 1,
    };
    if (e.key in keys) {
      e.preventDefault();
      go(keys[e.key], true);
      if (index.contains(document.activeElement)) buttons[current].focus();
    } else if (e.key === ' ' && !e.target.closest('button, a')) {
      e.preventDefault();
      toggle();
    }
  });
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('resize', () => { if (preview >= 0) positionHint(); }, { passive: true });
  REDUCED.addEventListener?.('change', () => {
    if (REDUCED.matches) paused = true;
    sync();
  });

  // #historia-01 … abre esa historia.
  const hashStory = () => records.findIndex((_, i) => window.location.hash === `#historia-${String(i + 1).padStart(2, '0')}`);
  function jumpToStory() {
    const found = hashStory();
    if (found < 0) return;
    go(found, true);
    root.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  window.addEventListener('hashchange', jumpToStory);
  go(Math.max(0, hashStory()));
  if (hashStory() >= 0) requestAnimationFrame(jumpToStory);

  function observeVisibility(on) {
    if (visible === on) return;
    visible = on;
    if (!on) showHint(-1);
    sync();
  }
  new IntersectionObserver(
    ([entry]) => observeVisibility(entry.intersectionRatio >= 0.55),
    { threshold: [0, 0.55, 1] },
  ).observe(root);
}
