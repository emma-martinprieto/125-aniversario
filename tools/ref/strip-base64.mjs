/*
 * Genera _ref/stripped.html a partir de la referencia de diseño, sustituyendo cada
 * data:<mime>;base64,<payload> por un marcador [[B64#n mime ~KB]], y los bloques de base64
 * "sueltos" (sin prefijo data:, ≥ 400 caracteres) por [[RAW64#n ~KB]].
 * Además escribe _ref/assets-index.json (n, mime, tamaño, offset y contexto previo) para
 * poder extraer después fuentes, imágenes y vídeos sin volver a leer el HTML entero.
 *
 * Uso: node tools/ref/strip-base64.mjs [entrada] [salida]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Los scripts viven en tools/ref/; la referencia y lo generado, en _ref/ (fuera de git).
const here = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '_ref');
const input = process.argv[2] || join(here, 'Real_Madrid_125_Landing_V13.html');
const output = process.argv[3] || join(here, 'stripped.html');

const src = readFileSync(input, 'utf8');
const index = [];
let n = 0;

const kb = (len) => `${Math.round((len * 3) / 4 / 1024)}KB`;

// 1. data URIs (pueden llevar parámetros: data:font/woff2;charset=utf-8;base64,...)
let out = src.replace(
  /data:([a-z0-9.+-]+\/[a-z0-9.+-]+)((?:;[a-z0-9-]+=[^;,"')\s]+)*);base64,([A-Za-z0-9+/=\\\s]+)/gi,
  (match, mime, params, payload, offset) => {
    n += 1;
    const context = src.slice(Math.max(0, offset - 160), offset).replace(/\s+/g, ' ');
    index.push({
      n, kind: 'data', mime, params, chars: payload.length, size: kb(payload.length), offset, context,
    });
    return `data:${mime}${params};base64,[[B64#${n} ${mime} ~${kb(payload.length)}]]`;
  },
);

// 2. base64 sin prefijo data: (p. ej. cadenas para atob() o fetch de blobs)
out = out.replace(/[A-Za-z0-9+/]{400,}={0,2}/g, (match) => {
  n += 1;
  index.push({ n, kind: 'raw', chars: match.length, size: kb(match.length) });
  return `[[RAW64#${n} ~${kb(match.length)}]]`;
});

writeFileSync(output, out);
writeFileSync(join(here, 'assets-index.json'), JSON.stringify(index, null, 2));

console.log(`entrada: ${(src.length / 1048576).toFixed(1)} MB · salida: ${(out.length / 1024).toFixed(0)} KB · ${index.length} assets`);
