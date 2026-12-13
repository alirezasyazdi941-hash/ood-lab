# OOD-Lab

Out-of-Distribution Diagnostic & Generalization Laboratory — a bilingual (EN/FA) WebXR + scientific ML research instrument.

**Fully static, flat, no server and no build step.** All computation runs in the browser and all experiment records are stored in the browser's **IndexedDB** (`ood_lab_registry_v1`), with a localStorage fallback.

## Files (flat, all in the repo root)

- `index.html`, `index.css`, `index.js` — entry
- `vendor.js` — pre-bundled three.js + XR Blocks (so no CDN/npm is needed)
- `*.js` — engines, UI, storage (`experimentRegistry.js` = IndexedDB layer), i18n, tests

## Deploy on GitHub Pages

1. Upload all files to the repo root.
2. Settings → Pages → Deploy from a branch → `main` / `(root)`.

## Run locally

Any static server works (ES modules need http, not file://):

    python3 -m http.server 3000
