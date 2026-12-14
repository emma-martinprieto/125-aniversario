/*
 * «Imposible hasta que es real» (V13: .pattern-chapter y #pattern-film) — bloque «Pattern».
 *
 * Contenido de la tabla, reconocido por su contenido:
 *   - un enlace al vídeo del claim (.mp4): el lema en blanco sobre negro, en bucle.
 *   - una imagen o icono (:claim-imposible:): la tira del lema para las filas de respaldo.
 *   - un texto: el lema, nombre accesible del capítulo.
 *
 * El vídeo se tiñe en WebGL con el azul del reloj y las filas aparecen de arriba abajo con el
 * scroll. Sin WebGL, sin vídeo o con movimiento reducido quedan las filas de la tira.
 * El vídeo no se pide hasta que el capítulo del reloj avanza hacia el patrón.
 */
import { el } from '../../scripts/dom.js';
import {
  blend, clamp, ramp, smooth, onFrame,
} from '../../scripts/journey.js';

const VIDEO = /\.(mp4|mov|m4v)(?:[?#]|$)/i;
const ROWS = 6;
const PAIRED = window.matchMedia('(max-width:700px) and (orientation:portrait)');
const MOTION = window.matchMedia('(prefers-reduced-motion: reduce)');

const VERT = 'attribute vec2 p; varying vec2 uv; void main(){ uv=0.5+0.5*p;gl_Position=vec4(p,0.,1.);}';
const FRAG = `
  precision mediump float;
  varying vec2 uv;
  uniform sampler2D movie;
  uniform vec2 span; uniform float reveal; uniform float groups;
  void main() {
    vec2 tile = vec2(uv.x, groups > 1.5 ? fract(uv.y*groups) : uv.y);
    vec2 st = vec2(.5)+(tile-.5)*span;
    float ink = smoothstep(.015,.985,texture2D(movie,st).r);
    float row = min(5.,floor((1.-st.y)*6.));
    float shown = smoothstep(row*.105,row*.105+.475,reveal);
    vec3 blue = vec3(43.,56.,96.)/255.;
    gl_FragColor = shown * vec4(blue*ink,ink);
  }`;

/**
 * Pinta los fotogramas del vídeo en el canvas (V13, script del claim).
 * @returns {Function|null} draw(reveal), o null si no hay WebGL.
 */
function createRenderer(canvas, video, stage, fallback) {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
  });
  if (!gl) return null;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    return s;
  };
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const uReveal = gl.getUniformLocation(program, 'reveal');
  const uSpan = gl.getUniformLocation(program, 'span');
  const uGroups = gl.getUniformLocation(program, 'groups');
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fallback(); });

  let uploadedTime = -1;
  const draw = (reveal) => {
    if (video.readyState < 2 || !video.videoWidth || gl.isContextLost()) return;
    try {
      if (video.currentTime !== uploadedTime) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
        uploadedTime = video.currentTime;
      }
      const groups = PAIRED.matches ? 2 : 1;
      const aspect = ((canvas.width / canvas.height) * groups)
        / (video.videoWidth / video.videoHeight);
      gl.uniform1f(uGroups, groups);
      gl.uniform2f(uSpan, Math.min(1, aspect), Math.min(1, 1 / aspect));
      gl.uniform1f(uReveal, reveal);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      stage.classList.add('has-claim-film');
    } catch {
      fallback();
    }
  };
  draw.resize = (w, h) => gl.viewport(0, 0, w, h);
  return draw;
}

/**
 * @param {Element} block
 */
export default function decorate(block) {
  const source = [...block.querySelectorAll('a[href]')]
    .find((a) => VIDEO.test(a.getAttribute('href')));
  const tile = block.querySelector('img');
  const claim = [...block.querySelectorAll(':scope > div > div')]
    .filter((cell) => !cell.querySelector('a[href], picture, img'))
    .map((cell) => cell.textContent.trim())
    .find(Boolean);

  const chapter = el('section', 'pattern-chapter', { id: 'imposible' });
  if (claim) chapter.setAttribute('aria-label', claim);
  const night = el('div', 'pattern-night', { 'aria-hidden': 'true' });
  const stage = el('div', '', { id: 'pattern-film', 'aria-hidden': 'true' });
  if (tile) stage.style.setProperty('--claim-tile', `url("${tile.getAttribute('src')}")`);
  const grid = el('div', 'pattern-grid');
  // Seis filas y su copia: en el móvil vertical el lema se repite en dos grupos de seis.
  const rows = Array.from({ length: ROWS * 2 }, () => el('div', 'pattern-row'));
  grid.append(...rows);
  stage.append(grid);
  chapter.append(night, stage);
  block.replaceChildren(chapter);

  let reveal = 1;
  let enabled = false;
  let visible = false;
  let draw = null;
  let video = null;
  let canvas = null;
  let frameRequest = null;

  function setReveal(value) {
    reveal = clamp(value);
    rows.forEach((row, i) => {
      row.style.opacity = String(smooth(clamp((reveal - (i % ROWS) * 0.105) / 0.475)));
    });
    if (visible && draw) draw(reveal);
  }

  function fallback() {
    stage.classList.remove('has-claim-film');
    video?.pause();
    draw = null;
  }

  function size() {
    if (!canvas) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(stage.clientWidth * dpr));
    const h = Math.max(1, Math.round(stage.clientHeight * dpr));
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
      draw?.resize(w, h);
    }
    draw?.(reveal);
  }

  function step() {
    frameRequest = null;
    if (!visible || !draw) return;
    draw(reveal);
    // eslint-disable-next-line no-use-before-define
    if (!video.paused && !MOTION.matches) scheduleFrame();
  }

  function scheduleFrame() {
    if (frameRequest !== null || !visible || !draw) return;
    frameRequest = video.requestVideoFrameCallback
      ? video.requestVideoFrameCallback(step)
      : requestAnimationFrame(step);
  }

  function refresh() {
    if (!draw) return;
    if (!enabled || !visible || document.hidden || MOTION.matches) {
      video.pause();
      if (frameRequest !== null) {
        if (video.cancelVideoFrameCallback) video.cancelVideoFrameCallback(frameRequest);
        else cancelAnimationFrame(frameRequest);
        frameRequest = null;
      }
      if (visible) draw(reveal);
      return;
    }
    video.play().then(scheduleFrame).catch(() => {
      if (enabled && visible && !document.hidden) fallback();
    });
    scheduleFrame();
  }

  function setActive(value) {
    if (enabled === value) return;
    enabled = value;
    stage.classList.toggle('claim-running', value);
    refresh();
  }

  // El vídeo y su canvas se montan cuando el capítulo se acerca al patrón.
  function ensureFilm() {
    if (video || !source) return;
    video = el('video', '', {
      'data-claim-source': '',
      'aria-hidden': 'true',
      playsinline: '',
      preload: 'auto',
    });
    video.muted = true;
    video.loop = true;
    canvas = el('canvas', '', { 'data-claim-canvas': '', 'aria-hidden': 'true' });
    stage.append(video, canvas);
    video.addEventListener('error', fallback);
    try {
      draw = createRenderer(canvas, video, stage, fallback);
    } catch {
      draw = null;
    }
    if (!draw) return;
    video.addEventListener('loadeddata', () => { size(); refresh(); });
    video.src = source.getAttribute('href');
    size();
    new ResizeObserver(size).observe(stage);
    refresh();
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) size();
    refresh();
  }, { rootMargin: '15% 0px' }).observe(stage);
  document.addEventListener('visibilitychange', refresh);
  MOTION.addEventListener?.('change', refresh);
  PAIRED.addEventListener?.('change', () => draw?.(reveal));
  setReveal(1);

  // Entrada, revelado y paso a la intro (V13, frame del capítulo sticky).
  let lastT = -1;
  let lastPush = -1;
  let lastReveal = -1;
  let lastReduced = null;
  onFrame((s) => {
    const { t, pushPanel, reduced } = s;
    if (t === lastT && pushPanel === lastPush && reduced === lastReduced) return;
    lastT = t;
    lastPush = pushPanel;
    lastReduced = reduced;
    if (t >= 0.2) ensureFilm();
    const enter = blend(t, 0.337, 0.421);
    setActive(t > 0.327 && t < 0.828);
    const shown = ramp(t, 0.327, 0.444);
    if (Math.abs(shown - lastReveal) > 0.0001) {
      setReveal(shown);
      lastReveal = shown;
    }
    chapter.style.visibility = t < 0.327 || pushPanel === 1 ? 'hidden' : 'visible';
    if (reduced) {
      chapter.style.transform = 'none';
      chapter.style.opacity = String(enter * (1 - pushPanel));
    } else {
      chapter.style.opacity = String(enter);
      chapter.style.transform = `translate3d(${(100 * pushPanel).toFixed(4)}%,0,0)`;
    }
  });
}
