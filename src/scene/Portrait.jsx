import { useEffect, useRef } from 'react'
import * as THREE from 'three'

// About portrait, two faces stacked in one frame:
// - "art": the painted illustration (public/me-illustration.jpg), quietly alive: lanterns
//   flicker, stars twinkle, fireflies drift, a soft light passes over, hair stirs.
// - "photo": the real photo (public/me-photo.webp, cropped from me.jpg to line up with it).
// Switching crumbles the painting away with a glowing edge to reveal the photo beneath,
// and paints it back over. With reduced motion the idle effects run slower and nothing sways.

const ART_FULL = 1.15 // dissolve threshold at which the whole painting shows

// ---------------------------------------------------------------- painted illustration
const artVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const artFrag = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uTime, uReveal, uAnim, uFull;
  uniform vec2 uPointer;
  uniform vec3 uEdge;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }

  void main() {
    vec2 uv = vUv;
    // breathing: a very slow zoom about the chest, and a touch of parallax from the pointer
    float breath = sin(uTime * 1.1) * 0.0035 * uFull;
    uv = (uv - vec2(0.5, 0.15)) * (1.0 - breath) + vec2(0.5, 0.15);
    uv = (uv - 0.5) * 0.985 + 0.5 + uPointer * 0.006;

    // breeze: dark hair pixels in the top band ripple sideways
    float lum0 = dot(texture2D(uTex, uv).rgb, vec3(0.299, 0.587, 0.114));
    float hair = smoothstep(0.66, 0.78, uv.y) * (1.0 - smoothstep(0.16, 0.3, lum0));
    uv.x += sin(uTime * 1.7 + uv.y * 34.0) * 0.0022 * hair * uFull;

    vec3 col = texture2D(uTex, uv).rgb;
    float lum = dot(col, vec3(0.299, 0.587, 0.114));

    // lanterns and windows: bright warm areas glow and flicker
    float warm = smoothstep(0.5, 0.82, lum) * smoothstep(0.08, 0.3, col.r - col.b);
    float flick = noise(uv * 7.0 + vec2(0.0, uTime * 0.9 * uAnim)) - 0.45;
    col += col * warm * flick * 0.45 * uAnim;

    // stars: small bright points in the blue sky twinkle
    float sky = smoothstep(0.05, 0.22, col.b - col.r) * smoothstep(0.6, 0.85, uv.y);
    float star = smoothstep(0.45, 0.75, lum) * sky;
    col += star * (0.5 + 0.5 * sin(uTime * 3.0 * uAnim + hash(floor(uv * 140.0)) * 30.0)) * 0.7;

    // a soft warm light passes over every ~10 s
    float s = uv.x * 0.6 + uv.y * 0.4;
    float head = fract(uTime / 10.0) * 1.7 - 0.35;
    col += vec3(1.0, 0.78, 0.5) * exp(-pow((s - head) / 0.13, 2.0)) * 0.07 * uAnim;

    // dissolve: noise decides which parts go first; the boundary glows
    float n = noise(vUv * 9.0) * 0.7 + noise(vUv * 33.0) * 0.3;
    float edge = uReveal - n;
    if (edge < 0.0) discard;
    float band = 1.0 - smoothstep(0.0, 0.05, edge);
    col = mix(col, uEdge * 1.4, band * step(uReveal, 1.08));
    gl_FragColor = vec4(col, 1.0);
  }
`

// ---------------------------------------------------------------- fireflies
const flyVert = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uAnim, uPR, uHalfW, uHalfH, uAmount;
  varying float vA;
  void main() {
    float speed = 0.02 + aSeed.z * 0.035;
    float y = fract(aSeed.y + uTime * speed * uAnim);
    vec3 p = vec3(
      (aSeed.x * 2.0 - 1.0) * uHalfW + sin(uTime * 0.6 * uAnim + aSeed.w * 6.28) * 0.05,
      (y * 2.0 - 1.0) * uHalfH,
      0.05);
    // fade in at the bottom, out at the top, and pulse
    float life = smoothstep(0.0, 0.15, y) * (1.0 - smoothstep(0.75, 1.0, y));
    vA = life * (0.45 + 0.55 * sin(uTime * (1.5 + aSeed.w * 2.0) + aSeed.w * 20.0)) * uAmount;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (8.0 + aSeed.z * 16.0) * uPR;
    gl_Position = projectionMatrix * mv;
  }
`
const flyFrag = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float glow = exp(-d * d * 28.0) + exp(-d * d * 220.0) * 0.8;
    // alpha carries the glow, so it also reads right where the canvas is transparent
    gl_FragColor = vec4(1.0, 0.78, 0.38, clamp(glow * max(vA, 0.0), 0.0, 1.0));
  }
`

// ---------------------------------------------------------------- real photo
const photoFrag = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec2 uPointer;
  uniform float uZoom;
  varying vec2 vUv;
  void main() {
    vec2 uv = (vUv - 0.5) * (0.985 - uZoom) + 0.5 + uPointer * 0.008;
    gl_FragColor = vec4(texture2D(uTex, uv).rgb, 1.0);
  }
`

const easeInOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)

export default function Portrait({ showPhoto, onToggle, onReady }) {
  const ref = useRef(null)
  const modeRef = useRef(showPhoto)
  const toggleRef = useRef(onToggle)

  useEffect(() => {
    modeRef.current = showPhoto
    toggleRef.current = onToggle
  }, [showPhoto, onToggle])

  useEffect(() => {
    const canvas = ref.current
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let disposed = false
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    } catch {
      return // no WebGL: the image underneath stays
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(30, 3 / 4, 0.1, 50)
    camera.position.set(0, 0, 4.0)
    const viewH = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z
    const quad = new THREE.PlaneGeometry(1, 1)

    // ---- the real photo, underneath
    const photoUniforms = { uTex: { value: null }, uPointer: { value: new THREE.Vector2() }, uZoom: { value: 0 } }
    const photoMat = new THREE.ShaderMaterial({ vertexShader: artVert, fragmentShader: photoFrag, uniforms: photoUniforms })
    const photo = new THREE.Mesh(quad, photoMat)
    photo.visible = false
    scene.add(photo)

    // ---- the painting, on top
    const anim = reduce ? 0.45 : 1
    const artUniforms = {
      uTex: { value: null },
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uAnim: { value: anim },
      uFull: { value: reduce ? 0 : 1 },
      uPointer: { value: new THREE.Vector2() },
      uEdge: { value: new THREE.Color(1.0, 0.72, 0.36) },
    }
    const artMat = new THREE.ShaderMaterial({ vertexShader: artVert, fragmentShader: artFrag, uniforms: artUniforms })
    const art = new THREE.Mesh(quad, artMat)
    art.position.z = 0.001
    art.visible = false
    scene.add(art)

    // ---- fireflies over the painting
    const FLIES = 34
    const seeds = new Float32Array(FLIES * 4).map(() => Math.random())
    const flyGeo = new THREE.BufferGeometry()
    flyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLIES * 3), 3))
    flyGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4))
    const flyUniforms = {
      uTime: { value: 0 },
      uAnim: { value: anim },
      uPR: { value: renderer.getPixelRatio() },
      uHalfW: { value: 0.75 },
      uHalfH: { value: viewH / 2 },
      uAmount: { value: 0 },
    }
    const flyMat = new THREE.ShaderMaterial({
      vertexShader: flyVert,
      fragmentShader: flyFrag,
      uniforms: flyUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const flies = new THREE.Points(flyGeo, flyMat)
    flies.frustumCulled = false
    scene.add(flies)

    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect()
      if (!width || !height) return
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      photo.scale.set(viewH * camera.aspect, viewH, 1)
      art.scale.copy(photo.scale)
      flyUniforms.uHalfW.value = (viewH * camera.aspect) / 2
    }
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    // ---- pointer: a little parallax on both images
    const pointer = new THREE.Vector2()
    const onMove = (e) => {
      const r = canvas.getBoundingClientRect()
      pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    }
    const onLeave = () => pointer.set(0, 0)
    const onClick = () => toggleRef.current?.()
    canvas.addEventListener('pointermove', onMove)
    canvas.addEventListener('pointerleave', onLeave)
    canvas.addEventListener('pointercancel', onLeave)
    canvas.addEventListener('click', onClick)

    // ---- switching between the two faces
    let loaded = 0 // both images have to load
    let shown = null // the face currently on screen (or on its way)
    let tAt = 0
    let revealFrom = 0
    const DUR = reduce ? 700 : 1500

    let visible = false
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting), { threshold: 0.3 })
    io.observe(canvas)

    const clock = new THREE.Clock()
    renderer.setAnimationLoop(() => {
      if (!visible || loaded < 2) return
      const now = performance.now()
      const t = clock.getElapsedTime()
      const want = modeRef.current ? 'photo' : 'art'
      if (want !== shown) {
        // the first time, the painting paints itself in over a blank frame
        photo.visible = shown !== null
        shown = want
        tAt = now
        revealFrom = artUniforms.uReveal.value
      }
      const k = easeInOut(Math.min((now - tAt) / DUR, 1))
      const target = shown === 'photo' ? 0 : ART_FULL
      artUniforms.uReveal.value = revealFrom + (target - revealFrom) * k
      art.visible = artUniforms.uReveal.value > 0.001
      if (shown === 'art' && k >= 1) photo.visible = false
      const artAmt = Math.min(artUniforms.uReveal.value / ART_FULL, 1)
      flyUniforms.uAmount.value = artAmt
      flies.visible = artAmt > 0.01
      // the photo settles from a slight zoom as it is uncovered
      photoUniforms.uZoom.value = reduce ? 0 : artAmt * 0.03

      artUniforms.uTime.value = t
      flyUniforms.uTime.value = t
      artUniforms.uPointer.value.lerp(pointer, 0.06)
      photoUniforms.uPointer.value.copy(artUniforms.uPointer.value)
      renderer.render(scene, camera)
    })

    const loadTexture = (url, into) =>
      new THREE.TextureLoader().load(
        url,
        (tex) => {
          if (disposed) return tex.dispose()
          tex.colorSpace = THREE.NoColorSpace // sample raw sRGB; the shaders write it straight out
          tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
          into.uTex.value = tex
          if (++loaded === 2) {
            resize()
            onReady?.()
          }
        },
        undefined,
        () => {
          /* image missing: the plain image underneath stays */
        },
      )
    loadTexture('/me-illustration.jpg', artUniforms)
    loadTexture('/me-photo.webp', photoUniforms)

    return () => {
      disposed = true
      renderer.setAnimationLoop(null)
      io.disconnect()
      ro.disconnect()
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointercancel', onLeave)
      canvas.removeEventListener('click', onClick)
      artUniforms.uTex.value?.dispose()
      photoUniforms.uTex.value?.dispose()
      quad.dispose()
      artMat.dispose()
      photoMat.dispose()
      flyGeo.dispose()
      flyMat.dispose()
      renderer.dispose()
    }
  }, [onReady])

  return <canvas ref={ref} className="portrait-canvas" aria-hidden="true" />
}
