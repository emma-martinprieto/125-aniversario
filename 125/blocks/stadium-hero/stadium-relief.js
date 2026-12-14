/*
 * Relieve continuo del estadio y vida en miniatura (V13, script 9), cargado con import()
 * cuando la foto estática (el LCP) ya está en pantalla. Si no hay WebGL se queda la foto
 * con la vida en 2D; con movimiento reducido, solo la foto.
 *
 * Es un porte del código numérico del V13: se mantienen sus bucles e índices.
 */
/* eslint-disable no-plusplus, no-mixed-operators, no-restricted-syntax, no-bitwise,
   no-nested-ternary, no-continue */
import {
  BACKPLATE, WORLD, sine, cosine, slab, ease, mix, cameraAt, masterCamera, sourceUV, midY, cropAt,
} from './stadium-geometry.js';

/* Topografía sobre la lámina de referencia de 980 × 551. Las secciones describen la fachada,
   las gradas en pendiente y el césped; todo se muestrea sobre la MISMA superficie 3D,
   incluida la junta entre el campo histórico y el actual. */
/* eslint-disable max-len */
const footprint = [[107, 284], [135, 245], [207, 207], [303, 166], [389, 144], [495, 143], [581, 150], [666, 163], [748, 175], [814, 184], [873, 203], [881, 226], [862, 277], [825, 331], [786, 393], [747, 438], [696, 466], [637, 479], [562, 473], [480, 453], [397, 429], [302, 397], [229, 369], [170, 347], [130, 327], [111, 308]];
const parapet = [[112, 235], [145, 205], [210, 164], [303, 125], [389, 99], [495, 94], [581, 101], [666, 114], [748, 133], [812, 149], [870, 176], [877, 190], [852, 222], [824, 255], [785, 292], [747, 319], [690, 339], [627, 348], [559, 344], [479, 333], [398, 321], [303, 311], [226, 298], [170, 286], [127, 267], [115, 251]];
const outerStands = [[146, 237], [195, 191], [281, 148], [368, 113], [444, 101], [526, 105], [610, 115], [691, 130], [751, 151], [762, 168], [730, 201], [684, 237], [620, 268], [539, 291], [429, 304], [323, 302], [237, 289], [175, 265]];
const turf = [[354, 264], [387, 246], [418, 229], [457, 210], [488, 213], [525, 217], [562, 223], [594, 227], [625, 231], [639, 233], [616, 247], [590, 261], [557, 276], [527, 291], [484, 298], [435, 289], [396, 279], [361, 273]];

// Las miniaturas recorren rutas medidas sobre la foto (980 × 551). La órbita de la cámara,
// la textura estática y la capa viva comparten la misma proyección.
const LIFE = {
  scenarios: [
    ['northOutbound', 'vintage', [[414, 54.8], [454, 59.15], [494, 63.5], [534, 67.85], [574, 72.2]], 2, 7.85, 10.3, false],
    ['northInbound', 'vintage', [[582, 69.8], [542, 65.6], [502, 61.4], [462, 57.2], [422, 53]], 3, 7.2, 9.9, false],
    ['eastDown', 'car', [[895, 268], [876, 296], [853, 333], [835, 362], [817, 393], [792, 434], [770, 469], [747, 510], [724, 547], [715, 561]], 4, 17.4, 10.7, false],
    ['eastUp', 'car', [[718, 562], [736, 532], [753, 504], [776, 467], [800, 430], [821, 392], [843, 357], [863, 323], [883, 292], [899, 267]], 3, 16.3, 10.9, false],
    ['plazaMain', 'plaza', [[326, 474], [350, 470], [378, 466], [402, 462], [428, 455], [451, 451]], 7, 2.6, 5.2, false],
    ['plazaFront', 'plaza', [[538, 477], [517, 482], [494, 487], [472, 491], [446, 497], [420, 502]], 7, 2.7, 5.6, false],
    ['plazaCross', 'plaza', [[443, 468], [458, 475], [476, 482], [493, 488], [513, 496]], 5, 1.9, 5.3, false],
    ['plazaBay', 'plaza', [[361, 451], [383, 456], [408, 462], [438, 470], [455, 474]], 5, 2.4, 5.0, false],
    ['centreWalk', 'plaza', [[407, 456], [432, 461], [457, 468], [487, 478], [519, 482]], 10, 2.32, 5.1, false],
    ['centreDoor', 'plaza', [[507, 473], [486, 474], [462, 480], [436, 484], [416, 488]], 8, 2.04, 5.5, false],
    ['centreDiagonal', 'plaza', [[547, 484], [526, 490], [505, 495], [486, 502]], 6, 2.36, 5.35, false],
    ['centreFriends', 'plaza', [[389, 471], [411, 470], [431, 471], [456, 473], [475, 477]], 7, 1.82, 5.2, false],
    ['terraceWest', 'terrace', [[306, 307], [331, 312], [353, 316], [378, 322], [399, 326], [419, 330], [437, 333], [452, 336]], 8, 2.95, 5.15, false],
    ['terraceCentre', 'terrace', [[581, 353], [559, 351], [538, 348], [510, 344], [488, 340], [463, 335]], 7, 2.7, 5.35, false],
    ['terraceEast', 'terrace', [[585, 354], [609, 356], [630, 356], [650, 354], [675, 351], [701, 346], [724, 338], [747, 330]], 9, 2.9, 5.45, false],
    ['terraceFar', 'terrace', [[734, 334], [717, 339], [698, 345], [676, 349], [658, 351], [641, 353], [622, 354]], 4, 2.45, 4.7, false],
  ],
  // Grupos de público recortados de la propia grada: las máscaras no entran en la cubierta,
  // el perímetro, el césped ni los vestíbulos.
  tiers: [
    [[202, 198], [246, 174], [293, 151], [342, 132], [393, 116], [440, 104], [491, 104], [546, 109], [602, 118], [648, 130], [688, 140]],
    [[202, 216], [245, 188], [294, 165], [350, 144], [405, 128], [453, 118], [509, 120], [563, 128], [617, 140], [672, 152]],
    [[204, 233], [253, 204], [306, 179], [357, 157], [407, 141], [459, 131], [511, 134], [563, 143], [617, 155], [673, 168]],
    [[213, 245], [264, 216], [315, 190], [366, 170], [410, 154], [458, 145], [506, 148], [560, 159], [613, 169], [662, 181]],
    [[253, 260], [295, 237], [343, 213], [392, 191], [442, 173], [487, 174], [536, 181], [588, 192], [640, 201]],
    [[268, 272], [312, 251], [357, 226], [403, 203], [447, 189], [493, 192], [539, 198], [587, 208], [632, 218]],
    [[280, 279], [320, 261], [355, 244], [391, 223], [422, 208]],
  ],
  cloth: [[202, 213], [240, 198], [264, 183], [295, 169], [326, 157], [346, 145], [388, 130], [439, 118], [487, 129], [520, 120], [591, 139], [636, 155], [667, 165], [273, 242], [301, 227], [330, 228], [357, 211], [386, 197], [421, 189], [466, 180], [499, 195], [554, 187], [583, 205], [619, 214], [226, 193, 7.4], [362, 138, 9.3], [414, 127, 7.8], [564, 127, 6.8], [648, 145, 8.0], [307, 159, 6.4], [478, 154, 10.6], [598, 174, 7.9], [531, 169, 6.8], [322, 235, 11.8], [452, 228, 8.5], [576, 194, 9.0]],
};
/* eslint-enable max-len */

function closedMask(points) {
  let l = Infinity;
  let r = -Infinity;
  let t = Infinity;
  let b = -Infinity;
  for (const [x, y] of points) {
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  return {
    points, l, r, t, b,
  };
}

function maskAt(x, y, shape, feather) {
  if (x < shape.l - feather || x > shape.r + feather
    || y < shape.t - feather || y > shape.b + feather) return 0;
  let dist = Infinity;
  let inside = false;
  const ring = shape.points;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x0, y0] = ring[j];
    const [x1, y1] = ring[i];
    if ((y0 > y) !== (y1 > y) && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0) inside = !inside;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const u = slab(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy));
    const ex = x - x0 - u * dx;
    const ey = y - y0 - u * dy;
    dist = Math.min(dist, ex * ex + ey * ey);
  }
  return ease(0.5 + ((inside ? 1 : -1) * Math.sqrt(dist)) / (2 * feather));
}

function gradedRings(from, to, n) {
  return Array.from({ length: n }, (_, i) => closedMask(from.map(([x, y], j) => {
    const t = (i + 0.5) / n;
    return [mix(x, to[j][0], t), mix(y, to[j][1], t)];
  })));
}

const walls = gradedRings(footprint, parapet, 12);
const seats = gradedRings(outerStands, turf, 12);
const block = closedMask([
  [832, 375], [980, 396], [1054, 433], [1052, 605], [798, 605], [778, 537],
]);
const terrace = closedMask([[-50, 480], [166, 384], [194, 393], [201, 431], [97, 503], [-40, 564]]);

function terrainHeight(x, y) {
  let h = 0;
  for (const w of walls) h += maskAt(x, y, w, 5.2) * 0.092;
  if (h > 0.001) {
    let depression = 0;
    for (const row of seats) depression += maskAt(x, y, row, 5.7) * 0.078;
    h = Math.max(0, h - depression);
  }
  const modernBlock = maskAt(x, y, block, 13) * 0.75;
  const oldTerrace = maskAt(x, y, terrace, 8) * 0.16;
  return Math.max(h, modernBlock, oldTerrace);
}

function photoPoint(u, v) {
  const x = ((u - BACKPLATE.inset) * 980) / BACKPLATE.core;
  const y = ((v - BACKPLATE.inset) * 551) / BACKPLATE.core;
  const height = terrainHeight(x, y);
  const vx = (2 * u - 1) * WORLD.tangent * BACKPLATE.aspect;
  const vy = (1 - 2 * v) * WORLD.tangent;
  const denominator = Math.max(0.16, sine - vy * cosine);
  const d = (masterCamera.eye[2] - height) / denominator;
  return [
    vx * d,
    masterCamera.eye[1] + (cosine + vy * sine) * d,
    masterCamera.eye[2] + (vy * cosine - sine) * d,
    d,
  ];
}

function createMesh(columnCount = 156, rowCount = 88) {
  const vertices = [];
  const indices = [];
  // La periferia comparte vértices, UV y matriz de vista con la fotografía original.
  const edge = [-0.035, -0.08, -0.16, -0.28, -0.48, -0.78, -1.15, -1.65, -2.5, -4, -7];
  const axis = (n) => [...edge].reverse()
    .concat(Array.from({ length: n + 1 }, (_, i) => i / n), edge.map((v) => 1 - v));
  const us = axis(columnCount);
  const vs = axis(rowCount);
  const columns = us.length - 1;
  const rows = vs.length - 1;
  for (const v of vs) {
    for (const u of us) {
      const [wx, wy, wz, d] = photoPoint(u, v);
      vertices.push(wx, wy, wz, u * d, v * d, d);
    }
  }
  const stride = columns + 1;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < columns; x++) {
      const i = y * stride + x;
      indices.push(i, i + stride, i + 1, i + 1, i + stride, i + stride + 1);
    }
  }
  const surfaceIndexCount = indices.length;
  const rim = [];
  for (let x = 0; x <= columns; x++) rim.push(x);
  for (let y = 1; y <= rows; y++) rim.push(y * stride + columns);
  for (let x = columns - 1; x >= 0; x--) rim.push(rows * stride + x);
  for (let y = rows - 1; y > 0; y--) rim.push(y * stride);
  // Cierra la base. En pantalla solo se dibuja la superficie fotografiada.
  const base = vertices.length / 6;
  for (const i of rim) vertices.push(vertices[i * 6], vertices[i * 6 + 1], -0.085, 0, 0, 1);
  const center = vertices.length / 6;
  vertices.push(0, 0, -0.085, 0, 0, 1);
  for (let k = 0; k < rim.length; k++) {
    const j = (k + 1) % rim.length;
    indices.push(rim[k], rim[j], base + k, rim[j], base + j, base + k, base + k, base + j, center);
  }
  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
    columns,
    rows,
    surfaceIndexCount,
  };
}

function randomUnit(x) {
  const n = Math.sin(x * 63.317 + 7.82) * 43758.5453;
  return n - Math.floor(n);
}

function makeAnchor(x, y) {
  const uv = sourceUV(x, y);
  return photoPoint(uv[0], uv[1]);
}

function createRoutes() {
  return LIFE.scenarios.map(([name, kind, coords, n, speed, size, loop], id) => {
    const points = coords.slice();
    if (loop) points.push(points[0]);
    const samples = [];
    const distances = [];
    let total = 0;
    const at = (i) => points[Math.max(0, Math.min(points.length - 1, i))];
    for (let j = 0; j < points.length - 1; j++) {
      const a = at(j - 1);
      const b = at(j);
      const c = at(j + 1);
      const d = at(j + 2);
      const steps = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 2.6));
      for (let i = j ? 1 : 0; i <= steps; i++) {
        const t = i / steps;
        const t2 = t * t;
        const t3 = t2 * t;
        const coord = (k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t
          + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2
          + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t3);
        const x = coord(0);
        const y = coord(1);
        const p = makeAnchor(x, y);
        if (samples.length) {
          const prev = samples[samples.length - 1];
          total += Math.hypot(x - prev.x, y - prev.y);
        }
        samples.push({ x, y, p });
        distances.push(total);
      }
    }
    return {
      id, name, kind, n, speed, size, loop, samples, distances, total,
    };
  });
}

const VINTAGE = {
  speeds: [0.94, 1.04, 0.98, 1.07, 0.91],
  waits: [7.3, 17.1, 10.5, 23.2, 16.3],
  offsets: [4.8, 20.3, 2, 7.4, 28.7],
};

function actorsAt(paths, time, cb) {
  for (const route of paths) {
    for (let i = 0; i < route.n; i++) {
      const seed = route.id * 23 + i + 1;
      const grouped = (route.kind === 'plaza' || route.kind === 'terrace') && route.id % 3 !== 0;
      const pair = Math.floor(i / 2);
      const groupSeed = route.id * 23 + pair + 1;
      const basePhase = (grouped
        ? (pair + 0.15 + 0.33 * randomUnit(groupSeed)) / Math.ceil(route.n / 2)
          + ((i % 2) * 3.25) / route.total
        : (i + 0.13 + 0.48 * randomUnit(seed * 1.63)) / route.n) + randomUnit(route.id + 5) * 0.24;
      let phase;
      if (route.kind === 'vintage') {
        // Cada coche tiene su propio intervalo de llegada, velocidad y tiempo fuera de cámara.
        const id = route.name === 'northOutbound' ? i : i + 2;
        const journey = route.total / (route.speed * VINTAGE.speeds[id]);
        const cycle = journey + VINTAGE.waits[id];
        const local = (time + VINTAGE.offsets[id]) % cycle;
        if (local >= journey) continue;
        phase = local / journey;
      } else {
        const pace = 0.9 + 0.19 * randomUnit((grouped ? groupSeed : seed) + 2);
        phase = (basePhase + (time * pace * route.speed) / route.total) % 1;
      }
      const along = phase * route.total;
      let l = 0;
      let r = route.distances.length - 1;
      while (l + 1 < r) {
        const m = (l + r) >> 1;
        if (route.distances[m] < along) l = m;
        else r = m;
      }
      const t = slab((along - route.distances[l]) / (route.distances[r] - route.distances[l]));
      const a = route.samples[l];
      const b = route.samples[r];
      const x = mix(a.x, b.x, t);
      const y = mix(a.y, b.y, t);
      const fade = route.loop ? 1 : ease(phase * 26) * ease((1 - phase) * 26);
      const lane = route.kind === 'plaza' ? (randomUnit(seed * 2) - 0.5) * 7.0
        : route.kind === 'historic' ? (randomUnit(seed) - 0.5) * 3 : 0;
      cb(
        route,
        x,
        y,
        [mix(a.p[0], b.p[0], t), mix(a.p[1], b.p[1], t), mix(a.p[2], b.p[2], t)],
        Math.atan2(b.y - a.y, b.x - a.x),
        route.size * (0.9 + 0.19 * randomUnit(seed * 3.1)),
        seed,
        fade,
        lane,
      );
    }
  }
}

function polygon(c, points, color) {
  c.beginPath();
  points.forEach((p, i) => {
    if (i) c.lineTo(p[0], p[1]);
    else c.moveTo(p[0], p[1]);
  });
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

const surface = (w, h) => {
  const a = document.createElement('canvas');
  a.width = w;
  a.height = h;
  return a;
};

/** Capa 2D: público, banderas, coches y peatones sobre la foto, en la misma proyección. */
function makeLivePlate(canvas, photo) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return null;
  const pw = photo.naturalWidth || photo.width;
  const ph = photo.naturalHeight || photo.height;
  const routes = createRoutes();

  function cutPhotograph(x, y, w, h, soft = true) {
    const s = 3.0;
    const a = surface(Math.ceil(w * s), Math.ceil(h * s));
    const c = a.getContext('2d');
    const u = (x - w * 0.5) / 980;
    const v = (y - h * 0.5) / 551;
    c.drawImage(photo, u * pw, v * ph, (w / 980) * pw, (h / 551) * ph, 0, 0, a.width, a.height);
    if (soft) {
      c.globalCompositeOperation = 'destination-in';
      c.translate(a.width / 2, a.height / 2);
      c.scale(a.width / 2, a.height / 2);
      const g = c.createRadialGradient(0, 0, 0.05, 0, 0, 1);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.55, 'rgba(0,0,0,.99)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
    }
    return a;
  }

  // Recorta el sedán de época de la propia foto. Un color de calzada estimado da un borde
  // alfa suave que conserva el desenfoque tilt-shift del objetivo.
  function periodCar() {
    const w = 19.8;
    const h = 8.8;
    const cx = 495.0;
    const cy = 61.8;
    const tile = cutPhotograph(cx, cy, w, h, false);
    const c = tile.getContext('2d');
    try {
      const data = c.getImageData(0, 0, tile.width, tile.height);
      const px = data.data;
      const bg = [];
      for (let x = 0; x < tile.width; x++) {
        const sum = [0, 0, 0];
        let n = 0;
        for (let yy = 0; yy < 4; yy++) {
          for (let xx = Math.max(0, x - 3); xx <= Math.min(tile.width - 1, x + 3); xx++) {
            const k = (yy * tile.width + xx) * 4;
            for (let z = 0; z < 3; z++) sum[z] += px[k + z];
            n++;
          }
        }
        const count = n;
        bg.push(sum.map((v) => v / count));
      }
      for (let y = 0; y < tile.height; y++) {
        for (let x = 0; x < tile.width; x++) {
          const k = (y * tile.width + x) * 4;
          const ref = bg[x];
          const rx = cx + ((x + 0.5) / tile.width) * w - w * 0.5;
          const ry = cy + ((y + 0.5) / tile.height) * h - h * 0.5;
          const bright = (ref[0] + 2 * ref[1] + ref[2]) * 0.25;
          const lum = (px[k] + 2 * px[k + 1] + px[k + 2]) * 0.25;
          const alpha = slab((bright - lum - 3) / Math.max(1, bright - 28));
          const boundary = 64.45 + 0.063 * (rx - 493.4);
          const edge = ease((boundary - ry) / 0.65)
            * ease((1 - Math.hypot((rx - 494.9) / 8.3, (ry - 61.9) / 4.3)) / 0.18);
          for (let q = 0; q < 3; q++) {
            const restored = (px[k + q] - (1 - alpha) * ref[q]) / Math.max(0.05, alpha);
            px[k + q] = Math.round(slab(restored, 6, 159));
          }
          px[k + 3] = Math.round(255 * alpha * edge);
        }
      }
      c.putImageData(data, 0, 0);
      return tile;
    } catch {
      return null;
    }
  }

  function onSurface(x, y) {
    return {
      x, y, p: makeAnchor(x, y), right: makeAnchor(x + 2, y), down: makeAnchor(x, y + 2),
    };
  }

  const photoCar = periodCar();
  const erasedAnchor = onSurface(494.94, 62.12);
  const roadPlate = cutPhotograph(472.0, 59.86, 20.7, 8.2);
  const crowd = [];
  LIFE.tiers.forEach((row, r) => {
    for (let k = 0; k < row.length - 1; k++) {
      const a = row[k];
      const b = row[k + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.max(1, Math.round(len / 24));
      for (let j = 0; j < steps; j++) {
        const t = (j + 0.38) / steps;
        const seed = 100 + r * 43 + k * 3 + j;
        const x = mix(a[0], b[0], t);
        const y = mix(a[1], b[1], t) + (randomUnit(seed) - 0.5) * 2;
        const w = 15 + 11 * randomUnit(seed + 37);
        const h = 8 + 4 * randomUnit(seed + 4);
        crowd.push({
          ...onSurface(x, y), tile: cutPhotograph(x, y, w, h), w, h, seed,
        });
      }
    }
  });
  const flags = LIFE.cloth.map(([x, y, size], i) => ({
    ...onSurface(x, y), seed: 11 + i * 3, size: size || 3.0 + 3.0 * randomUnit(i + 9),
  }));
  const cars = new Map();
  const people = new Map();
  const ambient = surface(112, 64);
  const light = ambient.getContext('2d', { willReadFrequently: true });
  light.drawImage(photo, 0, 0, 112, 64);
  let sample;
  try {
    sample = light.getImageData(0, 0, 112, 64).data;
  } catch { /* lienzo contaminado: luz por altura */ }

  function streetLight(x, y) {
    if (!sample) return Math.round(5 * slab((500 - y) / 240));
    const ix = Math.max(0, Math.min(111, Math.floor((x / 980) * 112)));
    const iy = Math.max(0, Math.min(63, Math.floor((y / 551) * 64)));
    let warm = 0;
    let weight = 0;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const k = 4 * (112 * slab(iy + dy, 0, 63) + slab(ix + dx, 0, 111));
        const w = 1 / (1 + dx * dx + dy * dy);
        warm += w * slab((sample[k] - sample[k + 2] + 4) / 75);
        weight += w;
      }
    }
    return Math.round(8 * slab((warm / weight) * 0.8 + 0.2 * slab((470 - y) / 205)));
  }

  function carCard(course, variant, modern, warm = 0) {
    const key = [course, variant, modern, warm].join(':');
    if (cars.has(key)) return cars.get(key);
    const unit = 64;
    const card = surface(112, 82);
    const c = card.getContext('2d');
    c.translate(56, 44);
    c.scale(unit, unit);
    const theta = (course * Math.PI) / 18;
    const co = Math.cos(theta);
    const si = Math.sin(theta);
    const p = (x, y, z = 0) => [x * co - y * si, (x * si + y * co) * 0.56 - z * 0.84];
    const hull = (a, b, z, h) => {
      const contour = [
        [-0.82, -1], [0.7, -1], [1, -0.6], [1, 0.55],
        [0.76, 1], [-0.81, 1], [-1, 0.61], [-1, -0.61],
      ];
      return contour.map(([x, y]) => p(x * a, y * b, z + h));
    };
    const tone = modern
      ? [[70, 80, 89], [106, 104, 101], [61, 64, 69], [97, 101, 104]][variant]
      : [[45, 49, 56], [63, 66, 73], [55, 59, 68], [75, 78, 83]][variant];
    const rgb = (k) => `rgb(${tone.map((n) => Math.round(slab(n * k, 0, 255))).join(',')})`;
    c.save();
    c.translate(0.055, 0.078);
    c.rotate(Math.atan2(si * 0.56, co));
    c.scale(0.65, 0.19);
    const shadow = c.createRadialGradient(0, 0, 0.15, 0, 0, 1);
    shadow.addColorStop(0, 'rgba(4,8,16,.44)');
    shadow.addColorStop(1, 'rgba(8,12,22,0)');
    c.fillStyle = shadow;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
    const bot = hull(0.52, 0.205, 0.01, 0);
    const top = hull(0.5, 0.202, 0.125, 0);
    polygon(c, bot, rgb(0.51));
    const faces = Array.from({ length: 8 }, (_, i) => i)
      .sort((a, b) => (bot[a][1] + bot[(a + 1) % 8][1]) - (bot[b][1] + bot[(b + 1) % 8][1]));
    faces.forEach((i) => {
      const j = (i + 1) % 8;
      polygon(c, [bot[i], bot[j], top[j], top[i]], rgb(0.75 + 0.12 * Math.cos((i + 1) * 0.7)));
    });
    polygon(c, top, rgb(1.09));
    const glassLow = hull(modern ? 0.31 : 0.33, 0.163, 0.138, 0);
    const glassTop = hull(0.215, 0.13, modern ? 0.23 : 0.255, 0);
    faces.forEach((i) => {
      const j = (i + 1) % 8;
      const glass = modern ? '#50606c' : rgb(0.7 + 0.13 * Math.cos(i));
      polygon(c, [glassLow[i], glassLow[j], glassTop[j], glassTop[i]], glass);
    });
    polygon(c, glassTop, rgb(1.34));
    if (modern) {
      for (const yy of [-0.132, 0.132]) {
        const pt = p(0.489, yy, 0.12);
        c.beginPath();
        c.ellipse(pt[0], pt[1], 0.046, 0.018, 0, 0, Math.PI * 2);
        c.fillStyle = '#ddc7a6';
        c.fill();
      }
      for (const yy of [-0.14, 0.14]) {
        const pt = p(-0.48, yy, 0.12);
        c.fillStyle = '#9b5146';
        c.fillRect(pt[0] - 0.028, pt[1] - 0.01, 0.047, 0.018);
      }
    } else {
      const h1 = p(-0.15, -0.125, 0.263);
      const h2 = p(0.17, -0.125, 0.263);
      c.strokeStyle = 'rgba(169,175,183,.55)';
      c.lineWidth = 0.014;
      c.beginPath();
      c.moveTo(...h1);
      c.lineTo(...h2);
      c.stroke();
    }
    // La suavidad del borde fotográfico se filtra una vez, nunca como halo alrededor del coche.
    const out = surface(112, 82);
    const o = out.getContext('2d');
    o.filter = `blur(${modern ? 2.9 : 1.75}px)`;
    o.drawImage(card, 0, 0);
    if (modern) {
      const pixels = o.getImageData(0, 0, 112, 82);
      const rgba = pixels.data;
      const t = warm / 8;
      for (let i = 0; i < rgba.length; i += 4) {
        if (!rgba[i + 3]) continue;
        rgba[i] = Math.round(rgba[i] * (0.78 + 0.17 * t) + 5 + 10 * t);
        rgba[i + 1] = Math.round(rgba[i + 1] * (0.77 - 0.055 * t) + 5 + 2 * t);
        rgba[i + 2] = Math.round(rgba[i + 2] * (0.82 - 0.36 * t) + 6 - 3 * t);
      }
      o.putImageData(pixels, 0, 0);
    }
    cars.set(key, out);
    return out;
  }

  function personCard(phase, palette, side, kind) {
    const key = [phase, palette, side, kind].join('-');
    if (people.has(key)) return people.get(key);
    const img = surface(46, 66);
    const c = img.getContext('2d');
    c.translate(23, 54);
    c.scale(46, 46);
    c.scale(side, 1);
    const a = Math.sin((phase * Math.PI) / 4);
    const b = Math.cos((phase * Math.PI) / 4);
    const personColours = kind === 'terrace'
      ? ['#282c31', '#685d54', '#414856', '#80776d', '#55595d', '#474343']
      : kind === 'historic'
        ? ['#484b51', '#5a5d63', '#333943', '#60636a', '#4a4b50', '#55585f']
        : ['#343842', '#777575', '#4f5b69', '#89877e', '#514e4c', '#5c6268'];
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const limb = (from, to, colour, width) => {
      c.beginPath();
      c.moveTo(...from);
      c.lineTo(...to);
      c.strokeStyle = colour;
      c.lineWidth = width;
      c.stroke();
    };
    c.save();
    c.scale(side, 1);
    c.translate(0.12, -0.008);
    c.rotate(-0.16);
    c.scale(0.29, 0.061);
    const shadow = c.createRadialGradient(0, 0, 0.03, 0, 0, 1);
    shadow.addColorStop(0, 'rgba(15,18,24,.42)');
    shadow.addColorStop(1, 'rgba(8,12,20,0)');
    c.fillStyle = shadow;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
    limb([-0.045, -0.37], [-0.07 - 0.14 * a, -0.026 - Math.max(0, -b) * 0.041], '#353b43', 0.092);
    limb([0.04, -0.4], [0.064 + 0.16 * a, -0.026 - Math.max(0, b) * 0.038], '#414449', 0.091);
    const lift = 0.018 * Math.abs(a);
    c.translate(0, -lift);
    const torso = [
      [-0.093, -0.78], [0.062, -0.79], [0.137, -0.66],
      [0.091, -0.36], [-0.085, -0.33], [-0.139, -0.62],
    ];
    polygon(c, torso, personColours[palette]);
    limb([-0.091, -0.69], [-0.15 - 0.105 * a, -0.4], '#46474a', 0.068);
    limb([0.09, -0.7], [0.11 + 0.105 * a, -0.43], personColours[palette], 0.069);
    c.fillStyle = kind === 'historic'
      ? '#77797d'
      : ['#988a7e', '#6e655f', '#a49785', '#756d65', '#8a8076', '#8d8278'][palette];
    c.beginPath();
    c.ellipse(0.005, -0.879, 0.086, 0.117, 0.08, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = kind === 'historic' ? '#3a3f46' : '#484444';
    c.beginPath();
    c.ellipse(-0.005, -0.95, 0.085, 0.044, -0.15, 0, Math.PI * 2);
    c.fill();
    people.set(key, img);
    return img;
  }

  let horizon = 0;
  let vertical = 0;
  let displayScale = 1;
  let viewerW = 0;
  let viewerH = 0;
  let dpr = 1;
  let currentAngle = 0;
  let cam = masterCamera;

  function toScreen(p) {
    const x = p[0] - cam.eye[0];
    const y = p[1] - cam.eye[1];
    const z = p[2] - cam.eye[2];
    const d = x * cam.forward[0] + y * cam.forward[1] + z * cam.forward[2];
    return [
      viewerW * 0.5 + (horizon * (x * cam.right[0] + y * cam.right[1])) / d,
      midY(viewerH) - (vertical * (x * cam.up[0] + y * cam.up[1] + z * cam.up[2])) / d,
    ];
  }

  function inOrig(x, y) {
    const uv = sourceUV(x, y);
    const crop = cropAt(viewerW, viewerH);
    return [
      viewerW * (0.5 + (uv[0] - 0.5) / crop[0]),
      midY(viewerH) + (viewerH * (uv[1] - 0.5)) / crop[1],
    ];
  }

  function basis(anchor) {
    if (Math.abs(currentAngle) < 1e-8) {
      const p = inOrig(anchor.x, anchor.y);
      ctx.setTransform(dpr * displayScale, 0, 0, dpr * displayScale, p[0] * dpr, p[1] * dpr);
    } else {
      const p = toScreen(anchor.p);
      const a = toScreen(anchor.right);
      const b = toScreen(anchor.down);
      ctx.setTransform(
        (a[0] - p[0]) * dpr * 0.5,
        (a[1] - p[1]) * dpr * 0.5,
        (b[0] - p[0]) * dpr * 0.5,
        (b[1] - p[1]) * dpr * 0.5,
        p[0] * dpr,
        p[1] * dpr,
      );
    }
  }

  function resize(w, h) {
    viewerW = w;
    viewerH = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5000000 / (w * h)));
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    const crop = cropAt(w, h);
    horizon = w / (2 * WORLD.tangent * BACKPLATE.aspect * crop[0]);
    vertical = h / (2 * WORLD.tangent * crop[1]);
    displayScale = (w * BACKPLATE.core) / (980 * crop[0]);
  }

  function drawFlag(f, time) {
    const i = f.seed;
    const slow = time * (1.15 + 0.09 * (i % 4)) + i * 0.8;
    const beat = slow + 0.3 * Math.sin(time * 0.67 + i);
    const hand = Math.sin(beat) * 0.6;
    const lift = 0.8 + 0.24 * Math.cos(beat * 0.79 + i);
    const endX = f.size * (0.38 + 0.66 * Math.sin(beat));
    const endY = -f.size * (0.78 + 0.22 * Math.cos(beat)) * lift;
    const clothX = f.size * (0.5 + 0.33 * Math.sin(beat * 1.03 + 0.7));
    const clothY = f.size * (0.23 + 0.065 * Math.sin(beat * 1.74));
    ctx.lineWidth = 0.28;
    ctx.strokeStyle = 'rgba(159,164,170,.75)';
    ctx.beginPath();
    ctx.moveTo(hand, 0);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(endX, endY);
    ctx.bezierCurveTo(
      endX + clothX * 0.32,
      endY + clothY * 0.55,
      endX + clothX * 0.69,
      endY - clothY * 0.35,
      endX + clothX,
      endY + 0.25 * Math.sin(beat),
    );
    ctx.lineTo(endX + clothX * 0.89, endY + clothY);
    ctx.quadraticCurveTo(endX + clothX * 0.41, endY + clothY * 0.75, endX, endY + clothY * 1.03);
    ctx.closePath();
    const grey = Math.round((f.size > 7 ? 207 : 186) + 14 * Math.sin(beat + i));
    ctx.fillStyle = `rgba(${grey},${grey + 4},${grey + 10},.88)`;
    ctx.fill();
    ctx.strokeStyle = 'rgba(103,115,133,.65)';
    ctx.lineWidth = 0.26;
    ctx.beginPath();
    ctx.moveTo(endX + 0.18, endY + clothY * 0.69);
    ctx.quadraticCurveTo(
      endX + clothX * 0.53,
      endY + clothY * 0.02,
      endX + clothX * 0.85,
      endY + clothY * 0.7,
    );
    ctx.stroke();
  }

  // Tramos de la grada baja tapados por los vomitorios.
  const TERRACE_GAPS = [
    [455.5, 1.25], [520.4, 1.55], [576.3, 1.75], [603.8, 1.2], [658.2, 1.2], [709.4, 1.15],
  ];

  function draw(angle, time) {
    currentAngle = angle;
    cam = cameraAt(angle);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (photoCar) {
      basis(erasedAnchor);
      ctx.drawImage(roadPlate, -10.35, -4.1, 20.7, 8.2);
    }
    for (const c of crowd) {
      basis(c);
      const first = time * (1.32 + 0.25 * randomUnit(c.seed)) + 0.62 * c.seed;
      const second = time * (2.43 + 0.4 * randomUnit(c.seed + 1)) + c.seed * 0.28;
      const response = 0.65 + 0.35 * Math.sin(time * 0.51 + c.x * 0.021 + c.y * 0.016);
      const dx = (0.86 * Math.sin(first) + 0.4 * Math.sin(second)) * response;
      const lift = 0.55 + 0.6 * Math.sin(first + 0.19) + 0.53 * Math.cos(second);
      const dy = -lift * (0.62 + response * 0.62);
      const stretch = 1 - dy * 0.055;
      ctx.transform(1, 0, -dx * 0.043, stretch, dx, dy * 0.67);
      ctx.globalAlpha = 0.96;
      ctx.drawImage(c.tile, -c.w * 0.5, -c.h * 0.5, c.w, c.h);
    }
    ctx.globalAlpha = 1;
    for (const f of flags) {
      basis(f);
      drawFlag(f, time);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    actorsAt(routes, time, (route, x, y, p, heading, size, seed, routeFade, lane) => {
      let fade = routeFade;
      if (route.kind === 'car') {
        // La carretera del este desaparece tras el edificio de cubierta azul del primer plano.
        const hidden = ease((y - 345) / 6) * (1 - ease((y - 391) / 7));
        fade *= 1 - hidden;
      }
      if (route.kind === 'terrace') {
        for (const [center, half] of TERRACE_GAPS) {
          fade *= ease((Math.abs(x - center) - half) / 1.15);
        }
      }
      if (fade < 0.005) return;
      const pp = angle ? toScreen(p) : inOrig(x, y);
      const s = size * displayScale;
      const X = pp[0] + lane * 0.22 * displayScale;
      const Y = pp[1] + lane * displayScale;
      ctx.globalAlpha = fade;
      if (route.kind === 'vintage' || route.kind === 'car') {
        const theta = Math.atan2(Math.sin(heading) / 0.56, Math.cos(heading));
        const course = (((Math.round(((theta + angle) * 18) / Math.PI) % 36) + 36) % 36);
        if (route.kind === 'vintage' && photoCar) {
          const direction = Math.cos(heading) < 0 ? -1 : 1;
          const tilt = direction < 0 ? heading - Math.PI : heading;
          ctx.save();
          ctx.translate(X, Y);
          ctx.rotate(tilt - 0.035 * direction);
          ctx.scale(direction * (0.74 + 0.26 * Math.abs(Math.cos(theta))), 1);
          ctx.globalAlpha = fade * (0.84 + 0.13 * randomUnit(seed + 12));
          ctx.drawImage(photoCar, -s * 0.85, -s * 0.415, s * 1.7, s * 0.76);
          ctx.restore();
          return;
        }
        const modern = route.kind === 'car';
        const sprite = carCard(course, seed % 4, modern, modern ? streetLight(x, y) : 0);
        if (modern) ctx.globalAlpha = fade * 0.88;
        ctx.drawImage(sprite, X - (56 / 64) * s, Y - (44 / 64) * s, (112 / 64) * s, (82 / 64) * s);
      } else {
        const gait = ((Math.floor(time * (8.0 + 0.45 * (seed % 4)) + seed * 2) % 8) + 8) % 8;
        const sprite = personCard(gait, seed % 6, Math.cos(heading) < 0 ? -1 : 1, route.kind);
        ctx.drawImage(sprite, X - s * 0.5, Y - (s * 54) / 46, s, (s * 66) / 46);
      }
    });
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { resize, draw };
}

const VIEW_GLSL = 'uniform vec3 uEye,uRight,uUp,uForward;uniform vec2 uLens;uniform vec2 uDepthRange;uniform float uShift;'
  + 'vec4 observe(vec3 p){vec3 a=p-uEye;float d=dot(a,uForward);return vec4(dot(a,uRight)*uLens.x,dot(a,uUp)*uLens.y+d*uShift,d*uDepthRange.x+uDepthRange.y,d);}';

function makeProgram(gl, vs, fs) {
  const shaders = [];
  function build(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    shaders.push(s);
    return s;
  }
  const p = gl.createProgram();
  gl.attachShader(p, build(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, build(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  shaders.forEach((s) => gl.deleteShader(s));
  const u = {};
  ['uEye', 'uRight', 'uUp', 'uForward', 'uLens', 'uDepthRange', 'uPhoto', 'uCity', 'uShift']
    .forEach((name) => { u[name] = gl.getUniformLocation(p, name); });
  return {
    p, u, xyz: gl.getAttribLocation(p, 'aXYZ'), data: gl.getAttribLocation(p, 'aData'),
  };
}

/** Malla WebGL: la foto proyectada sobre la topografía, con la ciudad alrededor. */
function buildRenderer(canvas, photo, city) {
  const options = {
    alpha: false,
    antialias: false,
    depth: true,
    stencil: false,
    preserveDrawingBuffer: false,
    powerPreference: 'default',
  };
  const modern = canvas.getContext('webgl2', options);
  const gl = modern || canvas.getContext('webgl', options);
  if (!gl) throw new Error('WebGL unavailable');
  const vs = `attribute vec3 aXYZ,aData;${VIEW_GLSL}varying vec3 vProjector;void main(){vProjector=aData;gl_Position=observe(aXYZ);}`;
  const fs = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n'
    + 'varying vec3 vProjector;uniform sampler2D uPhoto,uCity;void main(){'
    + 'vec2 uv=vProjector.xy/vProjector.z;vec3 city=texture2D(uCity,(uv+vec2(.55,1.4))/vec2(2.1,3.8)).rgb;'
    + 'vec2 core=(uv-vec2(544./4928.))/(3840./4928.);vec2 edge=min(core,1.-core);'
    + 'float m=smoothstep(0.,.001,min(edge.x,edge.y));'
    + 'vec3 original=texture2D(uPhoto,clamp(core,0.,1.),-.27).rgb;gl_FragColor=vec4(mix(city,original,m),1.);}';
  const vertex = modern
    ? `#version 300 es\n${vs.replace(/\battribute\b/g, 'in').replace(/\bvarying\b/g, 'out')}`
    : vs;
  const fragment = modern
    ? `#version 300 es\n${fs.replace('varying vec3 vProjector;', 'out vec4 outColor;in vec3 vProjector;')
      .replaceAll('texture2D(', 'texture(').replace('gl_FragColor', 'outColor')}`
    : fs;
  const shader = makeProgram(gl, vertex, fragment);
  const mesh = createMesh();
  const makeBuffer = (target, data) => {
    const b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, gl.STATIC_DRAW);
    return b;
  };
  const vbo = makeBuffer(gl.ARRAY_BUFFER, mesh.vertices);
  const ibo = makeBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
  const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const anisotropy = gl.getExtension('EXT_texture_filter_anisotropic');

  function upload(image, unit, existingTexture) {
    let source = image;
    if (Math.max(image.naturalWidth, image.naturalHeight) > maxTexture) {
      const scale = maxTexture / Math.max(image.naturalWidth, image.naturalHeight);
      const c = document.createElement('canvas');
      c.width = Math.floor(image.naturalWidth * scale);
      c.height = Math.floor(image.naturalHeight * scale);
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(image, 0, 0, c.width, c.height);
      source = c;
    }
    const tex = existingTexture || gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    if (modern) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    if (anisotropy) {
      const max = gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      gl.texParameterf(gl.TEXTURE_2D, anisotropy.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, max));
    }
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Photo texture unavailable');
    return tex;
  }

  upload(photo, 0);
  const cityTexture = upload(city, 1);
  let citySource = city.currentSrc || city.src;
  function refreshCity() {
    const selected = city.currentSrc || city.src;
    if (selected === citySource) return;
    upload(city, 1, cityTexture);
    citySource = selected;
  }

  let lens = [1, 1];
  let shift = 0;
  const depth = [
    (WORLD.far + WORLD.near) / (WORLD.far - WORLD.near),
    (-2 * WORLD.far * WORLD.near) / (WORLD.far - WORLD.near),
  ];
  function resize(w, h) {
    const max = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    const ratio = window.devicePixelRatio || 1;
    const dpr = Math.min(ratio, 2.5, Math.sqrt(10000000 / (w * h)), max[0] / w, max[1] / h);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    const crop = cropAt(w, h);
    lens = [1 / (WORLD.tangent * BACKPLATE.aspect * crop[0]), 1 / (WORLD.tangent * crop[1])];
    shift = 1 - (2 * midY(h)) / h;
  }
  function draw(angle) {
    const cam = cameraAt(angle);
    const { u } = shader;
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.clearColor(0.02, 0.023, 0.032, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(shader.p);
    gl.uniform3fv(u.uEye, cam.eye);
    gl.uniform3fv(u.uRight, cam.right);
    gl.uniform3fv(u.uUp, cam.up);
    gl.uniform3fv(u.uForward, cam.forward);
    gl.uniform2fv(u.uLens, lens);
    gl.uniform2fv(u.uDepthRange, depth);
    gl.uniform1f(u.uShift, shift);
    gl.uniform1i(u.uPhoto, 0);
    gl.uniform1i(u.uCity, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.enableVertexAttribArray(shader.xyz);
    gl.enableVertexAttribArray(shader.data);
    gl.vertexAttribPointer(shader.xyz, 3, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(shader.data, 3, gl.FLOAT, false, 24, 12);
    gl.drawElements(gl.TRIANGLES, mesh.surfaceIndexCount, gl.UNSIGNED_SHORT, 0);
    gl.disableVertexAttribArray(shader.xyz);
    gl.disableVertexAttribArray(shader.data);
  }
  return { resize, draw, refreshCity };
}

/**
 * Arranca el relieve y la vida sobre la escena ya compuesta por el bloque.
 * @returns {{resize: (w: number, h: number) => void, setVisible: (v: boolean) => void}}
 */
export default function startRelief({
  scene, photo, city, canvas,
}) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = window.matchMedia('(pointer: coarse)');
  let relief = null;
  let plate = null;
  let layer = null;
  let tried = false;
  let frame = 0;
  let last = 0;
  let elapsed = 0;
  let angle = 0;
  let target = 0;
  let inView = true;
  let visible = true;
  let ready = false;
  let redraw = true;
  let renderAngle = Infinity;
  let touchStart = null;
  let size = [scene.clientWidth, scene.clientHeight];
  canvas.style.opacity = '0';

  function resize(w = size[0], h = size[1]) {
    if (!w || !h) return;
    size = [w, h];
    if (relief) relief.resize(w, h);
    if (plate) plate.resize(w, h);
    redraw = true;
  }

  const canDraw = () => ready && plate && inView && visible && !document.hidden && !reduced.matches;

  function tick(now) {
    frame = 0;
    if (!canDraw()) return;
    const limit = coarse.matches ? 1000 / 25 : 1000 / 32;
    if (!last || now - last >= limit - 1) {
      const dt = last ? Math.min(0.15, (now - last) / 1000) : 1 / 32;
      last = now;
      elapsed += dt;
      angle += (target - angle) * (1 - Math.exp(-dt * 5.8));
      if (Math.abs(target - angle) < 0.000003) angle = target;
      if (relief && (redraw || Math.abs(angle - renderAngle) > 0.000002)) {
        relief.draw(angle);
        canvas.style.opacity = '1';
        redraw = false;
        renderAngle = angle;
      }
      if (!relief) scene.style.transform = `rotate(${-angle * 0.68}rad)`;
      plate.draw(relief ? angle : 0, elapsed);
      layer.style.opacity = '1';
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    if (reduced.matches) {
      angle = 0;
      target = 0;
      redraw = true;
      scene.style.transform = 'none';
      canvas.style.opacity = '0';
      if (layer) layer.style.opacity = '0';
    }
    if (canDraw()) frame = requestAnimationFrame(tick);
  }

  function load() {
    if (!photo.naturalWidth || !city.naturalWidth) return;
    ready = true;
    if (relief) {
      try {
        relief.refreshCity();
        redraw = true;
      } catch {
        relief = null;
        canvas.style.opacity = '0';
        scene.dataset.heroRenderer = 'photo-and-life';
      }
    }
    if (!reduced.matches && !tried) {
      tried = true;
      layer = document.createElement('canvas');
      layer.className = 'stadium-life';
      layer.setAttribute('aria-hidden', 'true');
      scene.append(layer);
      plate = makeLivePlate(layer, photo);
      try {
        relief = buildRenderer(canvas, photo, city);
        scene.dataset.heroRenderer = 'mesh-and-life';
        canvas.addEventListener('webglcontextlost', (event) => {
          event.preventDefault();
          relief = null;
          angle = 0;
          target = 0;
          canvas.style.opacity = '0';
          scene.dataset.heroRenderer = 'photo-and-life';
          resize();
          sync();
        }, { once: true });
      } catch {
        canvas.style.opacity = '0';
        scene.dataset.heroRenderer = 'photo-and-life';
      }
      resize();
    }
    sync();
  }

  function point(event) {
    if (!canDraw()) return;
    const r = scene.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    if (event.clientY < r.top || event.clientY > r.bottom
      || event.clientX < r.left || event.clientX > r.right) {
      target = 0;
      return;
    }
    if (event.pointerType === 'touch') {
      if (!touchStart || event.pointerId !== touchStart.id) return;
      const dx = event.clientX - touchStart.x;
      const dy = event.clientY - touchStart.y;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        touchStart = null;
        target = 0;
        return;
      }
      if (Math.abs(dx) > 9) target = slab(dx / (r.width * 0.4), -1, 1) * WORLD.maxAzimuth;
    } else {
      target = slab((2 * (event.clientX - r.left)) / r.width - 1, -1, 1) * WORLD.maxAzimuth;
    }
  }

  function reset() {
    target = 0;
    touchStart = null;
  }

  const passive = { passive: true };
  window.addEventListener('pointermove', point, passive);
  window.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'touch' || !canDraw()) return;
    const r = scene.getBoundingClientRect();
    if (event.clientY >= r.top && event.clientY <= r.bottom) {
      touchStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  }, passive);
  window.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') reset(); }, passive);
  window.addEventListener('pointercancel', reset, passive);
  document.documentElement.addEventListener('pointerleave', reset);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver((items) => {
    inView = items[0].isIntersecting;
    sync();
  }).observe(scene);
  reduced.addEventListener('change', load);
  photo.addEventListener('load', load, { once: true });
  city.addEventListener('load', load);
  load();

  return {
    resize,
    setVisible(value) {
      visible = Boolean(value);
      if (!visible) reset();
      sync();
    },
  };
}
