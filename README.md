# Mohammed Hamdhan, portfolio

The site is a 3D vector index of my resume. Every fact is a point, clustered by role or project.
The search box ranks facts with BM25 in the browser and draws retrieval lines to the matching points.
Scrolling flies the camera to the cluster for each section.

## Run

```bash
npm install
npm run dev     # http://localhost:5173
npm run build
```

## Where things live

- `src/data/resume.js`: all content, plus the retrieval chunks and cluster positions. Edit this to update the site.
- `src/lib/search.js`: the BM25 index (tokenizer, synonyms, scoring).
- `src/lib/store.js`: shared state between the page and the WebGL scene (focus, results, pointer).
- `src/scene/IndexScene.jsx`: React Three Fiber scene with custom point shaders, the camera rig, the career path and cluster labels.
- `src/scene/Portrait.jsx`: the halftone particle portrait in About. Its dots come from `public/portrait.bin`, built by `scripts/make_portrait.py` (run it again if you change the photo).
- `src/App.jsx`: page sections. Any element with `data-focus="<cluster>"` steers the camera while it's in view.
- `src/index.css`: design tokens (light and dark) and all styles.

The 3D layer is lazy-loaded and skipped when WebGL is unavailable. Motion respects `prefers-reduced-motion`.
