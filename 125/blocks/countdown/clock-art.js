/*
 * Reloj vectorial (V13, script 7: rm125ClockArt). Copia el reloj del DOM a un SVG con los
 * contornos de Arizona para que la cámara pueda entrar en el hueco de una cifra (o del
 * cero de 2027) sin que el texto se pixele. El DOM sigue siendo el texto accesible; el SVG
 * es decorativo. Los colores salen del CSS computado del propio reloj.
 */
const NS = 'http://www.w3.org/2000/svg';
const UNITS = 1000;

const node = (name, attrs = {}) => {
  const el = document.createElementNS(NS, name);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
};

const set = (el, key, value) => {
  const s = String(value);
  if (el.getAttribute(key) !== s) el.setAttribute(key, s);
};

/**
 * @param {Element} panel .clock-panel
 * @param {SVGSVGElement} svg #clock-ink
 * @param {object} styles contornos (Thin para las cifras, Medium para el cero de la fecha)
 * @returns {{measure: () => void, tick: () => void, camera: (z: number, f: number) => void}}
 */
export default function createClockArt(panel, svg, styles) {
  const face = styles.Thin;
  const stub = document.createElement('canvas').getContext('2d');
  const defs = node('defs');
  Object.entries(face.glyphs).forEach(([number, glyph]) => {
    defs.append(node('path', { id: `clock-glyph-${number}`, d: glyph.d }));
  });
  defs.append(node('path', { id: 'clock-date-zero-medium', d: styles.Medium.glyphs['0'].d }));
  const sheet = node('g');
  svg.append(defs, sheet);
  const counters = [...panel.querySelectorAll('.clock-number')].map((el, i) => {
    const g = node('g');
    sheet.append(g);
    return {
      el, i, g, uses: [], value: '', anchors: [], cx: 0, baseline: 0, size: 0, width: 0,
    };
  });
  const labels = [...panel.querySelectorAll('.clock-layout > .clock-caption, .clock-label, .clock-foot .clock-caption, .clock-detail')]
    .map((el) => {
      const text = node('text', { 'text-anchor': 'middle' });
      sheet.append(text);
      return { el, text };
    });
  const dateZero = node('use', { href: '#clock-date-zero-medium' });
  sheet.append(dateZero);
  let W = 1;
  let H = 1;
  let aim = { x: 0, y: 0 };
  let zoom = 1;
  let track = 0;
  let hasMetrics = false;
  let dateAnchor = null;

  function baseline(rect, style) {
    const size = parseFloat(style.fontSize);
    stub.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
    const m = stub.measureText('Hg');
    const ascent = m.fontBoundingBoxAscent || size * 0.967;
    const descent = m.fontBoundingBoxDescent || size * 0.266;
    return rect.top + (rect.height - ascent - descent) / 2 + ascent;
  }

  function placeNumbers(c, force) {
    const value = c.el.textContent.trim();
    if (!value || (!force && c.value === value)) return;
    c.value = value;
    while (c.uses.length < value.length) {
      const use = node('use');
      c.uses.push(use);
      c.g.append(use);
    }
    while (c.uses.length > value.length) c.uses.pop().remove();
    const em = Math.min(c.size, c.width / (Math.max(1, value.length) * 0.56));
    const s = em / UNITS;
    const step = em * 0.557;
    const start = c.cx - ((value.length - 1) * step) / 2;
    c.anchors = [];
    [...value].forEach((ch, i) => {
      const glyph = face.glyphs[ch];
      if (!glyph) return;
      const x = start + i * step - (glyph.advance * s) / 2;
      const y = c.baseline;
      const use = c.uses[i];
      set(use, 'href', `#clock-glyph-${ch}`);
      set(use, 'transform', `translate(${x.toFixed(3)} ${y.toFixed(3)}) scale(${s.toFixed(7)} ${(-s).toFixed(7)})`);
      if (glyph.aperture) {
        c.anchors.push({
          unit: c.i,
          index: i,
          ch,
          x: x + glyph.aperture[0] * s,
          y: y - glyph.aperture[1] * s,
          r: glyph.apertureRadius * s,
        });
      }
    });
  }

  // El cero de 2027 está en la fecha en los dos modos del reloj. Se dibuja con el contorno
  // Medium en la posición nativa del carácter, para que su hueco no dependa del kerning.
  function dateAperture(entry) {
    const t = entry.text;
    const content = t.textContent;
    const index = content.lastIndexOf('0');
    const glyph = styles.Medium.glyphs['0'];
    if (index < 0) return null;
    const size = parseFloat(t.getAttribute('font-size'));
    const scale = size / UNITS;
    const spacing = parseFloat(t.getAttribute('letter-spacing')) || 0;
    let x;
    let y;
    try {
      const pos = t.getStartPositionOfChar(index);
      x = pos.x;
      y = pos.y;
    } catch {
      stub.font = `${t.getAttribute('font-weight')} ${size}px ${t.getAttribute('font-family')}`;
      const line = stub.measureText(content).width + (content.length - 1) * spacing;
      x = Number(t.getAttribute('x')) - line * 0.5
        + stub.measureText(content.slice(0, index)).width + index * spacing;
      y = Number(t.getAttribute('y'));
    }
    const left = node('tspan', { x: x - spacing, y, 'text-anchor': 'end' });
    const right = node('tspan', { x: x + glyph.advance * scale + spacing, y, 'text-anchor': 'start' });
    left.textContent = content.slice(0, index);
    right.textContent = content.slice(index + 1);
    t.textContent = '';
    t.append(left, right);
    set(t, 'aria-label', content);
    set(dateZero, 'transform', `translate(${x.toFixed(5)} ${y.toFixed(5)}) scale(${scale.toFixed(7)} ${(-scale).toFixed(7)})`);
    return {
      unit: -1,
      index,
      ch: '0',
      x: x + glyph.aperture[0] * scale,
      y: y - glyph.aperture[1] * scale,
      r: glyph.apertureRadius * scale,
    };
  }

  function chooseAperture() {
    let candidates = [counters[1], counters[2], counters[0]].flatMap((c) => c?.anchors || []);
    if (!candidates.length) candidates = counters[3]?.anchors.slice() || [];
    if (candidates.length) {
      const cost = (a) => Math.abs(a.x - W / 2) + 0.18 * Math.abs(a.y - H / 2) - 1.5 * a.r;
      candidates.sort((a, b) => cost(a) - cost(b));
      [aim] = candidates;
    } else if (dateAnchor) {
      aim = dateAnchor;
    }
  }

  function projection(aperture) {
    const nominalEnd = 1 / (1 - 0.982);
    // El cero de la fecha es más pequeño que una cifra: se viaja lo bastante para que el
    // último encuadre quepa también en su círculo inscrito.
    const reach = (Math.hypot(W, H) * 0.56) / Math.max(0.1, aperture.r || 1);
    const terminal = Math.max(nominalEnd, reach);
    const p = Math.min(1, Math.max(0, Math.log(zoom) / Math.log(nominalEnd)));
    const z = zoom * (terminal / nominalEnd) ** (p * p * (3 - 2 * p));
    return {
      x: aperture.x - (aperture.x + (W * 0.5 - aperture.x) * track) / z,
      y: aperture.y - (aperture.y + (H * 0.5 - aperture.y) * track) / z,
      z,
    };
  }

  function render() {
    if (!hasMetrics) return;
    const view = projection(aim);
    set(svg, 'viewBox', [view.x, view.y, W / view.z, H / view.z].map((n) => n.toFixed(5)).join(' '));
  }

  function measure() {
    const layer = panel.getBoundingClientRect();
    W = layer.width;
    H = layer.height;
    if (W <= 0 || H <= 0) return;
    counters.forEach((c) => {
      const style = getComputedStyle(c.el);
      const box = c.el.getBoundingClientRect();
      c.size = parseFloat(style.fontSize);
      c.width = c.el.parentElement.getBoundingClientRect().width;
      c.cx = box.left - layer.left + box.width * 0.5;
      c.baseline = baseline(box, style) - layer.top;
      set(c.g, 'fill', style.color);
      set(c.g, 'fill-opacity', style.opacity);
      placeNumbers(c, true);
    });
    const locale = document.documentElement.lang;
    labels.forEach(({ el, text }) => {
      const box = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      set(text, 'x', (box.left - layer.left + box.width / 2).toFixed(3));
      set(text, 'y', (baseline(box, style) - layer.top).toFixed(3));
      set(text, 'fill', style.color);
      set(text, 'font-family', style.fontFamily);
      set(text, 'font-size', style.fontSize);
      set(text, 'font-weight', style.fontWeight);
      set(text, 'letter-spacing', style.letterSpacing === 'normal' ? '0' : style.letterSpacing);
      const content = el.textContent.trim();
      text.textContent = style.textTransform === 'uppercase' ? content.toLocaleUpperCase(locale) : content;
    });
    const date = labels.find((entry) => entry.el.querySelector('time'));
    if (date) set(dateZero, 'fill', getComputedStyle(date.el).color);
    dateAnchor = date ? dateAperture(date) : null;
    chooseAperture();
    hasMetrics = true;
    panel.classList.add('vector-ready');
    render();
  }

  return {
    measure,
    tick() {
      if (!hasMetrics) return;
      counters.forEach((c) => placeNumbers(c, false));
      // El centro óptico se fija al entrar en la cifra: los segundos siguen cambiando las
      // cifras, pero solo el scroll mueve la proyección.
      if (zoom <= 1.001) chooseAperture();
    },
    camera(z, f) {
      zoom = z;
      track = f;
      render();
    },
  };
}
