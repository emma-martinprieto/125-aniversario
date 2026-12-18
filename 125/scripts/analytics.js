/*
 * Eventos de analítica en el adobeDataLayer (el pageLoad sale de head.html; Launch los procesa).
 * Nombres de evento, claves y valores fijos: los de la especificación de analítica. Lo que la
 * especificación no fija está decidido aquí y en el README («Eventos de analítica»): si analítica
 * pide otra cosa, se cambia en este archivo.
 * Solo se envían por una acción del usuario, nunca cuando un vídeo arranca, para o pasa solo.
 */
import { pageLanguage } from './placeholders.js';

/** Valores fijos de los eventos. */
export const ANALYTICS = {
  joinButton: 'become_madridista', // buttonClick del botón de la Comunidad (bloque join)
  joinModule: 'join', // webInteraction.moduleType del buttonClick (no está en la especificación)
  spotModule: 'spot', // moduleType del vídeo del bloque film
  storiesModule: 'stories', // moduleType de las historias del lector del muro
  videoType: 'tutorial', // videoTracking.videoType, tal cual la especificación
  storyId: (position) => `story_${String(position).padStart(2, '0')}`, // videoID de una historia
  noVideoTime: 0, // videoTimeTotal de una historia sin vídeo
  completeWatched: 0.5, // videoComplete: parte del spot reproducida (no arrastrada) desde el final
  durationWait: 5000, // ms que se espera a la duración de un vídeo antes de enviar 0
};

function push(data) {
  window.adobeDataLayer = window.adobeDataLayer || [];
  window.adobeDataLayer.push(data);
}

/** Nombre del archivo sin extensión: `/125/media/spot.mp4` → `spot`. */
export function fileId(href) {
  const name = (href || '').split(/[?#]/)[0].split('/').pop() || '';
  return name.replace(/\.[^.]+$/, '');
}

const durations = new Map();

/**
 * Duración de un vídeo en segundos enteros. Si no la sabe ya el <video> de la página, pide
 * solo los metadatos del archivo (una vez por archivo). 0 si no llega a tiempo.
 * @param {string} href
 * @param {HTMLVideoElement} [video] el <video> que ya lo reproduce, si lo hay
 * @returns {Promise<number>}
 */
export function videoDuration(href, video) {
  if (video && Number.isFinite(video.duration)) return Promise.resolve(Math.round(video.duration));
  if (!href) return Promise.resolve(ANALYTICS.noVideoTime);
  if (!durations.has(href)) {
    durations.set(href, new Promise((resolve) => {
      const probe = document.createElement('video');
      let timer = 0;
      const done = (seconds) => {
        clearTimeout(timer);
        probe.removeAttribute('src');
        probe.load();
        resolve(seconds);
      };
      timer = setTimeout(() => done(0), ANALYTICS.durationWait);
      probe.muted = true;
      probe.preload = 'metadata';
      probe.addEventListener('loadedmetadata', () => done(Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0), { once: true });
      probe.addEventListener('error', () => done(0), { once: true });
      probe.src = href;
    }).then((seconds) => {
      if (!seconds) durations.delete(href); // que se vuelva a intentar la próxima vez
      return seconds;
    }));
  }
  return durations.get(href);
}

/** Clic en el botón de la Comunidad («Continue to Madridistas»). */
export function trackJoinClick() {
  push({
    event: 'buttonClick',
    buttonClick: {
      buttonName: ANALYTICS.joinButton,
    },
    webInteraction: {
      moduleType: ANALYTICS.joinModule,
    },
  });
}

/**
 * Evento de vídeo: videoPlay, videoPause, videoComplete, videoNext o videoPrevious.
 * @param {string} event
 * @param {string} moduleType ANALYTICS.spotModule o ANALYTICS.storiesModule
 * @param {{ name: string, id: string, href?: string, video?: HTMLVideoElement }} media
 *   href vacío: sin vídeo (historia de foto), videoTimeTotal = ANALYTICS.noVideoTime
 */
let order = Promise.resolve(); // los eventos de vídeo salen en el orden de los clics

export function trackVideo(event, moduleType, {
  name, id, href, video,
}) {
  const videoLang = pageLanguage();
  const duration = videoDuration(href, video);
  order = order.then(() => duration).then((videoTimeTotal) => push({
    event,
    webInteraction: {
      moduleType,
    },
    videoTracking: {
      videoName: name || '',
      videoID: id || '',
      videoType: ANALYTICS.videoType,
      videoTimeTotal,
      videoLang,
    },
  }));
  return order;
}
