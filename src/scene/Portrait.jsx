import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { scene as shared, subscribe } from '../lib/store'

// Halftone portrait built from public/portrait.bin (see scripts/make_portrait.py).
// Assembles the first time About scrolls into view; dots near the cursor scatter.

const vert = /* glsl */ `
  attribute vec3 aStart;
  attribute float aTone, aEdge, aRand;
  uniform float uTime, uProgress, uCell, uPx, uDark, uMotion;
  uniform vec3 uMouse;
  varying float vEdge, vA;
  void main() {
    // light dots on a dark page follow lightness, or the portrait prints as a negative
    float tone = mix(aTone, 0.08 + (1.0 - aTone) * 0.92, uDark);
    vec3 p = position;
    p.z = (p.z - 0.5) * 0.45;
    // every dot waits a little (random + top to bottom) and lands exactly at uProgress = 1
    float delay = aRand * 0.35 + (1.0 - position.y) * 0.15;
    float t = clamp((uProgress - delay) / 0.35, 0.0, 1.0);
    t = 1.0 - pow(1.0 - t, 3.0);
    p = mix(aStart, p, t);
    vec2 d = p.xy - uMouse.xy;
    float f = exp(-dot(d, d) * 26.0) * uMotion;
    p.xy += normalize(d + 1e-4) * f * 0.16;
    p.z += f * 0.35;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // dot area tracks darkness, so the diameter tracks sqrt(tone)
    gl_PointSize = max(sqrt(tone) * 1.18, 0.16) * uCell * uPx * (4.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
    vEdge = aEdge;
    vA = t;
  }
`
const frag = /* glsl */ `
  uniform vec3 uInk, uAccent;
  varying float vEdge, vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.42, d);
    if (a < 0.01) discard;
    gl_FragColor = vec4(mix(uInk, uAccent, vEdge), a * vA);
    #include <colorspace_fragment>
  }
`

function themeColors() {
  const s = getComputedStyle(document.documentElement)
  const paper = new THREE.Color(s.getPropertyValue('--paper').trim())
  return {
    ink: new THREE.Color(s.getPropertyValue('--ink').trim()),
    accent: new THREE.Color(s.getPropertyValue('--accent').trim()),
    dark: paper.r * 0.3 + paper.g * 0.59 + paper.b * 0.11 < 0.5 ? 1 : 0,
  }
}

export default function Portrait({ onReady }) {
  const ref = useRef(null)

  useEffect(() => {
    const canvas = ref.current
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let disposed = false
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch {
      return // no WebGL: the photo underneath stays
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 3 / 4, 0.1, 50)
    // framed so the shoulders run off the bottom edge, like a cropped photo
    camera.position.set(0, 0.07, 4.0)
    const group = new THREE.Group()
    scene.add(group)

    const uniforms = {
      uTime: { value: 0 },
      uProgress: { value: reduce ? 1 : 0 },
      uCell: { value: 0.0136 },
      uPx: { value: 1 },
      uDark: { value: 0 },
      uMotion: { value: reduce ? 0 : 1 },
      uMouse: { value: new THREE.Vector3(9, 9, 0) },
      uInk: { value: new THREE.Color() },
      uAccent: { value: new THREE.Color() },
    }
    const applyTheme = () => {
      const c = themeColors()
      uniforms.uInk.value.copy(c.ink)
      uniforms.uAccent.value.copy(c.accent)
      uniforms.uDark.value = c.dark
    }
    applyTheme()
    let themeVersion = shared.themeVersion
    const unsubscribe = subscribe(() => {
      if (shared.themeVersion === themeVersion) return
      themeVersion = shared.themeVersion
      applyTheme()
    })

    const material = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms,
      transparent: true,
      depthWrite: false,
    })
    const geometry = new THREE.BufferGeometry()

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect()
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      // device pixels per world unit at the portrait plane
      uniforms.uPx.value =
        (height * renderer.getPixelRatio()) / (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z)
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    // pointer: turn slightly towards it, scatter dots beneath it
    const pointer = new THREE.Vector2()
    const target = new THREE.Vector3(9, 9, 0)
    const ray = new THREE.Raycaster()
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
    const onMove = (e) => {
      const r = canvas.getBoundingClientRect()
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(pointer, camera)
      if (ray.ray.intersectPlane(plane, target)) group.worldToLocal(target)
    }
    const onLeave = () => {
      target.set(9, 9, 0)
      pointer.set(0, 0)
    }
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerleave', onLeave)

    // render only while visible; start the assembly the first time it is seen
    let visible = false
    let started = reduce
    let t0 = 0
    const clock = new THREE.Clock()
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting
        if (visible && !started && geometry.attributes.position) {
          started = true
          t0 = performance.now()
        }
      },
      { threshold: 0.35 },
    )
    io.observe(canvas)

    renderer.setAnimationLoop(() => {
      if (!visible || !geometry.attributes.position) return
      if (!started) {
        started = true
        t0 = performance.now()
      }
      uniforms.uTime.value = clock.getElapsedTime()
      if (!reduce) uniforms.uProgress.value = Math.min((performance.now() - t0) / 2600, 1)
      uniforms.uMouse.value.lerp(target, 0.15)
      const k = reduce ? 1 : 0.06
      group.rotation.y += (pointer.x * 0.35 - group.rotation.y) * k
      group.rotation.x += (-pointer.y * 0.12 - group.rotation.x) * k
      renderer.render(scene, camera)
    })

    Promise.all([fetch('/portrait.json').then((r) => r.json()), fetch('/portrait.bin').then((r) => r.arrayBuffer())])
      .then(([meta, buf]) => {
        if (disposed) return
        const raw = new Uint16Array(buf)
        const N = meta.count
        const pos = new Float32Array(N * 3)
        const start = new Float32Array(N * 3)
        const tone = new Float32Array(N)
        const edge = new Float32Array(N)
        const rand = new Float32Array(N)
        for (let i = 0; i < N; i++) {
          const o = i * 5
          pos[i * 3] = (raw[o] / 65535) * 2 - 1
          pos[i * 3 + 1] = (raw[o + 1] / 65535) * 2 - 1
          pos[i * 3 + 2] = raw[o + 2] / 65535
          tone[i] = raw[o + 3] / 65535
          edge[i] = raw[o + 4] / 65535
          rand[i] = Math.random()
          const u = Math.random() * 2 - 1
          const th = Math.random() * Math.PI * 2
          const s = Math.sqrt(1 - u * u)
          const R = 3 + Math.random() * 4
          start[i * 3] = Math.cos(th) * s * R
          start[i * 3 + 1] = u * R
          start[i * 3 + 2] = Math.sin(th) * s * R
        }
        uniforms.uCell.value = meta.cell
        geometry.setAttribute('aStart', new THREE.BufferAttribute(start, 3))
        geometry.setAttribute('aTone', new THREE.BufferAttribute(tone, 1))
        geometry.setAttribute('aEdge', new THREE.BufferAttribute(edge, 1))
        geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 1))
        geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
        const points = new THREE.Points(geometry, material)
        points.frustumCulled = false
        group.add(points)
        resize()
        if (visible) {
          started = true
          t0 = performance.now()
        }
        onReady?.()
      })
      .catch(() => {
        /* data missing: the photo underneath stays */
      })

    return () => {
      disposed = true
      renderer.setAnimationLoop(null)
      io.disconnect()
      ro.disconnect()
      unsubscribe()
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      geometry.dispose()
      material.dispose()
      renderer.dispose()
    }
  }, [onReady])

  return <canvas ref={ref} className="portrait-canvas" aria-hidden="true" />
}
