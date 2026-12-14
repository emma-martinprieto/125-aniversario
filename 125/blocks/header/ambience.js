/*
 * Sonido ambiente — V13, script 6, solo con la pista de ambiente (sin cántico ni capas de
 * terceros). La pista es un enlace autorado en /125/nav.
 *
 * - Activado por defecto; la preferencia se guarda en localStorage (rm125.ambience).
 * - No se descarga nada hasta la primera interacción (entrar en la portada, clic, tecla):
 *   el <audio> se crea dentro del propio gesto, para que iOS permita play().
 * - El volumen sigue la presencia del estadio (journey: stadiumGain) y cae a 0 con la
 *   portada cerrada o la pestaña oculta. Si la pista es del mismo origen, el nivel pasa por
 *   Web Audio (iOS ignora audio.volume); si no, por audio.volume.
 */
const KEY = 'rm125.ambience';

/**
 * @param {object} options
 * @param {HTMLButtonElement} options.button botón .sound-switch
 * @param {string} options.src URL de la pista (autorada)
 * @param {(playing: boolean) => void} options.paint pone aria-pressed y los textos
 * @returns {{ perspective: (value: number) => void }}
 */
export default function createAmbience({ button, src, paint: paintButton }) {
  let street = null;
  let enabled = true;
  let opacity = 1;
  let ctx = null;
  let master = null;
  let playPending = false;
  let interacted = false;
  try { enabled = localStorage.getItem(KEY) !== 'off'; } catch { /* sin almacenamiento */ }

  const unlocked = () => {
    const gate = document.getElementById('opening');
    return !gate?.open || gate.dataset.entered === 'true';
  };
  const visible = () => enabled && opacity > 0 && !document.hidden && unlocked();
  const playing = () => enabled
    && (opacity === 0 || (street && !street.paused && (!ctx || ctx.state === 'running')));
  const paint = () => paintButton(Boolean(playing()));

  function makeGraph() {
    if (ctx || !street) return;
    // Un origen distinto sin CORS dejaría el grafo en silencio: entonces, audio.volume.
    if (new URL(src, window.location.href).origin !== window.location.origin) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    let candidate;
    try {
      candidate = new AC();
      const output = candidate.createGain();
      output.gain.value = visible() ? opacity : 0;
      output.connect(candidate.destination);
      candidate.createMediaElementSource(street).connect(output);
      ctx = candidate;
      master = output;
      street.volume = 1;
      ctx.addEventListener('statechange', paint);
    } catch {
      if (candidate && candidate !== ctx) candidate.close().catch(() => {});
    }
  }

  function setLevel() {
    if (!street) return;
    const gain = visible() ? opacity : 0;
    if (ctx) {
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(gain, now, 0.016);
    } else {
      street.volume = gain;
    }
  }

  function stop() {
    street?.pause();
    paint();
  }

  function createStreet() {
    if (street) return;
    street = new Audio();
    street.loop = true;
    street.preload = 'auto';
    street.src = src;
    street.addEventListener('playing', () => {
      if (!visible()) { stop(); return; }
      paint();
    });
    street.addEventListener('pause', paint);
  }

  function start() {
    if (!interacted || !visible()) return;
    createStreet();
    makeGraph();
    setLevel();
    if (ctx && (ctx.state === 'suspended' || ctx.state === 'interrupted')) {
      ctx.resume().then(paint).catch(() => {});
    }
    if (!playPending && street.paused) {
      playPending = true;
      Promise.resolve(street.play()).catch(() => {}).finally(() => {
        playPending = false;
        if (!visible()) stop();
        else paint();
      });
    }
  }

  button.addEventListener('click', () => {
    interacted = true;
    if (playing()) {
      enabled = false;
      setLevel();
      stop();
    } else {
      enabled = true;
      start();
    }
    try { localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch { /* sin almacenamiento */ }
    paint();
  });

  // Cualquier gesto (salvo el propio botón) cuenta como interacción y reintenta si el
  // navegador bloqueó la reproducción.
  ['pointerup', 'click', 'keydown'].forEach((name) => document.addEventListener(name, (e) => {
    if (e.target?.closest?.('.sound-switch')) return;
    interacted = true;
    if (visible() && (!street || street.paused || (ctx && ctx.state !== 'running'))) start();
  }, { capture: true, passive: true }));
  document.addEventListener('rm125:enter', () => { interacted = true; start(); });
  document.addEventListener('visibilitychange', () => {
    setLevel();
    if (document.hidden) stop();
    else start();
  });
  window.addEventListener('pagehide', stop);
  window.addEventListener('pageshow', start);
  window.addEventListener('online', () => { if (visible()) start(); });

  paint();
  return {
    perspective(value) {
      const previous = opacity;
      opacity = Math.max(0, Math.min(1, value));
      if (opacity === previous) return;
      setLevel();
      if (!opacity) stop();
      else if (!previous) start();
    },
  };
}
