/*
 * Parámetros de diagnóstico en la URL (RM-001, iPhone real). Sin `?debug=` no cambian nada.
 *
 *   ?debug=noestadio   el estadio sin relieve 3D ni vida (WebGL y lienzos): solo su foto
 *   ?debug=novideo     el spot sin vídeo: solo el póster
 *   ?debug=video720    el spot con la versión ligera de 720p (`/125/debug/spot-720.mp4`)
 *   ?debug=nomuro      sin el muro de historias (la sección queda vacía)
 *   ?debug=nogiro      sin la pantalla «Gira el móvil a vertical»
 *
 * Se combinan con comas (`?debug=noestadio,novideo`) o repitiendo el parámetro. Con alguno
 * activo, una etiqueta en la esquina inferior izquierda los muestra, para confirmar en la
 * captura qué se ha probado. Es solo para diagnóstico: el texto de la etiqueta no es contenido.
 */

const active = new Set(new URLSearchParams(window.location.search)
  .getAll('debug')
  .flatMap((value) => value.split(','))
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean));

/** Versión ligera del spot para ?debug=video720 (archivo del código, no de DA). */
export const debugVideo = () => `${window.hlx?.codeBasePath ?? ''}/debug/spot-720.mp4`;

/**
 * @param {string} name p. ej. 'noestadio'
 * @returns {boolean}
 */
export function debug(name) {
  return active.has(name);
}

/** Etiqueta con los parámetros activos (solo si hay alguno). */
export function showDebugBadge() {
  if (!active.size || document.getElementById('debug-badge')) return;
  const badge = document.createElement('div');
  badge.id = 'debug-badge';
  badge.setAttribute('aria-hidden', 'true');
  badge.textContent = `debug: ${[...active].join(' + ')}`;
  badge.style.cssText = 'position:fixed;left:6px;bottom:6px;z-index:2147483647;padding:3px 7px;'
    + 'border-radius:4px;background:#c00d;color:#fff;font:600 11px/1.2 system-ui,sans-serif;'
    + 'pointer-events:none';
  document.body.append(badge);
}
