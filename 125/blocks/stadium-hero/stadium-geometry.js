/*
 * Geometría del estadio (V13, script 9): cámara calibrada sobre la foto aérea y composición
 * de la foto en pantalla. La comparten el bloque (coloca la imagen estática, el LCP) y el
 * relieve WebGL (stadium-relief.js), así que la composición vive aquí, en un solo sitio.
 * El eje Z del mundo es vertical. El puntero solo cambia el azimut.
 */

const RAD = Math.PI / 180;

/** Foto de referencia: proporción, margen y núcleo útil (px de la toma de 4928 px). */
export const BACKPLATE = { aspect: 16 / 9, inset: 544 / 4928, core: 3840 / 4928 };

export const WORLD = {
  radius: 14.95,
  elevation: 35 * RAD,
  targetZ: 0.66,
  tangent: 0.274,
  near: 0.15,
  far: 90,
  maxAzimuth: 1.35 * RAD,
};

export const sine = Math.sin(WORLD.elevation);
export const cosine = Math.cos(WORLD.elevation);
export const slab = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const ease = (x) => {
  const t = slab(x);
  return t * t * (3 - 2 * t);
};
export const mix = (a, b, t) => a + (b - a) * t;

export function cameraAt(angle) {
  const s = Math.sin(angle);
  const c = Math.cos(angle);
  const forward = [-s * cosine, c * cosine, -sine];
  return {
    eye: [
      -forward[0] * WORLD.radius,
      -forward[1] * WORLD.radius,
      WORLD.targetZ + sine * WORLD.radius,
    ],
    right: [c, s, 0],
    up: [-s * sine, c * sine, cosine],
    forward,
  };
}

export const masterCamera = cameraAt(0);

/** Coordenadas de la lámina de referencia (980 × 551) → UV de la foto. */
export function sourceUV(x, y) {
  return [
    BACKPLATE.inset + (x / 980) * BACKPLATE.core,
    BACKPLATE.inset + (y / 551) * BACKPLATE.core,
  ];
}

let composition = null;

/**
 * Encaja la foto entre la cabecera y el titular sin tapar los carriles ni la plaza.
 * @returns {{width: number, height: number, photoH: number, cy: number}}
 */
export function fitComposition(w, h, head, logoHeight, copyTop, portrait, cw = w, ch = h) {
  const canvasW = cw;
  const canvasH = ch;
  if (portrait) {
    const photoH = (w * 1.5) / (BACKPLATE.core * BACKPLATE.aspect);
    const ideal = h * 0.445;
    const lowestPlaza = (sourceUV(486, 502)[1] - 0.5) * photoH;
    const cy = Math.min(ideal, copyTop - 8 - lowestPlaza);
    composition = {
      width: canvasW, height: canvasH, photoH, cy: cy + (canvasH - h) / 2,
    };
    return composition;
  }
  const standard = 0.95 * Math.max(w / BACKPLATE.aspect, h);
  // Protege los carriles con tráfico y los últimos pies en movimiento; la corona de la
  // rotonda puede pasar por detrás de la cabecera.
  const north = (0.178 - 0.5) * 1.04;
  const south = (0.833 - 0.5) * 1.04;
  const ceiling = (head + logoHeight) / 2 + Math.min(11, Math.max(4, h * 0.006));
  const floor = copyTop - Math.min(25, Math.max(9, h * 0.021));
  const height = 0.95 * Math.min(standard, Math.max(1, (floor - ceiling) / (south - north)));
  const ideal = h * 0.5 - Math.min(130, h * 0.113) - Math.min(14, Math.max(5, h * 0.013));
  const cy = Math.max(ceiling - north * height, Math.min(ideal, floor - south * height));
  composition = {
    width: canvasW, height: canvasH, photoH: height * 1.04, cy: cy + (canvasH - h) / 2,
  };
  return composition;
}

export function midY(h) {
  return composition ? (h * composition.cy) / composition.height : h * 0.5;
}

export function cropAt(width, height) {
  if (composition) {
    return [
      composition.width / (composition.photoH * BACKPLATE.aspect),
      composition.height / composition.photoH,
    ];
  }
  const r = width / height / BACKPLATE.aspect;
  return [Math.min(1, r) / 1.04, Math.min(1, 1 / r) / 1.04];
}
