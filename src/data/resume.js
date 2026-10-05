// Every fact on this page comes from MohammedHamdhanJSResume.pdf.
// Each "chunk" is one retrievable fact; it becomes a point in the 3D index.

export const PROFILE = {
  name: 'Mohammed Hamdhan',
  fullName: 'Mohammed Hamdhan Jahabar Sathick',
  intro:
    'Final-year Computer Engineering at NUS. I build AI agents and retrieval systems, most recently at Cloudflare and SAP.',
  email: 'mohammedhamdhan@u.nus.edu',
  linkedin: 'https://linkedin.com/in/mohammed-hamdhan-js',
  github: 'https://github.com/mohammedhamdhan',
}

// Cluster centres in index space. Kept loose so the camera can fly between them.
export const CLUSTERS = {
  cloudflare: { label: 'Cloudflare', pos: [-7.5, 2.6, -1.5] },
  'sap-genai': { label: 'SAP GenAI CoE', pos: [-1.2, 4.6, -5.5] },
  'sap-joule': { label: 'SAP Joule', pos: [5.2, 3.2, -3.2] },
  classpartner: { label: 'ClassPartner', pos: [7.6, -1.8, 1.8] },
  aml: { label: 'AML platform', pos: [2.4, -4.6, 4.4] },
  kampung: { label: 'Kampung Quest', pos: [-3.8, -4.2, 3.6] },
  nus: { label: 'NUS', pos: [-8.2, -2.4, 4.8] },
  stack: { label: 'Stack', pos: [0.6, 0.2, 0.4] },
  awards: { label: 'Recognition', pos: [-2.6, 1.2, 7.6] },
}

// Newest first. `chunks` names the retrieval chunk behind each bullet (same order as `points`).
export const EXPERIENCE = [
  {
    key: 'cloudflare',
    short: 'Cloudflare',
    company: 'Cloudflare',
    role: 'Solutions Engineer Intern',
    period: 'May 2026 - Aug 2026',
    lead: 'Built AI tools and live demos on Cloudflare’s developer platform.',
    points: [
      'Architected Cryptarch, an AI-driven Workers platform that automates customer research and Point-of-View deck generation. Production went from weeks to minutes, saving $10K+ per deck, and APAC SE teams adopted it.',
      'Presented a real-time multiplayer game at an international developer conference, built on Cloudflare’s developer platform with live state sync for 150-200 concurrent players.',
      'Built a TypeScript CLI plugin for the OpenCode AI coding agent: setup diagnostics, 5-source skill discovery and dry-run install planning. Debuted at a regional SE conference and adopted region-wide.',
    ],
    chunks: ['Cryptarch', 'Multiplayer game talk', 'OpenCode CLI plugin'],
  },
  {
    key: 'sap-genai',
    short: 'SAP GenAI',
    company: 'SAP Asia',
    team: 'GenAI Centre of Excellence',
    role: 'Generative AI Engineer Intern',
    period: 'May 2025 - May 2026',
    lead: 'Built AI agents and workflows for SAP business processes.',
    points: [
      'Built a Cash Collections Agent proof of concept (FastAPI, Vue.js, LangChain) with 92% first-contact resolution and 35% less manual intervention. Presented to SAP’s CTO and validated for enterprise rollout.',
      'Automated core steps of a key SAP business process with an AI workflow on SAP AI services and open-source models, cutting cycle time by 30% at 90%+ output accuracy.',
      'Delivered full-stack tickets through the SDLC, pairing on code reviews with senior engineers and holding automated test coverage above 95%.',
    ],
    chunks: ['Cash Collections Agent', 'Process automation', 'Full-stack delivery'],
  },
  {
    key: 'sap-joule',
    short: 'SAP Joule',
    company: 'SAP Asia',
    team: 'Joule AI Agents',
    role: 'AI Developer Intern',
    period: 'Dec 2024 - May 2025',
    lead: 'Rebuilt an accruals agent as a chain of smaller agents.',
    points: [
      'Redesigned the SAP Accruals Agent as a chained multi-agent sequence with iterative prompt optimisation, cutting processing time by 81% and raising response consistency to 90%.',
      'Designed a schema framework that exposes intermediate data at every pipeline stage, so agent logic and calculations can be validated in real time.',
      'Benchmarked Mistral against OpenAI models to pick the production model, co-developed the SAP Fieldglass integration and ran hands-on workshop segments.',
    ],
    chunks: ['Accruals Agent, 81% faster', 'Pipeline schema framework', 'Mistral vs OpenAI benchmark'],
  },
]

export const PROJECTS = [
  {
    key: 'classpartner',
    name: 'ClassPartner',
    role: 'Co-founder',
    kind: 'AI real-time lecture assistant',
    period: 'Nov 2025 - present',
    stack: ['Electron', 'Next.js', 'TypeScript', 'SQLite', 'Deepgram'],
    points: [
      'Cross-platform desktop app that transcribes lectures live via Deepgram and answers student questions with RAG over the transcript and course PDFs.',
      'Background retrieval pipeline on Node.js worker threads with local embeddings and hybrid semantic + BM25 search, scaling to 6+ hour lectures (about 50k transcript segments).',
      'Fault-tolerant LLM routing that fails over from OpenAI to OpenRouter on rate limits or server errors, with a cooldown before retrying, so Q&A stays up during outages.',
    ],
    chunks: ['ClassPartner', 'Hybrid retrieval pipeline', 'LLM failover routing'],
  },
  {
    key: 'aml',
    name: 'AML Compliance Platform',
    role: 'SingHacks 2025, 1st runner-up',
    kind: 'Singapore FinTech Festival',
    period: 'Nov 2025',
    stack: ['LangGraph', 'Next.js', 'FastAPI', 'PostgreSQL'],
    points: [
      'Real-time anti-money-laundering system that monitors 100+ MAS and HKMA regulations and triages transactions against rules and past activity.',
      '95%+ accuracy in risk analysis and document validation.',
    ],
    chunks: ['AML Compliance Platform', 'AML Compliance Platform'],
  },
  {
    key: 'kampung',
    name: 'Kampung Quest',
    role: 'Salesforce Design Challenge 2025, finalist',
    kind: 'Intergenerational learning platform',
    period: 'Oct 2025',
    stack: ['Vue.js', 'Node.js', 'Supabase'],
    points: [
      'AI-powered platform that automates speech transcription and knowledge capture so older and younger generations can learn from each other.',
      'Recognised by Salesforce for human-centred, scalable design.',
    ],
    chunks: ['Kampung Quest', 'Kampung Quest'],
  },
]

export const EDUCATION = {
  school: 'National University of Singapore',
  degree: 'Bachelor of Engineering in Computer Engineering',
  standing: 'Final-year student, Honours (Distinction) standing',
  period: 'Aug 2023 - May 2027',
  fyp: 'Retrieval-Augmented Generation across structured and unstructured data sources',
  coursework: ['Cloud Computing', 'Big Data Systems', 'Database Systems', 'Computer Networks', 'Operating Systems'],
}

export const SKILLS = [
  { group: 'Languages', items: ['Python', 'TypeScript', 'JavaScript', 'SQL', 'Java', 'C', 'C++'] },
  {
    group: 'Frameworks and AI',
    items: ['FastAPI', 'Node.js', 'React', 'Next.js', 'Vue.js', 'Electron', 'Flask', 'LangGraph', 'LangChain'],
  },
  {
    group: 'Cloud, data and tools',
    items: ['AWS', 'Cloudflare Workers', 'PostgreSQL', 'SQLite', 'Supabase', 'Firebase', 'Git', 'Agile/Scrum'],
  },
]

export const CERT = 'AWS Certified Solutions Architect, Associate (SAA-C03). In progress, expected Nov 2026.'

export const RECOGNITION = [
  {
    key: 'hackathon',
    title: 'Winner, Cloudflare Global Internal Hackathon',
    year: '2026',
    detail: 'Placed 1st out of 80 teams worldwide.',
    lead: true,
  },
  { key: 'singhacks', title: '1st runner-up, SingHacks', year: '2025', detail: 'AML Compliance Platform, Singapore FinTech Festival.' },
  { key: 'salesforce', title: 'Finalist, Salesforce Design Challenge', year: '2025', detail: 'Kampung Quest.' },
  {
    key: 'star',
    title: 'SAP STAR Learning & Development Lead',
    detail: 'Organised a 5-day programme for 40+ participants. Received SAP “Praise” and “Celebrate” awards.',
  },
  { key: 'tcambodia', title: 'Volunteer mentor, tCambodia', detail: 'Taught English to Cambodian children with local schools.' },
]

// ---- Retrieval corpus -------------------------------------------------------
// section = the DOM id to scroll to when a result is opened.
export const CHUNKS = [
  // Cloudflare
  { cluster: 'cloudflare', section: 'work-cloudflare', title: 'Cryptarch', text: 'Architected Cryptarch, an AI-driven Cloudflare Workers platform automating customer research and sales Point-of-View deck generation. Weeks to minutes, $10K+ saved per deck, adopted across APAC SE teams.' },
  { cluster: 'cloudflare', section: 'work-cloudflare', title: 'Multiplayer game talk', text: 'Presented a real-time multiplayer game at an international developer conference. Built on Cloudflare developer platform with live state sync for 150-200 concurrent players.' },
  { cluster: 'cloudflare', section: 'work-cloudflare', title: 'OpenCode CLI plugin', text: 'TypeScript CLI plugin for the OpenCode AI coding agent with automated setup diagnostics, 5-source AI skill discovery and dry-run install planning. Adopted region-wide.' },
  { cluster: 'cloudflare', section: 'work-cloudflare', title: 'Solutions Engineer Intern', text: 'Solutions Engineer Intern at Cloudflare, May 2026 to Aug 2026. Cloudflare Workers, developer platform, sales engineering, APAC.' },
  // SAP GenAI CoE
  { cluster: 'sap-genai', section: 'work-sap-genai', title: 'Cash Collections Agent', text: 'Cash Collections Agent proof of concept with FastAPI, Vue.js and LangChain. 92% first-contact resolution, 35% less manual intervention. Presented to SAP CTO, validated for enterprise rollout.' },
  { cluster: 'sap-genai', section: 'work-sap-genai', title: 'Process automation', text: 'Automated core steps of a key SAP business process with an AI workflow on SAP AI services and open-source models. Cycle time down 30% at 90%+ output accuracy.' },
  { cluster: 'sap-genai', section: 'work-sap-genai', title: 'Full-stack delivery', text: 'Delivered full-stack tickets through the SDLC, code reviews with senior engineers, automated test coverage above 95% on production-ready builds.' },
  { cluster: 'sap-genai', section: 'work-sap-genai', title: 'Generative AI Engineer Intern', text: 'Generative AI Engineer Intern, SAP Asia GenAI Centre of Excellence, May 2025 to May 2026.' },
  // SAP Joule
  { cluster: 'sap-joule', section: 'work-sap-joule', title: 'Accruals Agent, 81% faster', text: 'Cut SAP Accruals Agent processing time by 81%, 8 min to 1.5 min, by redesigning it as a chained multi-agent sequence with iterative prompt optimisation. Response consistency 90%.' },
  { cluster: 'sap-joule', section: 'work-sap-joule', title: 'Pipeline schema framework', text: 'Schema framework exposing intermediate data at every stage of the Accruals Agent pipeline, enabling real-time validation of agent logic and calculations.' },
  { cluster: 'sap-joule', section: 'work-sap-joule', title: 'Mistral vs OpenAI benchmark', text: 'Benchmarked Mistral vs OpenAI LLMs to select the production model for accruals. Co-developed the SAP Fieldglass integration and ran workshop segments.' },
  { cluster: 'sap-joule', section: 'work-sap-joule', title: 'AI Developer Intern', text: 'AI Developer Intern, SAP Asia Joule AI Agents, Dec 2024 to May 2025.' },
  // ClassPartner
  { cluster: 'classpartner', section: 'project-classpartner', title: 'ClassPartner', text: 'Co-founder of ClassPartner, an AI real-time lecture assistant. Electron, Next.js, TypeScript, SQLite desktop app that transcribes lectures live via Deepgram and answers questions with RAG over transcript and course PDFs.' },
  { cluster: 'classpartner', section: 'project-classpartner', title: 'Hybrid retrieval pipeline', text: 'Background retrieval on Node.js worker threads with local embeddings and hybrid semantic + BM25 search, scaling to 6+ hour lectures, about 50k transcript segments.' },
  { cluster: 'classpartner', section: 'project-classpartner', title: 'LLM failover routing', text: 'Fault-tolerant LLM routing that fails over from OpenAI to OpenRouter on rate limits or server errors with a cooldown, keeping Q&A available during outages.' },
  // AML
  { cluster: 'aml', section: 'project-aml', title: 'AML Compliance Platform', text: 'Real-time AML system with LangGraph, Next.js, FastAPI and PostgreSQL monitoring 100+ MAS and HKMA regulations, triaging transactions with 95%+ accuracy in risk analysis and document validation. SingHacks 2025 1st runner-up, fintech.' },
  // Kampung Quest
  { cluster: 'kampung', section: 'project-kampung', title: 'Kampung Quest', text: 'AI-powered intergenerational learning platform with Vue.js, Node.js and Supabase automating speech transcription and knowledge capture. Salesforce Design Challenge 2025 finalist, human-centred design.' },
  // NUS
  { cluster: 'nus', section: 'about', title: 'NUS Computer Engineering', text: 'Bachelor of Engineering in Computer Engineering, National University of Singapore, Aug 2023 to May 2027. Final-year student, Honours (Distinction) standing.' },
  { cluster: 'nus', section: 'about', title: 'Final Year Project', text: 'Final Year Project: Retrieval-Augmented Generation (RAG) across structured and unstructured data sources.' },
  { cluster: 'nus', section: 'about', title: 'Coursework', text: 'Relevant coursework: Cloud Computing, Big Data Systems, Database Systems, Computer Networks, Operating Systems.' },
  { cluster: 'nus', section: 'about', title: 'AWS certification', text: 'AWS Certified Solutions Architect Associate SAA-C03, in progress, expected Nov 2026. Cloud.' },
  // Stack
  { cluster: 'stack', section: 'about', title: 'Languages', text: 'Languages: Python, TypeScript, JavaScript, SQL, Java, C, C++.' },
  { cluster: 'stack', section: 'about', title: 'Frameworks and AI', text: 'Frameworks and AI: FastAPI, Node.js, React, Next.js, Vue.js, Electron, Flask, LangGraph, LangChain.' },
  { cluster: 'stack', section: 'about', title: 'Cloud, data and tools', text: 'Cloud, data and tools: AWS, Cloudflare Workers, PostgreSQL, SQLite, Supabase, Firebase, Git, Agile Scrum.' },
  // Awards
  { cluster: 'awards', section: 'recognition', title: 'Cloudflare hackathon winner', text: 'Winner, Cloudflare Global Internal Hackathon 2026. Placed 1st out of 80 teams worldwide.' },
  { cluster: 'awards', section: 'recognition', title: 'SAP STAR lead', text: 'SAP STAR Learning & Development Lead. Organised a 5-day programme for 40+ participants, received SAP Praise and Celebrate awards for leadership.' },
  { cluster: 'awards', section: 'recognition', title: 'tCambodia mentor', text: 'Volunteer mentor with tCambodia, taught English to Cambodian children in partnership with local schools.' },
].map((c, i) => ({ ...c, id: i }))

export const chunkId = (title) => CHUNKS.find((c) => c.title === title)?.id ?? -1

// The career path drawn through the index: newest role first, back in time to where it started.
export const CAREER_PATH = ['cloudflare', 'sap-genai', 'sap-joule', 'nus']

export const SUGGESTIONS = ['multi-agent', 'RAG', 'Cloudflare Workers', 'hackathon', 'FastAPI']
