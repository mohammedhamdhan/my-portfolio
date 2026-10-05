// Shared state between the DOM page and the WebGL scene.
// The scene reads `scene` every frame, so writes never re-render React.

export const scene = {
  focus: 'overview', // a CLUSTERS key or 'overview'
  results: [], // [{ chunk, norm }]
  queryAt: 0, // performance.now() of the last query, drives the line draw-in
  hoverProject: null,
  pointer: { x: 0, y: 0 },
  themeVersion: 0,
  // bullet <-> point link: hover wins over the one the scroll position picks
  hoverLink: null, // { chunk, el }
  autoLink: null, // { chunk, el }
  career: 0, // 0..1 scroll progress through the pinned Work section
  hintDismissed: false,
}

const listeners = new Set()

export function setScene(patch) {
  Object.assign(scene, patch)
  listeners.forEach((fn) => fn(scene))
}

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
