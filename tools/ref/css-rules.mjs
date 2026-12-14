/*
 * Lista, en orden de cascada, las reglas del 2.º <style> de _ref/stripped.html cuyo selector
 * coincide con una expresión regular, con su @media/@supports. Sirve para saber qué valor
 * gana al final en un CSS hecho de capas que se sobrescriben.
 *
 * Uso: node tools/ref/css-rules.mjs "<regex de selector>" [--keyframes]
 *   node tools/ref/css-rules.mjs "^:root$"
 *   node tools/ref/css-rules.mjs "\.liquid-action|dossier-"
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Los scripts viven en tools/ref/; la referencia y lo generado, en _ref/ (fuera de git).
const here = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '_ref');
const html = readFileSync(join(here, 'stripped.html'), 'utf8');
const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
const css = styles.join('\n').replace(/\/\*[\s\S]*?\*\//g, '');

const pattern = new RegExp(process.argv[2] || '.', 'i');
const withKeyframes = process.argv.includes('--keyframes');

// Parser mínimo: recorre llaves y apila los at-rules.
const rules = [];
function parse(text, context) {
  let i = 0;
  while (i < text.length) {
    const open = text.indexOf('{', i);
    if (open < 0) break;
    const prelude = text.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < text.length && depth) {
      if (text[j] === '{') depth += 1;
      else if (text[j] === '}') depth -= 1;
      j += 1;
    }
    const body = text.slice(open + 1, j - 1);
    if (prelude.startsWith('@keyframes')) {
      if (withKeyframes) rules.push({ context, selector: prelude, body: body.trim() });
    } else if (prelude.startsWith('@')) {
      parse(body, [...context, prelude]);
    } else {
      rules.push({ context, selector: prelude, body: body.trim() });
    }
    i = j;
  }
}
parse(css, []);

let n = 0;
rules.forEach((rule, order) => {
  const selectors = rule.selector.split(',').map((s) => s.trim());
  if (!selectors.some((s) => pattern.test(s)) && !(withKeyframes && pattern.test(rule.selector))) return;
  n += 1;
  const ctx = rule.context.length ? `  [${rule.context.join(' » ')}]` : '';
  console.log(`#${order}${ctx}\n${rule.selector} {\n  ${rule.body.replace(/;\s*/g, ';\n  ').trim()}\n}\n`);
});
console.error(`${n} reglas de ${rules.length}`);
