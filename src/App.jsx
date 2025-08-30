import React, { useState, useEffect, useMemo } from 'react'
import { Star } from "lucide-react";


// --- Personalized data (facts pulled from your resume) ---
const DATA = {
  name: "Mohammed Hamdhan Jahabar Sathick",
  tagline: "Full-stack & Agentic-AI engineer-in-training — building practical systems that plan, act, and adapt",
  location: "Singapore",
  links: [
    { label: "Email", href: "mailto:mohammedhamdhan09@gmail.com", icon: "✉️" },
    { label: "LinkedIn", href: "https://linkedin.com/in/mohammed-hamdhan-js/", icon: "💼" },
    { label: "GitHub", href: "https://github.com/mohammedhamdhan", icon: "👨‍💻" },
  ],
  education: {
    school: "National University of Singapore (NUS)",
    program: "B.Eng. Computer Engineering with second major in iDP (Honours – Distinction)",
    period: "Aug 2023 – Apr 2027",
    highlights: ["Incoming Year 3"],
  },
  experience: [
    {
      company: "SAP Asia",
      role: "Generative AI Applications Engineer Intern",
      period: "May 2025 – Dec 2025",
      bullets: [
        "Automated a core SAP business workflow using SAP AI services + open-source models → −30% cycle time, ≥90% output accuracy.",
        "Built a Cash Collections Agent (FastAPI, Vue.js, LangChain) → 92% first-contact resolution, −35% manual intervention; validated enterprise rollout.",
        "Paired code reviews, rapid prototyping, >95% automated test coverage; delivered production-ready demos reviewed by technical leads.",
      ],
      stack: ["FastAPI", "Vue", "LangChain", "Open-source LLMs"],
    },
    {
      company: "SAP Asia",
      role: "AI Developer Intern",
      period: "Dec 2024 – May 2025",
      bullets: [
        "Designed a chained multi-agent call sequence; cut average process time 8:00 → 1:30; raised response consistency to 90%.",
        "Defined a schema to expose intermediate data for an Accruals Agent, enabling real-time verification and easier handbook creation.",
        "Benchmarked Mistral vs OpenAI models; co-built Fieldglass integrations; led hands-on workshop segments for adoption.",
      ],
      stack: ["LangChain / Multi-Agent", "Mistral", "OpenAI", "SAP Fieldglass"],
    },
    {
      company: "Headstarter AI",
      role: "Fellow",
      period: "Jul 2024 – Oct 2024",
      bullets: [
        "Built full-stack apps (React, Node.js, TypeScript, Firebase) with end-to-end frontend↔backend integration.",
        "Projects included an AI website chatbot, AI pantry tracker, and a flashcard generator with personalized recommendations (Llama 3, OpenAI).",
      ],
      stack: ["React", "Node", "TypeScript", "Firebase", "Llama 3", "OpenAI"],
    },
  ],
  projects: [
    {
      name: "NUS SoC Wayfinding (Orbital Advanced)",
      summary: "Wayfinding web app for NUS SoC rooms & amenities. Dijkstra-based routing; integrates NUSMods to chain class-to-class routes; caches frequent paths.",
      tech: ["Flask", "Python", "PostgreSQL", "HTML/CSS", "Dijkstra", "NUSMods API"],
      status: "Live",
    },
    {
      name: "Personal Portfolio (v1)",
      summary: "React-based portfolio with custom iconography; showcases frontend craft and project storytelling.",
      tech: ["React", "CSS"],
      status: "Completed",
    },
    {
      name: "RAG Webpage Chatbot",
      summary: "RAG agent that ingests any webpage URL and answers contextually about it.",
      tech: ["Node.js", "Llama 3", "HTML/CSS"],
      status: "Demo",
    },
  ],
  skills: {
    languages: ["C", "C++", "Python", "JavaScript", "HTML"],
    frameworks: ["React", "Vue", "Node.js", "Flask", "FastAPI", "LangChain", "Git", "CSS", "Material UI", "AWS", "Scrum", "Agile"],
    databases: ["PostgreSQL", "Firebase", "Supabase"],
  },
  leadership: [
    "SAP STAR Learning & Development Lead — organized 5-day event for 40+ participants (personal dev, communication, interpersonal skills).",
    "Received SAP 'Praise' and 'Celebrate' awards (leadership, effective event management).",
    "tCambodia — volunteer mentor (English).",
    "tTamils — leadership committee (promoting Tamil culture and diversity).",
  ],
  contact: {
    phone: "+65 8780 4512",
    email: "e1123012@u.nus.edu",
  },
};

// --- Utilities ---
const cx = (...classes) => classes.filter(Boolean).join(" ");

// --- Theme hook ---
function useTheme() {
  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add("dark");
    else root.classList.remove("dark");
  }, [isDark]);
  return { isDark, toggleTheme: () => setIsDark(prev => !prev) };
}

// --- Components ---
const GradientText = ({ children, className = "" }) => (
  <span className={cx("bg-gradient-to-r from-blue-600 via-purple-600 to-blue-800 bg-clip-text text-transparent", className)}>
    {children}
  </span>
);

const Card = ({ children, className = "", hover = false }) => (
  <div
    className={cx(
      "bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm rounded-2xl border border-gray-200/50 dark:border-gray-700/50 shadow-lg",
      hover && "hover:shadow-xl hover:-translate-y-1 transition-all duration-300",
      className
    )}
  >
    {children}
  </div>
);

const Badge = ({ children, variant = "default" }) => {
  const variants = {
    default: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
    primary: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    success: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  };
  return (
    <span className={cx("inline-flex items-center px-3 py-1 rounded-full text-xs font-medium", variants[variant])}>
      {children}
    </span>
  );
};

const Section = ({ id, title, subtitle, children, className = "" }) => (
  <section id={id} className={cx("py-20 scroll-mt-24", className)}>
    <div className="max-w-7xl w-full mx-auto px-6">
      <header className="text-center mb-16 space-y-4">
        <h2 className="text-4xl md:text-5xl font-bold text-gray-900 dark:text-white">{title}</h2>
        {subtitle && (
          <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto">{subtitle}</p>
        )}
      </header>
      <div className="w-full">{children}</div>
    </div>
  </section>
);

// --- Background Elements ---
const FloatingOrbs = () => (
  <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
    <div className="absolute -top-40 -left-40 w-80 h-80 bg-purple-400 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob"></div>
    <div className="absolute -top-40 -right-40 w-80 h-80 bg-yellow-400 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-2000"></div>
    <div className="absolute -bottom-40 left-20 w-80 h-80 bg-pink-400 rounded-full mix-blend-multiply filter blur-xl opacity-20 animate-blob animation-delay-4000"></div>
  </div>
);

// --- Navigation ---
const Navigation = ({ isDark, toggleTheme }) => {
  const [isScrolled, setIsScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 50);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const navItems = [
    { label: "About", href: "#about" },
    { label: "Experience", href: "#experience" },
    { label: "Projects", href: "#projects" },
    { label: "Skills", href: "#skills" },
    { label: "Leadership", href: "#leadership" },
    { label: "Contact", href: "#contact" },
  ];
  return (
    <nav
      className={cx(
        "fixed top-0 left-0 right-0 z-50 transition-all duration-300",
        isScrolled ? "bg-white/80 dark:bg-gray-900/80 backdrop-blur-md shadow-lg" : "bg-transparent"
      )}
    >
      <div className="max-w-7xl mx-auto px-6 w-full">
        <div className="flex items-center justify-between h-16 w-full">
          <div className="text-xl font-bold text-gray-900 dark:text-white">MH</div>
          <div className="hidden md:flex items-center gap-8">
            {navItems.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className="text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              >
                {item.label}
              </a>
            ))}
            <button
              onClick={toggleTheme}
              className="p-2 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white transition-colors"
              aria-label="Toggle theme"
            >
              {isDark ? "☀️" : "🌙"}
            </button>
          </div>
        </div>
      </div>
    </nav>
  );
};

// --- Main App ---
export default function Portfolio() {
  const { isDark, toggleTheme } = useTheme();

  const allSkills = useMemo(() => [
    ...DATA.skills.languages.map(skill => ({ category: "Languages", name: skill })),
    ...DATA.skills.frameworks.map(skill => ({ category: "Frameworks & Tools", name: skill })),
    ...DATA.skills.databases.map(skill => ({ category: "Databases", name: skill })),
  ], []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-blue-50 dark:from-gray-900 dark:via-gray-900 dark:to-blue-900 transition-colors duration-300">
      <FloatingOrbs />
      <Navigation isDark={isDark} toggleTheme={toggleTheme} />

      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center pt-16 w-full">
        <div className="max-w-7xl w-full mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="text-center lg:text-left">
              <div className="animate-fadeInUp space-y-8">
                <h1 className="text-5xl md:text-7xl font-bold text-gray-900 dark:text-white">
                  <GradientText>Mohammed Hamdhan</GradientText>
                  <br />
                  <span className="text-4xl md:text-6xl">Jahabar Sathick</span>
                </h1>
                <p className="text-xl md:text-2xl text-gray-600 dark:text-gray-300 max-w-4xl mx-auto lg:mx-0">
                  {DATA.tagline}
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4">
                  <div className="flex items-center text-gray-600 dark:text-gray-300">
                    <span className="mr-2">📍</span>
                    {DATA.location}
                  </div>
                  <div className="hidden sm:block text-gray-400">•</div>
                  <div className="flex items-center text-gray-600 dark:text-gray-300">
                    <span className="mr-2">🎓</span>
                    {DATA.education.highlights[0]}
                  </div>
                </div>
                <div className="flex flex-wrap justify-center lg:justify-start gap-4">
                  {DATA.links.map((link) => (
                    <a
                      key={link.label}
                      href={link.href}
                      className="inline-flex items-center px-6 py-3 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-xl border border-gray-200/50 dark:border-gray-700/50 hover:shadow-lg transition-all duration-300 text-gray-700 dark:text-gray-300"
                    >
                      <span className="mr-2">{link.icon}</span>
                      {link.label}
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative">
              <Card className="p-8" hover>
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Current Focus</h3>
                      <p className="text-gray-600 dark:text-gray-300">Building the future with AI</p>
                    </div>
                   <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
                      <svg xmlns="http://www.w3.org/2000/svg" 
                        fill="none" 
                        viewBox="0 0 24 24" 
                        strokeWidth={2} 
                        stroke="white" 
                        className="w-6 h-6">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                  </div>

                  <div className="space-y-3 text-sm text-gray-600 dark:text-gray-300">
                    <div className="flex items-center">
                      <span className="text-blue-500 mr-3">▶</span>
                      Multi-agent workflows for enterprise automation
                    </div>
                    <div className="flex items-center">
                      <span className="text-purple-500 mr-3">▶</span>
                      Full-stack AI applications with measurable impact
                    </div>
                    <div className="flex items-center">
                      <span className="text-green-500 mr-3">▶</span>
                      Rapid prototyping with automated testing
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <Section id="about" title="About Me" subtitle="Building the future with AI and full-stack development">
        <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8 items-center">
          <div>
            <Card className="p-8">
              <div className="space-y-8">
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Education</h3>
                <div className="grid md:grid-cols-2 gap-8">
                  <div className="space-y-1">
                    <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-200">{DATA.education.school}</h4>
                    <p className="text-gray-600 dark:text-gray-400">{DATA.education.program}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-500">{DATA.education.period}</p>
                  </div>
                  <div className="text-gray-600 dark:text-gray-300 leading-relaxed space-y-3">
                    <p>
                      Passionate about leveraging AI and technology to solve real-world problems.
                      Currently focused on developing innovative solutions that bridge the gap between
                      cutting-edge AI research and practical enterprise applications.
                    </p>
                  </div>
                </div>
              </div>
            </Card>
          </div>
          <div className="flex justify-center">
          <img
                  src="/me.jpg"
                  alt="Mohammed Hamdhan"
                  className="w-110 h-110 rounded-2xl object-cover shadow-xl"
                />
          </div>
        </div>
      </Section>

      {/* Experience Section */}
      <Section id="experience" title="Experience" subtitle="Building impactful AI solutions in enterprise environments" className="bg-white/30 dark:bg-gray-800/30">
        <div className="max-w-6xl w-full mx-auto space-y-8">
          {DATA.experience.map((exp) => (
            <Card key={`${exp.company}-${exp.role}-${exp.period}`} hover className="p-8">
              <div className="flex flex-col md:flex-row md:items-start justify-between mb-6 gap-4">
                <div className="space-y-1">
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white">{exp.role}</h3>
                  <h4 className="text-xl text-blue-600 dark:text-blue-400 font-semibold">{exp.company}</h4>
                </div>
                <Badge variant="primary">{exp.period}</Badge>
              </div>
              <ul className="list-disc pl-5 space-y-3 mb-6 text-gray-600 dark:text-gray-300 leading-relaxed">
                {exp.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                {exp.stack.map((tech) => (
                  <Badge key={tech}>{tech}</Badge>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </Section>

      {/* Projects Section */}
      <Section id="projects" title="Projects" subtitle="Innovative solutions spanning AI, web development, and system design">
        <div className="max-w-6xl w-full mx-auto">
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
            {DATA.projects.map((project) => (
              <Card key={`${project.name}-${project.status}`} hover className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <h3 className="text-xl font-bold text-gray-900 dark:text-white">{project.name}</h3>
                  {project.status && <Badge variant="success">{project.status}</Badge>}
                </div>
                <p className="text-gray-600 dark:text-gray-300 mb-6 leading-relaxed">
                  {project.summary}
                </p>
                <div className="flex flex-wrap gap-2">
                  {project.tech.map((tech) => (
                    <Badge key={tech}>{tech}</Badge>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      </Section>

      {/* Skills Section */}
      <Section id="skills" title="Skills" subtitle="Technologies and tools I use to build amazing products" className="bg-white/30 dark:bg-gray-800/30">
        <div className="max-w-5xl w-full mx-auto">
          <div className="grid md:grid-cols-3 gap-8">
            {Object.entries(DATA.skills).map(([category, skills]) => (
              <Card key={category} className="p-6">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-4 capitalize">
                  {category}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill) => (
                    <Badge key={skill}>{skill}</Badge>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        </div>
      </Section>

      {/* Leadership Section */}
      <Section id="leadership" title="Leadership & Impact">
        <div className="max-w-5xl w-full mx-auto">
          <div className="grid md:grid-cols-2 gap-8">
            {DATA.leadership.map((item, idx) => (
              <Card key={`lead-${idx}`} className="p-6" hover>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 shrink-0 rounded-lg bg-gradient-to-br from-green-500 to-blue-600 flex items-center justify-center">
                    <span className="text-white text-lg leading-none">★</span>
                  </div>
                  <p className="text-gray-700 dark:text-gray-300 leading-relaxed">{item}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </Section>

      {/* Contact Section */}
      <Section id="contact" title="Let's Connect" subtitle="Work together to build something amazing">
        <div className="max-w-4xl w-full mx-auto">
          <Card className="p-12 text-center">
            <div className="space-y-8">
              <div className="space-y-4">
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white">Connect with me</h3>
                <p className="text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
                  I'm exploring Product Management/AI-SWE internships where I can ship agentic workflows and full-stack features with measurable impact.
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-4">
                <a
                  href={`mailto:${DATA.contact.email}`}
                  className="inline-flex items-center px-8 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-lg hover:shadow-xl text-lg font-medium"
                >
                  <span className="mr-3">✉️</span>
                  Send Email
                </a>
                <a
                  href={`tel:${DATA.contact.phone}`}
                  className="inline-flex items-center px-8 py-4 bg-gray-800 dark:bg-gray-700 text-white rounded-xl hover:bg-gray-900 dark:hover:bg-gray-600 transition-colors shadow-lg hover:shadow-xl text-lg font-medium"
                >
                  <span className="mr-3">📞</span>
                  Call Me
                </a>
              </div>

              <div className="grid md:grid-cols-2 gap-6 mt-12">
                <div className="text-center">
                  <div className="text-2xl mb-2">📧</div>
                  <p className="text-gray-600 dark:text-gray-300">{DATA.contact.email}</p>
                </div>
                <div className="text-center">
                  <div className="text-2xl mb-2">📱</div>
                  <p className="text-gray-600 dark:text-gray-300">{DATA.contact.phone}</p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </Section>

      {/* Footer */}
      <footer className="py-12 border-t border-gray-200/50 dark:border-gray-700/50">
        <div className="max-w-7xl w-full mx-auto px-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="text-gray-600 dark:text-gray-400">
              © {new Date().getFullYear()} Mohammed Hamdhan Jahabar Sathick
            </div>
            <div className="flex space-x-6">
              {DATA.links.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
                  aria-label={link.label}
                >
                  {link.icon}
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
