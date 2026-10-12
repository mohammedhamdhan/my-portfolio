import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  Copy,
  LinkedinLogo,
  GithubLogo,
  MagnifyingGlass,
  Moon,
  Sun,
  X,
  Plus,
} from '@phosphor-icons/react'
import {
  CERT,
  CHUNKS,
  CLUSTERS,
  EDUCATION,
  EXPERIENCE,
  PROFILE,
  PROJECTS,
  RECOGNITION,
  SKILLS,
  SUGGESTIONS,
  chunkId,
} from './data/resume'
import { search } from './lib/search'
import { scene, setScene } from './lib/store'

const IndexScene = lazy(() => import('./scene/IndexScene'))
const Portrait = lazy(() => import('./scene/Portrait'))

const prefersReduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}

class SceneBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

// ---------------------------------------------------------------------------
// Theme: follows the system until the visitor picks one
// ---------------------------------------------------------------------------
function useTheme() {
  const [choice, setChoice] = useState(() => {
    try {
      return localStorage.getItem('theme')
    } catch {
      return null
    }
  })
  const [systemDark, setSystemDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = (e) => setSystemDark(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const resolved = choice || (systemDark ? 'dark' : 'light')
  useEffect(() => {
    const root = document.documentElement
    if (choice) root.dataset.theme = choice
    else delete root.dataset.theme
    setScene({ themeVersion: scene.themeVersion + 1 })
  }, [choice, systemDark])

  const toggle = () => {
    const next = resolved === 'dark' ? 'light' : 'dark'
    setChoice(next)
    try {
      localStorage.setItem('theme', next)
    } catch {
      /* storage unavailable */
    }
  }
  return { resolved, toggle }
}

// ---------------------------------------------------------------------------
// Which part of the index should the camera fly to?
// ---------------------------------------------------------------------------
function useFocusTracking() {
  useEffect(() => {
    const els = () => document.querySelectorAll('[data-focus]')
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setScene({ focus: e.target.dataset.focus })
      },
      { rootMargin: '-48% 0px -48% 0px' },
    )
    els().forEach((el) => io.observe(el))
    // data-focus changes on the projects list, and Work swaps layouts across breakpoints:
    // re-read the focus of whatever sits at the centre, and observe any new sections
    const mo = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === 'childList') {
          els().forEach((el) => io.observe(el))
          continue
        }
        const el = m.target
        const r = el.getBoundingClientRect()
        if (r.top < innerHeight / 2 && r.bottom > innerHeight / 2) setScene({ focus: el.dataset.focus })
      }
    })
    mo.observe(document.querySelector('main'), { attributes: true, attributeFilter: ['data-focus'], subtree: true, childList: true })

    const onPointer = (e) => {
      scene.pointer.x = (e.clientX / innerWidth) * 2 - 1
      scene.pointer.y = -((e.clientY / innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onPointer, { passive: true })
    return () => {
      io.disconnect()
      mo.disconnect()
      window.removeEventListener('pointermove', onPointer)
    }
  }, [])
}

// ---------------------------------------------------------------------------
// Name whose letters widen toward the cursor (Archivo's width axis)
// ---------------------------------------------------------------------------
function KineticName({ text }) {
  const ref = useRef(null)
  useEffect(() => {
    const root = ref.current
    if (!root || prefersReduced() || !matchMedia('(hover: hover)').matches) return
    const letters = [...root.querySelectorAll('[data-l]')]
    let raf = 0
    let px = -1e4
    let py = -1e4
    const paint = () => {
      raf = 0
      for (const el of letters) {
        const r = el.getBoundingClientRect()
        const d = Math.hypot(r.left + r.width / 2 - px, r.top + r.height / 2 - py)
        const f = Math.max(0, 1 - d / 320)
        el.style.fontStretch = `${(112 - f * 50).toFixed(1)}%`
        el.style.fontWeight = String(Math.round(820 - f * 520))
      }
    }
    const move = (e) => {
      px = e.clientX
      py = e.clientY
      if (!raf) raf = requestAnimationFrame(paint)
    }
    const leave = () => {
      px = py = -1e4
      if (!raf) raf = requestAnimationFrame(paint)
    }
    const hero = root.closest('section')
    hero.addEventListener('pointermove', move)
    hero.addEventListener('pointerleave', leave)
    return () => {
      hero.removeEventListener('pointermove', move)
      hero.removeEventListener('pointerleave', leave)
      cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <h1 ref={ref} className="hero__name" aria-label={text}>
      {text.split(' ').map((word, wi) => (
        <span key={wi} className="hero__word" aria-hidden="true">
          {[...word].map((ch, i) => (
            <span key={i} data-l className="hero__letter" style={{ '--i': wi * 8 + i }}>
              {ch}
            </span>
          ))}
        </span>
      ))}
    </h1>
  )
}

// ---------------------------------------------------------------------------
// The search console: real BM25 over the resume, results drawn in 3D
// ---------------------------------------------------------------------------
const DEMO_QUERY = 'multi-agent'

function ResumeSearch() {
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)
  const [demo, setDemo] = useState(false)
  const timer = useRef(0)

  const run = (value) => {
    const hits = value.trim() ? search(value, 5) : []
    setResults(value.trim() ? hits : null)
    setScene({ results: hits, queryAt: performance.now() })
  }
  const runRef = useRef(run)
  runRef.current = run

  // Once per visit: after the intro, type an example query so the idea shows itself.
  // Any input from the visitor cancels it.
  useEffect(() => {
    if (prefersReduced()) return
    try {
      if (sessionStorage.getItem('demo-seen')) return
    } catch {
      /* storage unavailable: just run it */
    }
    const timers = []
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart']
    const off = () => events.forEach((ev) => window.removeEventListener(ev, cancel))
    const cancel = () => {
      timers.forEach(clearTimeout)
      off()
    }
    events.forEach((ev) => window.addEventListener(ev, cancel, { passive: true }))
    timers.push(
      setTimeout(() => {
        if (window.scrollY > 40) return cancel()
        ;[...DEMO_QUERY].forEach((_, i) =>
          timers.push(
            setTimeout(() => {
              const v = DEMO_QUERY.slice(0, i + 1)
              setQ(v)
              if (i === DEMO_QUERY.length - 1) {
                runRef.current(v)
                setDemo(true)
                off()
                try {
                  sessionStorage.setItem('demo-seen', '1')
                } catch {
                  /* ignore */
                }
              }
            }, i * 85),
          ),
        )
      }, 4200),
    )
    return cancel
  }, [])

  const onChange = (e) => {
    const v = e.target.value
    setDemo(false)
    setQ(v)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => run(v), 160)
  }
  const pick = (s) => {
    setDemo(false)
    setQ(s)
    run(s)
  }
  const clear = () => {
    setDemo(false)
    setQ('')
    run('')
  }
  const open = (chunk) =>
    document.getElementById(chunk.section)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth' })

  return (
    <div className="search" data-solid>
      <label htmlFor="q" className="search__label">
        Search my resume
      </label>
      <form
        className="search__field"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          clearTimeout(timer.current)
          run(q)
        }}
      >
        <MagnifyingGlass size={20} weight="bold" aria-hidden="true" />
        <input
          id="q"
          value={q}
          onChange={onChange}
          placeholder="Try a tool, a company or a result"
          autoComplete="off"
          spellCheck="false"
          aria-describedby="q-help"
          aria-controls="q-results"
        />
        {q && (
          <button type="button" className="search__clear" onClick={clear} aria-label="Clear search">
            <X size={16} weight="bold" />
          </button>
        )}
      </form>
      <p id="q-help" className="search__help">
        {CHUNKS.length} facts, ranked with BM25 in your browser. Matches light up in the index.
      </p>

      <div id="q-results" aria-live="polite">
        {results === null && (
          <div className="search__suggest">
            {SUGGESTIONS.map((s) => (
              <button key={s} type="button" className="chip" onClick={() => pick(s)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {results && results.length === 0 && (
          <p className="search__empty">
            Nothing matched “{q}”. Try a company like SAP, a tool like LangGraph, or a number like 81%.
          </p>
        )}
        {demo && results?.length > 0 && <p className="search__demo">Example search. Type your own.</p>}
        {results && results.length > 0 && (
          <ol className="results">
            {results.map(({ chunk, norm }) => (
              <li key={chunk.id}>
                <button type="button" className="result" onClick={() => open(chunk)}>
                  <span className="result__score">{norm.toFixed(2)}</span>
                  <span className="result__body">
                    <span className="result__title">{chunk.title}</span>
                    <span className="result__where">{CLUSTERS[chunk.cluster].label}</span>
                  </span>
                  <ArrowUpRight size={16} weight="bold" aria-hidden="true" className="result__go" />
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
function Nav({ theme }) {
  return (
    <header className="nav">
      <a href="#top" className="nav__mark" aria-label="Mohammed Hamdhan, back to top">
        MH
      </a>
      <nav aria-label="Sections">
        <a href="#work">Work</a>
        <a href="#projects">Projects</a>
        <a href="#about">About</a>
        <a href="#contact">Contact</a>
      </nav>
      <button
        type="button"
        className="icon-btn"
        onClick={theme.toggle}
        aria-label={theme.resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      >
        {theme.resolved === 'dark' ? <Sun size={18} weight="bold" /> : <Moon size={18} weight="bold" />}
      </button>
    </header>
  )
}

function Hero() {
  return (
    <section id="top" className="hero" data-focus="overview">
      <div className="hero__inner">
        <KineticName text={PROFILE.name} />
        <p className="hero__intro">{PROFILE.intro}</p>
        <ResumeSearch />
      </div>
    </section>
  )
}

// Bullets that point at their own dot in the index while hovered.
function LinkedPoints({ points, chunks, active = -1 }) {
  return (
    <ul className="points">
      {points.map((text, i) => {
        const chunk = chunkId(chunks[i])
        return (
          <li
            key={text}
            data-linked={active === i}
            onMouseEnter={(e) => setScene({ hoverLink: { chunk, el: e.currentTarget }, hintDismissed: true })}
            onMouseLeave={() => setScene({ hoverLink: null })}
          >
            {text}
          </li>
        )
      })}
    </ul>
  )
}

function JobBody({ job, active }) {
  return (
    <>
      <p className="step__period">{job.period}</p>
      <h3 className="step__company">{job.company}</h3>
      <p className="step__role">
        {job.role}
        {job.team && <span className="step__team">{job.team}</span>}
      </p>
      <p className="step__lead">{job.lead}</p>
      <LinkedPoints points={job.points} chunks={job.chunks} active={active} />
    </>
  )
}

// Progress through the pinned Work section (0..1). `show` is when each job is on screen,
// `dwell` is when the career line has arrived and its bullets light up one by one.
// Keep in step with headU() in IndexScene.jsx.
const CAREER_STAGES = [
  { show: [0, 0.35], dwell: [0.04, 0.3], anchor: 0.0 },
  { show: [0.35, 0.68], dwell: [0.4, 0.63], anchor: 0.42 },
  { show: [0.68, 1.01], dwell: [0.73, 0.92], anchor: 0.76 },
]

function useMedia(query) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = (e) => setMatch(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [query])
  return match
}

function CareerPinned() {
  const ref = useRef(null)
  const [stage, setStage] = useState({ idx: 0, sub: -1 })

  useEffect(() => {
    const el = ref.current
    let raf = 0
    let last = ''
    // a rAF loop that only runs while the section is on screen; no scroll listeners
    const tick = () => {
      const r = el.getBoundingClientRect()
      const p = Math.min(Math.max(-r.top / Math.max(r.height - innerHeight, 1), 0), 1)
      scene.career = p
      let idx = CAREER_STAGES.findIndex((st) => p >= st.show[0] && p < st.show[1])
      if (idx < 0) idx = CAREER_STAGES.length - 1
      const [a, b] = CAREER_STAGES[idx].dwell
      const n = EXPERIENCE[idx].points.length
      const local = (p - a) / (b - a)
      const sub = local < 0 ? -1 : Math.min(n - 1, Math.floor(local * n))
      const k = `${idx}:${sub}`
      if (k !== last) {
        last = k
        setStage({ idx, sub })
        const li = el.querySelector(`[data-step="${idx}"] .points li:nth-child(${sub + 1})`)
        setScene({ autoLink: sub >= 0 && li ? { chunk: chunkId(EXPERIENCE[idx].chunks[sub]), el: li } : null })
      }
      raf = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      if (e.isIntersecting) raf = requestAnimationFrame(tick)
      else {
        last = ''
        setScene({ autoLink: null })
      }
    })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
      setScene({ autoLink: null })
    }
  }, [])

  const goTo = (i) =>
    document.getElementById(`work-${EXPERIENCE[i].key}`)?.scrollIntoView({ behavior: prefersReduced() ? 'auto' : 'smooth' })

  return (
    <section id="work" ref={ref} className="career" data-focus="career" aria-labelledby="work-h">
      {CAREER_STAGES.map((st, i) => (
        <div
          key={EXPERIENCE[i].key}
          id={`work-${EXPERIENCE[i].key}`}
          className="career__anchor"
          style={{ top: `calc((100% - 100dvh) * ${st.anchor})` }}
        />
      ))}
      <div className="career__sticky">
        <div className="career__panel panel" data-solid>
          <div className="career__head">
            <h2 id="work-h" className="career__title">
              Work
            </h2>
            <ol className="career__steps" aria-label="Roles in order">
              {EXPERIENCE.map((job, i) => (
                <li key={job.key}>
                  <button type="button" aria-current={stage.idx === i ? 'step' : undefined} onClick={() => goTo(i)}>
                    {job.short}
                    <span>{job.period.split(' - ')[0]}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div className="career__stage">
            {EXPERIENCE.map((job, i) => (
              <article
                key={job.key}
                className="career__job"
                data-step={i}
                data-active={stage.idx === i}
                aria-hidden={stage.idx !== i}
              >
                <JobBody job={job} active={stage.idx === i ? stage.sub : -1} />
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

// Phones and short screens: plain stacked roles, the camera visits each cluster.
function CareerStacked() {
  return (
    <section id="work" className="work" aria-labelledby="work-h">
      <h2 id="work-h" className="h2 work__title" data-focus={EXPERIENCE[0].key}>
        Work
      </h2>
      {EXPERIENCE.map((job) => (
        <article key={job.key} id={`work-${job.key}`} className="step" data-focus={job.key}>
          <div className="panel" data-solid>
            <JobBody job={job} />
          </div>
        </article>
      ))}
    </section>
  )
}

function Work() {
  const pinned = useMedia('(min-width: 901px) and (min-height: 760px)')
  return pinned ? <CareerPinned /> : <CareerStacked />
}

// Results told as one paragraph. Numbers use the wide, heavy cut of the same face.
function Ledger() {
  const N = ({ children }) => <b className="ledger__n">{children}</b>
  return (
    <section className="ledger" data-focus="wide" aria-label="Results">
      <p className="ledger__text" data-solid>
        At SAP, an accruals agent went from <N>8 minutes</N> to <N>1.5</N>, and a cash collections agent resolved{' '}
        <N>92%</N> of cases on first contact. At Cloudflare, sales decks went from weeks to minutes, saving{' '}
        <N>$10K+</N> each. A multiplayer game I presented at a developer conference held <N>150-200</N> players in sync, and my hackathon team
        placed <N>1st of 80</N> worldwide.
      </p>
    </section>
  )
}

function Projects() {
  const [open, setOpen] = useState('classpartner')
  return (
    <section id="projects" className="projects" data-focus={open || 'classpartner'} aria-labelledby="projects-h">
      <h2 id="projects-h" className="h2">
        Projects
      </h2>
      <ul className="proj-list" data-solid onMouseLeave={() => setScene({ hoverProject: null })}>
        {PROJECTS.map((p) => {
          const isOpen = open === p.key
          return (
            <li key={p.key} id={`project-${p.key}`} className="proj" data-open={isOpen}>
              <button
                type="button"
                className="proj__head"
                aria-expanded={isOpen}
                aria-controls={`proj-${p.key}`}
                onClick={() => setOpen(isOpen ? null : p.key)}
                onMouseEnter={() => setScene({ hoverProject: p.key })}
                onFocus={() => setScene({ hoverProject: p.key })}
                onBlur={() => setScene({ hoverProject: null })}
              >
                <span className="proj__name">{p.name}</span>
                <span className="proj__meta">
                  <span>{p.role}</span>
                  <span className="proj__period">{p.period}</span>
                </span>
                <Plus size={22} weight="bold" className="proj__icon" aria-hidden="true" />
              </button>
              <div id={`proj-${p.key}`} className="proj__body" role="region" aria-label={`${p.name} details`}>
                <div className="proj__inner">
                  <p className="proj__kind">{p.kind}</p>
                  <LinkedPoints points={p.points} chunks={p.chunks} />
                  <p className="proj__stack">{p.stack.join(', ')}</p>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function SkillGroup({ group, items }) {
  const [sel, setSel] = useState(null)
  const hits = useMemo(() => (sel ? search(sel, 4).filter((h) => h.chunk.cluster !== 'stack') : []), [sel])
  const toggle = (item) => {
    const next = sel === item ? null : item
    setSel(next)
    setScene({ results: next ? search(next, 4) : [], queryAt: performance.now() })
  }
  return (
    <div className="skills__group">
      <h4>{group}</h4>
      <div className="skills__items">
        {items.map((it) => (
          <button key={it} type="button" className="chip" aria-pressed={sel === it} onClick={() => toggle(it)}>
            {it}
          </button>
        ))}
      </div>
      {sel && (
        <p className="skills__where" aria-live="polite">
          {hits.length
            ? `${sel} shows up in: ${[...new Set(hits.map((h) => h.chunk.title))].join(', ')}.`
            : `${sel} is in my toolkit; no single project on this page leads with it.`}
        </p>
      )}
    </div>
  )
}

function About() {
  const [webgl] = useState(hasWebGL)
  const [ready, setReady] = useState(false)
  const [showPhoto, setShowPhoto] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  const toggle = useCallback(() => setShowPhoto((v) => !v), [])
  return (
    <section id="about" className="about" data-focus="nus" aria-labelledby="about-h">
      {/* the plain image stays underneath as the fallback and fades out once WebGL is ready */}
      <figure className="about__photo" data-ready={ready} data-solid>
        <img
          src={showPhoto ? '/me-photo.webp' : '/me-illustration.jpg'}
          width="600"
          height="800"
          alt={
            showPhoto
              ? 'Photo of Mohammed Hamdhan in a black shirt, smiling'
              : 'Painted illustration of Mohammed Hamdhan smiling, with glowing lanterns and a twilight sky behind him'
          }
          loading="lazy"
        />
        {webgl && (
          <SceneBoundary>
            <Suspense fallback={null}>
              <Portrait showPhoto={showPhoto} onToggle={toggle} onReady={onReady} />
            </Suspense>
          </SceneBoundary>
        )}
        <button type="button" className="portrait-toggle" aria-pressed={showPhoto} onClick={toggle}>
          {showPhoto ? 'Show illustration' : 'Show photo'}
        </button>
      </figure>
      <div className="about__text panel" data-solid>
        <h2 id="about-h" className="h2">
          About
        </h2>
        <p className="about__lead">
          {EDUCATION.degree} at the {EDUCATION.school}, {EDUCATION.period}. {EDUCATION.standing}.
        </p>
        <dl className="about__facts">
          <div>
            <dt>Final year project</dt>
            <dd>{EDUCATION.fyp}</dd>
          </div>
          <div>
            <dt>Coursework</dt>
            <dd>{EDUCATION.coursework.join(', ')}</dd>
          </div>
          <div>
            <dt>Certification</dt>
            <dd>{CERT}</dd>
          </div>
        </dl>
        <h3 className="h3">Stack</h3>
        <p className="skills__hint">Pick a skill to see where I used it.</p>
        <div className="skills">
          {SKILLS.map((s) => (
            <SkillGroup key={s.group} {...s} />
          ))}
        </div>
      </div>
    </section>
  )
}

function Recognition() {
  const [lead, ...rest] = RECOGNITION
  return (
    <section id="recognition" className="recog" data-focus="awards" aria-labelledby="recog-h">
      <h2 id="recog-h" className="h2">
        Recognition
      </h2>
      <div className="recog__grid" data-solid>
        <div className="recog__lead">
          <p className="recog__big">1st of 80</p>
          <h3>{lead.title}</h3>
          <p>{lead.year}. Out of 80 teams worldwide.</p>
        </div>
        {rest.map((r) => (
          <div key={r.key} className="recog__item">
            <h3>{r.title}</h3>
            <p>
              {r.year && <>{r.year}. </>}
              {r.detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  )
}

function Contact() {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(PROFILE.email)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* clipboard blocked; the address stays visible */
    }
  }
  return (
    <section id="contact" className="contact" data-focus="wide" aria-labelledby="contact-h">
      <div data-solid className="contact__inner">
        <h2 id="contact-h" className="h2">
          Contact
        </h2>
        <p className="contact__lead">Email is the fastest way to reach me.</p>
        <a className="contact__email" href={`mailto:${PROFILE.email}`}>
          {PROFILE.email}
        </a>
        <div className="contact__actions">
          <button type="button" className="btn" onClick={copy}>
            {copied ? <Check size={18} weight="bold" /> : <Copy size={18} weight="bold" />}
            {copied ? 'Copied' : 'Copy email'}
          </button>
          <a className="btn btn--ghost" href={PROFILE.linkedin} target="_blank" rel="noreferrer">
            <LinkedinLogo size={18} weight="bold" /> LinkedIn
          </a>
          <a className="btn btn--ghost" href={PROFILE.github} target="_blank" rel="noreferrer">
            <GithubLogo size={18} weight="bold" /> GitHub
          </a>
        </div>
      </div>
      <footer className="footer">
        <span>© 2026 {PROFILE.fullName}</span>
        <a href="#top">Back to top</a>
      </footer>
    </section>
  )
}

export default function App() {
  const theme = useTheme()
  const [webgl] = useState(hasWebGL)
  useFocusTracking()

  return (
    <>
      {webgl && (
        <SceneBoundary>
          <Suspense fallback={null}>
            <IndexScene />
          </Suspense>
        </SceneBoundary>
      )}
      <a href="#work" className="skip">
        Skip to work
      </a>
      <Nav theme={theme} />
      <main>
        <Hero />
        <Work />
        <Ledger />
        <Projects />
        <About />
        <Recognition />
        <Contact />
      </main>
    </>
  )
}
