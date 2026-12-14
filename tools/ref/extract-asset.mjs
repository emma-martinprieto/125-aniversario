/*
 * Extrae a disco assets en base64 de la referencia por su número en _ref/assets-index.json.
 * Uso: node tools/ref/extract-asset.mjs <n>=<ruta destino> [<n>=<ruta> ...]
 *   node tools/ref/extract-asset.mjs 2=125/fonts/arizona-thin.woff2 5=125/fonts/rm-neue-regular.woff2
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Los scripts viven en tools/ref/; la referencia y lo generado, en _ref/ (fuera de git).
const here = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '_ref');
const src = readFileSync(join(here, 'Real_Madrid_125_Landing_V13.html'), 'utf8');
// Mismo patrón y orden que strip-base64.mjs: el n-ésimo match es el asset n.
const re = /data:([a-z0-9.+-]+\/[a-z0-9.+-]+)((?:;[a-z0-9-]+=[^;,"')\s]+)*);base64,([A-Za-z0-9+/=\\\s]+)/gi;
const payloads = [...src.matchAll(re)].map((m) => ({ mime: m[1], data: m[3] }));

process.argv.slice(2).forEach((arg) => {
  const [n, out] = arg.split('=');
  const asset = payloads[Number(n) - 1];
  if (!asset) throw new Error(`No existe el asset ${n}`);
  const bytes = Buffer.from(asset.data.replace(/\\\s*|\s+/g, ''), 'base64');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, bytes);
  console.log(`#${n} ${asset.mime} → ${out} (${(bytes.length / 1024).toFixed(1)} KB)`);
});
