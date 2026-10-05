import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { CAREER_PATH, CHUNKS, CLUSTERS } from '../data/resume'
import { scene, subscribe } from '../lib/store'

const CLUSTER_KEYS = Object.keys(CLUSTERS)
const HINT_CHUNK = CHUNKS.findIndex((c) => c.title === 'Cryptarch')
const ORIGIN = new THREE.Vector3()

function rng(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function gauss(r) {
  return Math.sqrt(-2 * Math.log(r() + 1e-6)) * Math.cos(2 * Math.PI * r())
}

function readTheme() {
  const s = getComputedStyle(document.documentElement)
  const out = {
    ink: new THREE.Color(s.getPropertyValue('--ink').trim()),
    accent: new THREE.Color(s.getPropertyValue('--accent').trim()),
  }
  const paper = new THREE.Color(s.getPropertyValue('--paper').trim())
  out.dark = paper.r * 0.3 + paper.g * 0.59 + paper.b * 0.11 < 0.5
  return out
}

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------------------------------------------------------------------------
// Geometry: chunk points, ambient "embedding dust", and intra-cluster kNN edges
// ---------------------------------------------------------------------------
function buildIndex(dense) {
  const r = rng(7)
  const chunkPos = CHUNKS.map((c) => {
    const [x, y, z] = CLUSTERS[c.cluster].pos
    const v = new THREE.Vector3(gauss(r), gauss(r), gauss(r)).multiplyScalar(0.62)
    return new THREE.Vector3(x, y, z).add(v)
  })

  const dust = []
  const perCluster = dense ? 420 : 220
  CLUSTER_KEYS.forEach((key, ci) => {
    const [x, y, z] = CLUSTERS[key].pos
    for (let i = 0; i < perCluster; i++) {
      const s = 0.55 + r() * 1.5
      dust.push([x + gauss(r) * s, y + gauss(r) * s, z + gauss(r) * s, ci])
    }
  })
  // filaments: the path the career actually took, as a faint manifold
  const path = ['nus', 'sap-joule', 'sap-genai', 'cloudflare', 'awards', 'classpartner', 'aml', 'kampung', 'stack']
  for (let p = 0; p < path.length - 1; p++) {
    const a = new THREE.Vector3(...CLUSTERS[path[p]].pos)
    const b = new THREE.Vector3(...CLUSTERS[path[p + 1]].pos)
    const n = dense ? 110 : 60
    for (let i = 0; i < n; i++) {
      const t = r()
      const v = a.clone().lerp(b, t)
      const w = 0.35 + Math.sin(t * Math.PI) * 0.6
      dust.push([v.x + gauss(r) * w, v.y + gauss(r) * w, v.z + gauss(r) * w, -1])
    }
  }
  const field = dense ? 1500 : 700
  for (let i = 0; i < field; i++) {
    const u = r() * 2 - 1
    const th = r() * Math.PI * 2
    const rad = 9 + Math.pow(r(), 0.6) * 12
    const s = Math.sqrt(1 - u * u)
    dust.push([Math.cos(th) * s * rad, u * rad * 0.62, Math.sin(th) * s * rad, -1])
  }

  const n = dust.length
  const pos = new Float32Array(n * 3)
  const start = new Float32Array(n * 3)
  const rand = new Float32Array(n)
  const size = new Float32Array(n)
  dust.forEach(([x, y, z], i) => {
    pos.set([x, y, z], i * 3)
    const u = r() * 2 - 1
    const th = r() * Math.PI * 2
    const s = Math.sqrt(1 - u * u)
    const R = 40 + r() * 30
    start.set([Math.cos(th) * s * R, u * R, Math.sin(th) * s * R], i * 3)
    rand[i] = r()
    size[i] = 0.55 + Math.pow(r(), 3) * 1.4
  })

  // kNN edges inside each cluster (k = 2)
  const edges = []
  chunkPos.forEach((p, i) => {
    const near = chunkPos
      .map((q, j) => ({ j, d: p.distanceTo(q) }))
      .filter(({ j }) => j !== i && CHUNKS[j].cluster === CHUNKS[i].cluster)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
    near.forEach(({ j }) => edges.push(p.x, p.y, p.z, chunkPos[j].x, chunkPos[j].y, chunkPos[j].z))
  })

  return { chunkPos, pos, start, rand, size, edges: new Float32Array(edges) }
}

// ---------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------
const dustVert = /* glsl */ `
  attribute vec3 aStart;
  attribute float aRand;
  attribute float aSize;
  uniform float uTime, uProgress, uSize, uPR, uFocusAmt;
  uniform vec3 uFocus;
  varying float vAlpha;
  varying float vNear;
  void main() {
    float t = clamp(uProgress * 1.7 - aRand * 0.7, 0.0, 1.0);
    t = 1.0 - pow(1.0 - t, 4.0);
    vec3 p = mix(aStart, position, t);
    p += 0.06 * vec3(sin(uTime * 0.5 + aRand * 31.0), cos(uTime * 0.4 + aRand * 17.0), sin(uTime * 0.45 + aRand * 11.0));
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float near = 1.0 - smoothstep(1.2, 6.0, distance(position, uFocus));
    vNear = near * uFocusAmt;
    float depth = smoothstep(70.0, 6.0, -mv.z) * smoothstep(3.0, 9.0, -mv.z);
    vAlpha = depth * mix(0.55, mix(0.28, 1.0, near), uFocusAmt) * t;
    gl_PointSize = min(uSize * aSize * uPR * (12.0 / -mv.z), 9.0 * uPR);
    gl_Position = projectionMatrix * mv;
  }
`
const dustFrag = /* glsl */ `
  uniform vec3 uInk, uAccent;
  uniform float uOpacity;
  varying float vAlpha;
  varying float vNear;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.32, d);
    gl_FragColor = vec4(mix(uInk, uAccent, vNear * 0.42), a * vAlpha * uOpacity);
    #include <colorspace_fragment>
  }
`
const chunkVert = /* glsl */ `
  attribute float aHi;
  attribute float aRand;
  uniform float uTime, uProgress, uSize, uPR;
  varying float vHi;
  varying float vIn;
  void main() {
    float t = clamp(uProgress * 1.7 - 0.4 - aRand * 0.3, 0.0, 1.0);
    vIn = t;
    vHi = aHi;
    vec3 p = position + 0.05 * vec3(sin(uTime * 0.7 + aRand * 9.0), cos(uTime * 0.6 + aRand * 7.0), 0.0);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float pulse = 1.0 + aHi * (0.7 + 0.12 * sin(uTime * 3.0 + aRand * 6.0));
    gl_PointSize = min(uSize * pulse * uPR * (12.0 / -mv.z), 64.0 * uPR) * t;
    gl_Position = projectionMatrix * mv;
  }
`
const chunkFrag = /* glsl */ `
  uniform vec3 uInk, uAccent;
  varying float vHi;
  varying float vIn;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float ring = smoothstep(0.5, 0.45, d) * smoothstep(0.33, 0.39, d);
    float dot = smoothstep(0.2, 0.14, d);
    float fill = smoothstep(0.42, 0.36, d) * 0.12 * (1.0 + vHi * 2.0);
    float a = max(max(ring, dot), fill);
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(uInk, uAccent, vHi), a * vIn * mix(0.85, 1.0, vHi));
    #include <colorspace_fragment>
  }
`
const lineVert = /* glsl */ `
  attribute float aT;
  attribute float aW;
  varying float vT;
  varying float vW;
  void main() {
    vT = aT; vW = aW;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const lineFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uDraw, uOpacity;
  varying float vT;
  varying float vW;
  void main() {
    if (vT > uDraw) discard;
    float dash = step(0.5, fract(vT * 22.0 - uDraw * 3.0));
    gl_FragColor = vec4(uColor, uOpacity * vW * mix(0.55, 1.0, dash));
    #include <colorspace_fragment>
  }
`

const tubeVert = /* glsl */ `
  varying float vU;
  void main() {
    vU = uv.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const tubeFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uDraw, uOpacity;
  varying float vU;
  void main() {
    if (vU > uDraw) discard;
    // brighter just behind the head, so the line reads as travelling
    float head = smoothstep(uDraw - 0.08, uDraw, vU);
    gl_FragColor = vec4(uColor, uOpacity * (0.55 + 0.45 * head));
    #include <colorspace_fragment>
  }
`

const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

// Work section scroll progress -> where the head of the career line sits.
// The dwell windows match CAREER_STAGES in App.jsx.
function headU(p, u) {
  const seg = (a, b, x, y) => u[x] + (u[y] - u[x]) * ease(Math.min(Math.max((p - a) / (b - a), 0), 1))
  if (p < 0.3) return u[0]
  if (p < 0.4) return seg(0.3, 0.4, 0, 1)
  if (p < 0.63) return u[1]
  if (p < 0.73) return seg(0.63, 0.73, 1, 2)
  if (p < 0.9) return u[2]
  // epilogue: the line runs on to where it all started
  return seg(0.9, 1, 2, 3)
}

// ---------------------------------------------------------------------------
function Index({ labelsRef, tooltipRef, linkRef, hintRef }) {
  const { size, camera, gl } = useThree()
  const dense = size.width > 760
  const data = useMemo(() => buildIndex(dense), [dense])
  const theme = useRef(readTheme())
  const intro = useRef({ t0: performance.now(), done: reduceMotion() })
  const hovered = useRef(-1)
  const hiTarget = useMemo(() => new Float32Array(CHUNKS.length), [])

  const dustMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: dustVert,
        fragmentShader: dustFrag,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uSize: { value: 5.6 },
          uPR: { value: 1 },
          uFocus: { value: new THREE.Vector3() },
          uFocusAmt: { value: 0 },
          uInk: { value: new THREE.Color() },
          uAccent: { value: new THREE.Color() },
          uOpacity: { value: 1 },
        },
      }),
    [],
  )
  const chunkMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: chunkVert,
        fragmentShader: chunkFrag,
        transparent: true,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uSize: { value: 21 },
          uPR: { value: 1 },
          uInk: { value: new THREE.Color() },
          uAccent: { value: new THREE.Color() },
        },
      }),
    [],
  )
  const edgeMat = useMemo(
    () => new THREE.LineBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }),
    [],
  )
  const queryMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: lineVert,
        fragmentShader: lineFrag,
        transparent: true,
        depthWrite: false,
        uniforms: { uColor: { value: new THREE.Color() }, uDraw: { value: 0 }, uOpacity: { value: 0.9 } },
      }),
    [],
  )

  const dustGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(data.pos, 3))
    g.setAttribute('aStart', new THREE.BufferAttribute(data.start, 3))
    g.setAttribute('aRand', new THREE.BufferAttribute(data.rand, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(data.size, 1))
    return g
  }, [data])

  const chunkGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const p = new Float32Array(CHUNKS.length * 3)
    data.chunkPos.forEach((v, i) => p.set([v.x, v.y, v.z], i * 3))
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('aHi', new THREE.BufferAttribute(new Float32Array(CHUNKS.length), 1))
    g.setAttribute('aRand', new THREE.BufferAttribute(new Float32Array(CHUNKS.map((_, i) => (i * 0.618) % 1)), 1))
    g.computeBoundingSphere()
    return g
  }, [data])

  const edgeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(data.edges, 3))
    return g
  }, [data])

  // query lines are rebuilt whenever results change
  const queryGeo = useMemo(() => new THREE.BufferGeometry(), [])
  const queryNode = useRef()
  const queryPoint = useRef(new THREE.Vector3())

  // career path: a soft arc through each stop, arc-length parameterised
  const career = useMemo(() => {
    const stops = CAREER_PATH.map((k) => new THREE.Vector3(...CLUSTERS[k].pos))
    const pts = []
    stops.forEach((p, i) => {
      pts.push(p)
      if (i < stops.length - 1) {
        const mid = p.clone().lerp(stops[i + 1], 0.5)
        mid.add(mid.clone().normalize().multiplyScalar(1.6)).add(new THREE.Vector3(0, 1.2, 0))
        pts.push(mid)
      }
    })
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    const samples = curve.getSpacedPoints(600)
    const u = stops.map((stop) => {
      let best = 0
      let bd = Infinity
      samples.forEach((q, i) => {
        const d = q.distanceToSquared(stop)
        if (d < bd) {
          bd = d
          best = i / 600
        }
      })
      return best
    })
    const geo = new THREE.TubeGeometry(curve, 400, 0.022, 6, false)
    const mat = new THREE.ShaderMaterial({
      vertexShader: tubeVert,
      fragmentShader: tubeFrag,
      transparent: true,
      depthWrite: false,
      uniforms: { uColor: { value: new THREE.Color() }, uDraw: { value: 0 }, uOpacity: { value: 0 } },
    })
    return { curve, u, geo, mat }
  }, [])
  const headRef = useRef()

  useEffect(() => {
    const applyTheme = () => {
      theme.current = readTheme()
      const { ink, accent } = theme.current
      dustMat.uniforms.uInk.value.copy(ink)
      dustMat.uniforms.uAccent.value.copy(accent)
      chunkMat.uniforms.uInk.value.copy(ink)
      chunkMat.uniforms.uAccent.value.copy(accent)
      edgeMat.color.copy(ink)
      queryMat.uniforms.uColor.value.copy(accent)
      career.mat.uniforms.uColor.value.copy(accent)
      if (queryNode.current) queryNode.current.material.color.copy(accent)
      if (headRef.current) headRef.current.material.color.copy(accent)
    }
    applyTheme()

    let lastResults = null
    let lastTheme = scene.themeVersion
    const onChange = () => {
      if (scene.themeVersion !== lastTheme) {
        lastTheme = scene.themeVersion
        applyTheme()
      }
      if (scene.results === lastResults) return
      lastResults = scene.results
      const res = scene.results
      if (!res.length) {
        queryGeo.setDrawRange(0, 0)
        return
      }
      // the query lands at the score-weighted centroid of its hits, lifted toward the viewer
      const q = new THREE.Vector3()
      let wsum = 0
      res.forEach(({ chunk, norm }) => {
        q.addScaledVector(data.chunkPos[chunk.id], norm)
        wsum += norm
      })
      q.divideScalar(wsum)
      q.add(q.clone().sub(ORIGIN).normalize().multiplyScalar(2.2)).add(new THREE.Vector3(0, 1.4, 0))
      queryPoint.current.copy(q)
      const SEG = 24
      const pos = []
      const ts = []
      const ws = []
      res.forEach(({ chunk, norm }) => {
        const p = data.chunkPos[chunk.id]
        for (let s = 0; s < SEG; s++) {
          const a = s / SEG
          const b = (s + 1) / SEG
          const pa = q.clone().lerp(p, a)
          const pb = q.clone().lerp(p, b)
          pos.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z)
          ts.push(a, b)
          ws.push(0.35 + norm * 0.65, 0.35 + norm * 0.65)
        }
      })
      queryGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      queryGeo.setAttribute('aT', new THREE.Float32BufferAttribute(ts, 1))
      queryGeo.setAttribute('aW', new THREE.Float32BufferAttribute(ws, 1))
      queryGeo.setDrawRange(0, Infinity)
      queryGeo.computeBoundingSphere()
    }
    onChange()
    return subscribe(onChange)
  }, [data, dustMat, chunkMat, edgeMat, queryMat, queryGeo, career])

  // camera rig state
  const rig = useRef({
    pos: new THREE.Vector3(0, 2, 30),
    look: new THREE.Vector3(),
    offset: 0,
    focusAmt: 0,
    focus: new THREE.Vector3(),
  })
  const tmp = useMemo(
    () => ({ v: new THREE.Vector3(), w: new THREE.Vector3(), proj: new THREE.Vector3(), head: new THREE.Vector3() }),
    [],
  )
  // DOM blocks the cluster labels should never sit on; refreshed about once a second
  const obstacles = useRef({ els: [], at: -10 })

  useFrame((state, dt) => {
    dt = Math.min(dt, 0.05)
    const t = state.clock.elapsedTime
    const reduce = reduceMotion()
    const pr = gl.getPixelRatio()

    // intro: the index "assembles" once
    let progress = 1
    if (!intro.current.done) {
      progress = Math.min((performance.now() - intro.current.t0) / 2600, 1)
      if (progress >= 1) intro.current.done = true
    }
    for (const m of [dustMat, chunkMat]) {
      m.uniforms.uTime.value = reduce ? 0 : t
      m.uniforms.uProgress.value = progress
      m.uniforms.uPR.value = pr
    }

    // ---- where should we be looking?
    const key = scene.hoverProject || scene.focus
    const c = CLUSTERS[key]
    const hasQuery = scene.results.length > 0
    const inHero = scene.focus === 'overview'
    const wideView = key === 'wide'
    const wide = size.width > 900
    const r = rig.current
    const desiredPos = tmp.v
    const desiredLook = tmp.w
    let desiredOffset = 0
    let focusAmt = 0

    const inCareer = key === 'career'
    const uHead = headU(scene.career, career.u)
    if (inCareer) {
      career.curve.getPointAt(uHead, tmp.head)
      desiredLook.copy(tmp.head)
      const dir = desiredLook.clone().add(new THREE.Vector3(0, 2.2, 7)).normalize()
      desiredPos.copy(desiredLook).addScaledVector(dir, 9.5)
      desiredPos.x += scene.pointer.x * 0.8
      desiredPos.y += scene.pointer.y * 0.5
      desiredOffset = -0.2
      focusAmt = 1
      r.focus.lerp(desiredLook, 1 - Math.exp(-dt * 3))
    } else if (c) {
      desiredLook.set(...c.pos)
      const dir = desiredLook.clone().add(new THREE.Vector3(0, 2.2, 7)).normalize()
      desiredPos.copy(desiredLook).addScaledVector(dir, wide ? 8.5 : 11)
      desiredPos.x += scene.pointer.x * 0.8
      desiredPos.y += scene.pointer.y * 0.5
      desiredOffset = wide ? -0.2 : 0
      focusAmt = 1
      r.focus.lerp(desiredLook, 1 - Math.exp(-dt * 3))
    } else if (hasQuery && inHero) {
      desiredLook.copy(queryPoint.current).multiplyScalar(0.7)
      const ang = 0.35 + scene.pointer.x * 0.2
      desiredPos.set(Math.sin(ang) * 20, 3 + scene.pointer.y * 1.5, Math.cos(ang) * 20)
      desiredOffset = wide ? -0.17 : 0
      focusAmt = 0.25
      r.focus.lerp(queryPoint.current, 1 - Math.exp(-dt * 3))
    } else {
      const orbit = reduce ? 0.35 : 0.35 + t * 0.035
      const ang = orbit + scene.pointer.x * 0.22
      // 'wide' pulls all the way back so the whole index reads as one object
      const dist = wideView ? (wide ? 40 : 52) : wide ? 25 : 34
      desiredLook.set(0, 0, 0)
      desiredPos.set(Math.sin(ang) * dist, (wideView ? 6 : 2.5) + scene.pointer.y * 2, Math.cos(ang) * dist)
      desiredOffset = wide ? (wideView ? -0.26 : -0.2) : 0
    }

    const k = reduce ? 1 : 1 - Math.exp(-dt * 1.8)
    r.pos.lerp(desiredPos, k)
    r.look.lerp(desiredLook, k)
    r.offset += (desiredOffset - r.offset) * k
    r.focusAmt += (focusAmt - r.focusAmt) * k
    camera.position.copy(r.pos)
    camera.lookAt(r.look)
    camera.setViewOffset(size.width, size.height, r.offset * size.width, 0, size.width, size.height)
    // overlays below project with this frame's camera, not last frame's
    camera.updateMatrixWorld()

    const targetDim = wideView ? 0.85 : 1
    r.dim = (r.dim ?? 1) + (targetDim - (r.dim ?? 1)) * k
    dustMat.uniforms.uOpacity.value = r.dim * (theme.current.dark ? 1.3 : 1)
    dustMat.uniforms.uFocus.value.copy(r.focus)
    dustMat.uniforms.uFocusAmt.value = r.focusAmt

    // ---- chunk highlight targets
    hiTarget.fill(0)
    if (c) CHUNKS.forEach((ch, i) => ch.cluster === key && (hiTarget[i] = 0.55))
    const showResults = inHero || scene.focus === 'nus'
    if (showResults) scene.results.forEach(({ chunk, norm }) => (hiTarget[chunk.id] = Math.max(hiTarget[chunk.id], 0.45 + norm * 0.55)))
    const link = scene.hoverLink || scene.autoLink
    const linkOn = !!link && link.chunk >= 0 && size.width > 900 && (inCareer || !!c)
    if (linkOn) hiTarget[link.chunk] = 1
    // the hint pulses one point until the visitor has hovered something or searched
    const hintOn = inHero && !hasQuery && !scene.hintDismissed && progress >= 1
    if (hintOn) hiTarget[HINT_CHUNK] = 0.55 + 0.45 * Math.sin(t * 3.2)
    if (hovered.current >= 0) hiTarget[hovered.current] = 1
    const hi = chunkGeo.attributes.aHi
    let dirty = false
    for (let i = 0; i < hiTarget.length; i++) {
      const next = hi.array[i] + (hiTarget[i] - hi.array[i]) * (reduce ? 1 : 1 - Math.exp(-dt * 6))
      if (Math.abs(next - hi.array[i]) > 1e-4) {
        hi.array[i] = next
        dirty = true
      }
    }
    if (dirty) hi.needsUpdate = true

    // ---- query lines draw in
    r.lines = (r.lines ?? 0) + ((hasQuery && inHero ? 0.9 : 0) - (r.lines ?? 0)) * (reduce ? 1 : 1 - Math.exp(-dt * 5))
    queryMat.uniforms.uOpacity.value = r.lines
    if (hasQuery && r.lines > 0.02) {
      const since = (performance.now() - scene.queryAt) / 900
      queryMat.uniforms.uDraw.value = reduce ? 1 : Math.min(since, 1)
      if (queryNode.current) {
        queryNode.current.visible = true
        queryNode.current.material.opacity = r.lines
        queryNode.current.position.copy(queryPoint.current)
        queryNode.current.rotation.y = t * 0.8
        queryNode.current.rotation.x = t * 0.5
      }
    } else if (queryNode.current) queryNode.current.visible = false

    // ---- career line: drawn up to the head in Work, shown whole as a recap in the wide views
    const tubeTarget = inCareer ? 1 : wideView ? 0.4 : 0
    r.tube = (r.tube ?? 0) + (tubeTarget - (r.tube ?? 0)) * (reduce ? 1 : 1 - Math.exp(-dt * 4))
    career.mat.uniforms.uOpacity.value = r.tube
    const drawTarget = inCareer ? uHead : wideView ? 1 : (r.draw ?? 0)
    r.draw = (r.draw ?? 0) + (drawTarget - (r.draw ?? 0)) * (reduce ? 1 : 1 - Math.exp(-dt * 5))
    career.mat.uniforms.uDraw.value = r.draw
    if (headRef.current) {
      headRef.current.visible = r.tube > 0.05 && inCareer
      career.curve.getPointAt(Math.min(Math.max(r.draw, 0), 1), headRef.current.position)
      headRef.current.scale.setScalar(reduce ? 1 : 1 + 0.25 * Math.sin(t * 4))
    }

    // ---- leader line from the bullet being read to its point
    const svg = linkRef.current
    if (svg) {
      let shown = false
      if (linkOn && link.el?.isConnected) {
        const er = link.el.getBoundingClientRect()
        const box = link.el.closest('.panel, .proj-list')?.getBoundingClientRect() || er
        tmp.proj.copy(data.chunkPos[link.chunk]).project(camera)
        if (tmp.proj.z < 1 && er.bottom > 0 && er.top < size.height) {
          const ex = (tmp.proj.x * 0.5 + 0.5) * size.width
          const ey = (-tmp.proj.y * 0.5 + 0.5) * size.height
          const sx = box.right + 10
          const sy = er.top + Math.min(14, er.height / 2)
          const mx = sx + Math.max(40, (ex - sx) * 0.45)
          svg.children[0].setAttribute('d', `M${sx.toFixed(1)},${sy.toFixed(1)} C${mx.toFixed(1)},${sy.toFixed(1)} ${mx.toFixed(1)},${ey.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`)
          svg.children[1].setAttribute('cx', sx.toFixed(1))
          svg.children[1].setAttribute('cy', sy.toFixed(1))
          svg.children[2].setAttribute('cx', ex.toFixed(1))
          svg.children[2].setAttribute('cy', ey.toFixed(1))
          shown = ex > sx + 30
        }
      }
      svg.dataset.show = shown ? 'true' : 'false'
    }

    // DOM blocks that overlays should never sit on; the element list refreshes about once a second
    const ob = obstacles.current
    if (t - ob.at > 1) {
      ob.at = t
      ob.els = [...document.querySelectorAll('.hero__name, .hero__intro, [data-solid], .h2, .dot-hint__text')]
    }
    const hintBox = hintRef.current?.firstElementChild
    const hintVisible = hintRef.current?.dataset.show === 'true'
    const rects = ob.els
      .filter((el) => el !== hintBox || hintVisible)
      .map((el) => {
        const b = el.getBoundingClientRect()
        return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, el }
      })
      .filter((b) => b.bottom > 0 && b.top < size.height)

    // ---- "every ring is a fact" hint, pinned beside its point
    const hint = hintRef.current
    if (hint) {
      let shown = false
      if (hintOn) {
        tmp.proj.copy(data.chunkPos[HINT_CHUNK]).project(camera)
        const hx = (tmp.proj.x * 0.5 + 0.5) * size.width
        const hy = (-tmp.proj.y * 0.5 + 0.5) * size.height
        hint.style.transform = `translate3d(${hx.toFixed(1)}px, ${hy.toFixed(1)}px, 0)`
        // try the four corners around the point; keep the current one while it stays clear
        const W = 270
        const H = 64
        const boxes = {
          br: [hx + 18, hy + 10],
          bl: [hx - 18 - W, hy + 10],
          tr: [hx + 18, hy - 10 - H],
          tl: [hx - 18 - W, hy - 10 - H],
        }
        const clear = (k) => {
          if (!boxes[k]) return false
          const [bx, by] = boxes[k]
          if (bx < 8 || by < 72 || bx + W > size.width - 8 || by + H > size.height - 8) return false
          return !rects.some((b) => b.el !== hintBox && bx < b.right && bx + W > b.left && by < b.bottom && by + H > b.top)
        }
        const current = hint.dataset.pos
        const pos = clear(current) ? current : ['br', 'tr', 'bl', 'tl'].find(clear)
        if (pos) hint.dataset.pos = pos
        shown = tmp.proj.z < 1 && !!pos
      }
      hint.dataset.show = shown ? 'true' : 'false'
    }

    // ---- project cluster labels into screen space (no React renders)
    const mid01 = (career.u[0] + career.u[1]) / 2
    const mid12 = (career.u[1] + career.u[2]) / 2
    const mid23 = (career.u[2] + career.u[3]) / 2
    const careerKey = inCareer ? CAREER_PATH[uHead < mid01 ? 0 : uHead < mid12 ? 1 : uHead < mid23 ? 2 : 3] : null
    const labels = labelsRef.current?.children
    if (labels) {
      for (let i = 0; i < labels.length; i++) {
        const el = labels[i]
        const ck = el.dataset.key
        tmp.proj.set(...CLUSTERS[ck].pos)
        tmp.proj.y += 1.9
        tmp.proj.project(camera)
        const behind = tmp.proj.z > 1
        const x = (tmp.proj.x * 0.5 + 0.5) * size.width
        const y = (-tmp.proj.y * 0.5 + 0.5) * size.height
        const active = ck === key || ck === careerKey
        const base = c || inCareer ? (active ? 1 : 0.18) : wideView ? 0.5 : hasQuery ? 0.4 : 0.85
        // hide a label that would land on text
        const hw = (el.offsetWidth || 80) / 2 + 6
        const covered = rects.some((b) => x + hw > b.left && x - hw < b.right && y > b.top - 4 && y - 26 < b.bottom)
        el.style.opacity = behind || covered ? 0 : String(base * progress)
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`
        el.classList.toggle('is-active', active)
      }
    }
  })

  const onMove = (e) => {
    const target = e.nativeEvent?.target
    if (target && target.closest && target.closest('[data-solid]')) return onLeave()
    e.stopPropagation()
    const i = e.index
    if (i == null) return
    hovered.current = i
    scene.hintDismissed = true
    const tip = tooltipRef.current
    if (tip) {
      const ch = CHUNKS[i]
      tip.querySelector('[data-t]').textContent = ch.title
      tip.querySelector('[data-b]').textContent = ch.text
      tip.querySelector('[data-c]').textContent = CLUSTERS[ch.cluster].label
      const x = Math.min(e.nativeEvent.clientX + 18, window.innerWidth - 300)
      const y = Math.min(e.nativeEvent.clientY + 18, window.innerHeight - 160)
      tip.style.transform = `translate3d(${x}px, ${y}px, 0)`
      tip.dataset.show = 'true'
    }
    document.body.style.cursor = 'pointer'
  }
  const onLeave = () => {
    hovered.current = -1
    if (tooltipRef.current) tooltipRef.current.dataset.show = 'false'
    document.body.style.cursor = ''
  }
  const onClick = (e) => {
    const target = e.nativeEvent?.target
    if (target && target.closest && target.closest('[data-solid]')) return
    if (e.index == null) return
    document.getElementById(CHUNKS[e.index].section)?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth' })
  }

  return (
    <>
      <points geometry={dustGeo} material={dustMat} frustumCulled={false} />
      <lineSegments geometry={edgeGeo} material={edgeMat} />
      <lineSegments geometry={queryGeo} material={queryMat} frustumCulled={false} />
      <points
        geometry={chunkGeo}
        material={chunkMat}
        onPointerMove={onMove}
        onPointerOut={onLeave}
        onClick={onClick}
      />
      <mesh geometry={career.geo} material={career.mat} frustumCulled={false} />
      <mesh ref={headRef} visible={false}>
        <sphereGeometry args={[0.14, 16, 12]} />
        <meshBasicMaterial />
      </mesh>
      <mesh ref={queryNode} visible={false}>
        <octahedronGeometry args={[0.32, 0]} />
        <meshBasicMaterial wireframe transparent />
      </mesh>
    </>
  )
}

export default function IndexScene() {
  const labelsRef = useRef()
  const tooltipRef = useRef()
  const linkRef = useRef()
  const hintRef = useRef()
  return (
    <div className="index-scene" aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ fov: 42, near: 0.1, far: 200, position: [0, 2, 30] }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        raycaster={{ params: { Points: { threshold: 0.32 } } }}
        eventSource={document.getElementById('root')}
        eventPrefix="client"
      >
        <Index labelsRef={labelsRef} tooltipRef={tooltipRef} linkRef={linkRef} hintRef={hintRef} />
      </Canvas>
      <div ref={labelsRef} className="cluster-labels">
        {Object.entries(CLUSTERS).map(([key, c]) => (
          <span key={key} data-key={key} className="cluster-label">
            {c.label}
          </span>
        ))}
      </div>
      <svg ref={linkRef} className="link-layer" data-show="false">
        <path className="link-layer__path" />
        <circle className="link-layer__start" r="3.5" />
        <circle className="link-layer__end" r="10" />
      </svg>
      <div ref={hintRef} className="dot-hint" data-show="false">
        <span className="dot-hint__text">Every ring is one fact from my resume. Hover one to read it.</span>
      </div>
      <div ref={tooltipRef} className="chunk-tip" data-show="false">
        <span data-c className="chunk-tip__cluster" />
        <strong data-t />
        <span data-b />
      </div>
    </div>
  )
}
