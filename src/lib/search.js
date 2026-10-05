// Tiny BM25 index over the resume chunks. Runs entirely in the browser.
import { CHUNKS } from '../data/resume'

const STOP = new Set(
  'a an and are as at be by for from has have i in is it its me my of on or that the to was were what with you your did do does how about'.split(' '),
)

// A few hand-written expansions so natural questions still land.
const SYNONYMS = {
  ai: ['agent', 'llm', 'genai'],
  agent: ['multiagent'],
  agents: ['agent', 'multiagent'],
  agentic: ['agent', 'multiagent'],
  llm: ['llm', 'openai', 'mistral'],
  llms: ['llm', 'openai', 'mistral'],
  rag: ['retrieval', 'rag', 'embedding'],
  retrieval: ['rag', 'bm25', 'embedding'],
  search: ['bm25', 'retrieval'],
  cloud: ['aws', 'cloudflare', 'workers'],
  award: ['winner', 'runner', 'finalist', 'praise'],
  awards: ['winner', 'runner', 'finalist', 'praise'],
  win: ['winner', 'hackathon'],
  won: ['winner', 'hackathon'],
  hackathons: ['hackathon', 'singhacks'],
  school: ['nus', 'university'],
  university: ['nus'],
  education: ['nus', 'coursework'],
  frontend: ['react', 'vue', 'next'],
  backend: ['fastapi', 'node', 'flask', 'postgresql'],
  python: ['python', 'fastapi', 'flask'],
  leadership: ['lead', 'mentor', 'praise'],
  fast: ['faster', 'minutes'],
  speed: ['faster', 'minutes'],
  sap: ['sap', 'joule'],
}

export function tokenize(s) {
  const out = []
  // hyphenated words count as one token and as their parts: multi-agent -> multiagent, multi, agent
  for (const word of s.toLowerCase().replace(/[^a-z0-9+%$\- ]+/g, ' ').split(/\s+/)) {
    const parts = word.split('-').filter(Boolean)
    if (parts.length > 1) out.push(parts.join(''))
    out.push(...parts)
  }
  return out.filter((t) => t && !STOP.has(t)).map(stem)
}

function stem(t) {
  if (t.length > 4 && t.endsWith('ies')) return t.slice(0, -3) + 'y'
  if (t.length > 4 && t.endsWith('ing')) return t.slice(0, -3)
  if (t.length > 3 && t.endsWith('es') && !t.endsWith('ses')) return t.slice(0, -2)
  if (t.length > 3 && t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1)
  return t
}

const docs = CHUNKS.map((c) => tokenize(`${c.title} ${c.title} ${c.text}`))
const avgdl = docs.reduce((n, d) => n + d.length, 0) / docs.length
const df = new Map()
docs.forEach((d) => new Set(d).forEach((t) => df.set(t, (df.get(t) || 0) + 1)))
const N = docs.length

function idf(t) {
  const n = df.get(t) || 0
  return Math.log(1 + (N - n + 0.5) / (n + 0.5))
}

/** Returns the top-k chunks with a 0..1 normalised score. */
export function search(query, k = 5) {
  const raw = tokenize(query)
  if (!raw.length) return []
  const terms = new Map()
  for (const t of raw) {
    terms.set(t, 1)
    for (const s of SYNONYMS[t] || []) if (!terms.has(stem(s))) terms.set(stem(s), 0.45)
  }
  const k1 = 1.4
  const b = 0.72
  const scored = docs.map((d, i) => {
    let score = 0
    for (const [t, w] of terms) {
      let tf = 0
      for (const x of d) if (x === t || (t.length > 5 && x.startsWith(t))) tf++
      if (!tf) continue
      score += w * idf(t) * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * d.length) / avgdl)))
    }
    return { chunk: CHUNKS[i], score }
  })
  const hits = scored.filter((r) => r.score > 0).sort((a, b) => b.score - a.score).slice(0, k)
  const top = hits[0]?.score || 1
  return hits.map((h) => ({ ...h, norm: h.score / top }))
}
