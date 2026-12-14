# AGENTS.md

Edge Delivery Services. Read a block first. Omissions are in the repo or known.

## Avoid
- Code lives in `125/` (blocks, scripts, styles, fonts, icons); pages live under `/125/` (realmadrid.com/125, Spanish only). `SITE_ROOT` in `125/scripts/placeholders.js`; `head.html` and `404.html` stay at the root with `/125/` hardcoded.
- No hand-written copy or URLs in JS/CSS: content comes from DA; UI strings from the `/125/placeholders` sheet via `t()`.
- `125/scripts/aem.js` is vendored. Never edit.
- Markup comes from the backend. `curl localhost:3000/125/x.plain.html` first.
- `buildAutoBlocks` rewrites content before your block runs.
- Authors omit and add cells. Decorate defensively.
- No build step; devDependencies only.
- Scope CSS to `.blockname`; `-wrapper`/`-container` are section classes.
- `fragment/fragment.js` is the only cross-block import. Otherwise use `/125/scripts/`.

## Outdated
- `fstab.yaml`, `helix-query.yaml`, `paths.json` are retired. Config lives at tools.aem.live.

## Remember
- `npx -y @adobe/aem-cli up`: local code, previewed content.
- Merging `main` ships code; content publishes separately.
- A PR without a `{branch}--125-aniversario--emma-martinprieto.aem.page/125/{path}` link is rejected.
- Design reference: `_ref/Real_Madrid_125_Landing_V13.html` (gitignored, ~49 MB of base64). Never read it whole: `node tools/ref/strip-base64.mjs` → `_ref/stripped.html` + `_ref/assets-index.json`; `node tools/ref/css-rules.mjs "<selector regex>"` for the winning cascade; `node tools/ref/extract-asset.mjs n=path` for assets.
- All committed files are served. Use `.hlxignore`.
- Skills: `/plugin marketplace add adobe/skills`, then `aem-edge-delivery-services` (23 skills). For docs, search `site:www.aem.live <terms>`.
