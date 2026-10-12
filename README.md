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
- `src/scene/Portrait.jsx`: the About portrait. It shows the painted `public/me-illustration.jpg` (lanterns, stars and fireflies animate in a shader); clicking it, or the button, dissolves it to reveal the real photo `public/me-photo.webp` (a crop of `me.jpg` lined up with the painting).
- `src/App.jsx`: page sections. Any element with `data-focus="<cluster>"` steers the camera while it's in view.
- `src/index.css`: design tokens (light and dark) and all styles.

The 3D layer is lazy-loaded and skipped when WebGL is unavailable. Motion respects `prefers-reduced-motion`.
