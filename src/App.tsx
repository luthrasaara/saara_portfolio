import { useEffect, useRef, useState } from "react";
import {
  createBrowserRouter,
  Link,
  Outlet,
  redirect,
  RouterProvider,
  ScrollRestoration,
} from "react-router";

type NeuralNode = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
};

type Ripple = {
  x: number;
  y: number;
  radius: number;
  alpha: number;
};

const InteractiveBackground = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const colors = ["#63E6FF", "#9D7BFF", "#FF718D", "#FFD166", "#B4F36A"];
    const pointer = { x: 0, y: 0, active: false };
    let nodes: NeuralNode[] = [];
    let ripples: Ripple[] = [];
    let width = window.innerWidth;
    let height = window.innerHeight;
    let frame = 0;

    const createNodes = () => {
      const density = Math.min(76, Math.max(30, Math.floor((width * height) / 23000)));
      nodes = Array.from({ length: density }, (_, index) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.22,
        vy: (Math.random() - 0.5) * 0.22,
        radius: index % 9 === 0 ? 2.2 : Math.random() * 1.25 + 0.55,
        color: colors[index % colors.length],
      }));
    };

    const resize = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * pixelRatio;
      canvas.height = height * pixelRatio;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      createNodes();
    };

    const handlePointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (reduceMotion) return;
      ripples.push({ x: event.clientX, y: event.clientY, radius: 4, alpha: 0.8 });
      if (ripples.length > 4) ripples.shift();
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);

      const wash = context.createRadialGradient(
        pointer.active ? pointer.x : width * 0.72,
        pointer.active ? pointer.y : height * 0.25,
        0,
        pointer.active ? pointer.x : width * 0.72,
        pointer.active ? pointer.y : height * 0.25,
        280,
      );
      wash.addColorStop(0, "rgba(99, 230, 255, 0.075)");
      wash.addColorStop(0.45, "rgba(157, 123, 255, 0.035)");
      wash.addColorStop(1, "rgba(11, 13, 16, 0)");
      context.fillStyle = wash;
      context.fillRect(0, 0, width, height);

      nodes.forEach((node, index) => {
        if (!reduceMotion) {
          node.x += node.vx;
          node.y += node.vy;

          if (pointer.active) {
            const dx = pointer.x - node.x;
            const dy = pointer.y - node.y;
            const distance = Math.hypot(dx, dy);
            if (distance < 230 && distance > 1) {
              const force = (1 - distance / 230) * 0.012;
              node.vx += (dx / distance) * force;
              node.vy += (dy / distance) * force;
            }
          }

          node.vx *= 0.992;
          node.vy *= 0.992;
          node.vx = Math.max(-0.7, Math.min(0.7, node.vx));
          node.vy = Math.max(-0.7, Math.min(0.7, node.vy));

          if (node.x < -20) node.x = width + 20;
          if (node.x > width + 20) node.x = -20;
          if (node.y < -20) node.y = height + 20;
          if (node.y > height + 20) node.y = -20;
        }

        for (let next = index + 1; next < nodes.length; next += 1) {
          const other = nodes[next];
          const distance = Math.hypot(node.x - other.x, node.y - other.y);
          if (distance < 145) {
            const gradient = context.createLinearGradient(node.x, node.y, other.x, other.y);
            gradient.addColorStop(0, `${node.color}22`);
            gradient.addColorStop(1, `${other.color}22`);
            context.beginPath();
            context.moveTo(node.x, node.y);
            context.lineTo(other.x, other.y);
            context.strokeStyle = gradient;
            context.lineWidth = 0.65 * (1 - distance / 145);
            context.stroke();
          }
        }

        if (pointer.active) {
          const pointerDistance = Math.hypot(node.x - pointer.x, node.y - pointer.y);
          if (pointerDistance < 185) {
            context.beginPath();
            context.moveTo(node.x, node.y);
            context.lineTo(pointer.x, pointer.y);
            context.strokeStyle = `${node.color}${Math.floor((1 - pointerDistance / 185) * 60)
              .toString(16)
              .padStart(2, "0")}`;
            context.lineWidth = 0.8;
            context.stroke();
          }
        }

        context.beginPath();
        context.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
        context.fillStyle = node.color;
        context.shadowColor = node.color;
        context.shadowBlur = node.radius > 2 ? 12 : 5;
        context.fill();
        context.shadowBlur = 0;
      });

      ripples = ripples.filter((ripple) => ripple.alpha > 0.015);
      ripples.forEach((ripple) => {
        ripple.radius += 2.4;
        ripple.alpha *= 0.965;
        context.beginPath();
        context.arc(ripple.x, ripple.y, ripple.radius, 0, Math.PI * 2);
        context.strokeStyle = `rgba(200, 184, 255, ${ripple.alpha})`;
        context.lineWidth = 1.2;
        context.stroke();
      });

      if (!reduceMotion) frame = window.requestAnimationFrame(draw);
    };

    resize();
    draw();

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", handlePointerLeave);
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", handlePointerMove);
      document.documentElement.removeEventListener("pointerleave", handlePointerLeave);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  return <canvas ref={canvasRef} className="interactive-background" aria-hidden="true" />;
};

const ArrowUpRight = ({ size = 16 }: { size?: number }) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M7 17 17 7M7 7h10v10" />
  </svg>
);

const GithubIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 .7a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2.23c-3.22.7-3.9-1.36-3.9-1.36-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.71.08-.71 1.17.08 1.78 1.2 1.78 1.2 1.04 1.78 2.72 1.27 3.38.97.1-.75.4-1.27.74-1.56-2.57-.29-5.27-1.28-5.27-5.68 0-1.26.45-2.28 1.19-3.08-.12-.3-.52-1.47.11-3.05 0 0 .97-.31 3.16 1.18A10.96 10.96 0 0 1 12 6.14c.98 0 1.94.13 2.85.38 2.2-1.49 3.16-1.18 3.16-1.18.63 1.58.23 2.76.11 3.05.74.8 1.19 1.82 1.19 3.08 0 4.41-2.7 5.38-5.28 5.67.42.36.79 1.06.79 2.14v3.27c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .7Z" />
  </svg>
);

const LinkedinIcon = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
    <path d="M5.37 3.5a1.87 1.87 0 1 1 0 3.74 1.87 1.87 0 0 1 0-3.74ZM3.75 8.73H7v10.43H3.75V8.73Zm5.28 0h3.11v1.43h.04c.44-.82 1.5-1.68 3.08-1.68 3.29 0 3.9 2.17 3.9 4.99v5.69h-3.24v-5.05c0-1.2-.02-2.75-1.68-2.75-1.68 0-1.94 1.31-1.94 2.66v5.14H9.03V8.73Z" />
  </svg>
);

const CodeIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="m8 9-3 3 3 3m8-6 3 3-3 3m-2.5-9-3 12" />
  </svg>
);

const BrainIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4">
    <path d="M9.5 4.5A3 3 0 0 0 4.7 7a3.5 3.5 0 0 0-.2 6.3A3.5 3.5 0 0 0 9.5 18m5-13.5A3 3 0 0 1 19.3 7a3.5 3.5 0 0 1 .2 6.3 3.5 3.5 0 0 1-5 4.7M9.5 4.5v15m5-15v15M7 9.5c1.3 0 2.5.8 2.5 2.3m7.5-2.3c-1.3 0-2.5.8-2.5 2.3M7 15c.5-.7 1.3-1 2.5-1m7.5 1c-.5-.7-1.3-1-2.5-1" />
  </svg>
);

const NetworkGraphic = () => (
  <div className="network-wrap" aria-hidden="true">
    <div className="network-grid" />
    <svg viewBox="0 0 560 560" className="network-svg">
      <defs>
        <linearGradient id="neuralLine" x1="80" y1="100" x2="480" y2="430">
          <stop offset="0" stopColor="#C8B8FF" />
          <stop offset=".48" stopColor="#B4F36A" />
          <stop offset="1" stopColor="#F1A7C6" />
        </linearGradient>
        <radialGradient id="neuralCore">
          <stop offset="0" stopColor="#F5FFE8" />
          <stop offset=".5" stopColor="#B4F36A" />
          <stop offset="1" stopColor="#B4F36A" stopOpacity=".1" />
        </radialGradient>
      </defs>
      <g className="network-lines">
        <path d="M105 355 185 238l105 42 90-130 90 74" />
        <path d="m105 355 130 80 145-285" />
        <path d="m185 238 50 197 180-62 55-149" />
        <path d="m185 238 5-115 190 27" />
        <path d="m290 280 125 93" />
      </g>
      <g className="network-nodes">
        <circle cx="105" cy="355" r="7" />
        <circle cx="185" cy="238" r="9" />
        <circle cx="190" cy="123" r="5" />
        <circle cx="235" cy="435" r="6" />
        <circle cx="290" cy="280" r="11" className="node-core" />
        <circle cx="380" cy="150" r="7" />
        <circle cx="415" cy="373" r="8" />
        <circle cx="470" cy="224" r="6" />
      </g>
      <circle cx="290" cy="280" r="34" className="pulse-ring" />
      <circle cx="290" cy="280" r="62" className="pulse-ring pulse-ring-two" />
      <circle cx="290" cy="280" r="90" className="core-halo" />
    </svg>
    <div className="status-chip chip-one">
      <span /> MODEL.TRAIN()
    </div>
    <div className="status-chip chip-two">
      <span /> 98.4% ACCURACY
    </div>
    <div className="coordinate">
      47.3769° N<br />
      8.5417° E
    </div>
  </div>
);

const SectionHeader = ({
  number,
  eyebrow,
  title,
  copy,
}: {
  number: string;
  eyebrow: string;
  title: string;
  copy?: string;
}) => (
  <div className="section-heading">
    <div>
      <p className="eyebrow">
        <span>{number}</span>
        {eyebrow}
      </p>
      <h2>{title}</h2>
    </div>
    {copy && <p className="section-copy">{copy}</p>}
  </div>
);

const ProjectLinks = ({ code, demo }: {
    code?: string;
    demo?: string;
  }) => (
    <div className="project-links">
      {code && (
        <a href={code} target="_blank" rel="noreferrer">
          <GithubIcon /> Code
        </a>
      )}

      {demo && (
        <a href={demo} target="_blank" rel="noreferrer">
          Live demo <ArrowUpRight size={15} />
        </a>
      )}
    </div>
  );

const projects = [
  {
    number: "01",
    label: "FINANCIAL LITERACY · AI",
    title: "Trader Tots",
    description:
      "A gamified financial literacy platform for children that simplifies stock market concepts through interactive learning tools, real-time market data, and an AI-powered financial tutor.",
    tags: ["React", "Node.js", "Python", "MongoDB", "OpenRouter", "yfinance"],
    visual: "terminal",
    code: "https://github.com/luthrasaara/TraderTots",
    demo: "https://devpost.com/software/stock-kidz",
  },
  {
    number: "02",
    label: "GENERATIVE AI · AR",
    title: "ARtistry",
    description:
      "An AI-powered 2D-to-3D creation platform that transforms simple sketches into interactive 3D models, allowing users to bring their drawings to life through augmented reality.",
    tags: ["React", "Python", "FastAPI", "Stable Fast 3D", "Hugging Face", "Three.js", "Gemini"],
    visual: "terminal",
    code: "https://github.com/luthrasaara/ARtistry",
    demo: "https://devpost.com/software/artistry-5q7um8",
  },
  {
    number: "03",
    label: "APPLIED AI · FULL-STACK",
    title: "AI Proposal Generator",
    description:
      "Developed the frontend of an AI-powered proposal generation platform for Whitecap Canada, designed to streamline enterprise workflows by transforming RFPs and call transcripts into structured project proposals.",
    tags: ["React", "JavaScript", "Microsoft Entra ID", "Azure"],
    visual: "terminal",
    note: "Additional project details are withheld due to confidentiality obligations.",
  },
];

const experience = [
  {
    date: "2026 — PRESENT",
    role: "AI Project Management Intern",
    org: "SOTI",
    copy: "Supporting the delivery of applied AI initiatives from early discovery through implementation, bridging technical teams and business stakeholders.",
  },
  {
    date: "2026 — PRESENT",
    role: "Mobile Application Development Fellow (part-time)",
    org: "EVOLVERE Mental Health Inc.",
    copy: "Developed React Native features using Expo, TypeScript, and Firebase to improve mobile application functionality. /nCollaborated through Git workflows by submitting pull requests, testing features, and incorporating feedback",
  },
  {
    date: "2025 — PRESENT",
    role: "VP Marketing",
    org: "Women in Science and Engineering (WISE)",
    copy: "Led a 14-member marketing team to increase student engagement and promote STEM initiatives. \nOversee the WISE website and coordinate with the web development team on website updates, redesigns, and content management",
  },
  {
    date: "2026 — PRESENT",
    role: "VP Marketing",
    org: "Google Developers' Group (GDG)",
    copy: "Coordinate marketing campaigns across social media and digital platforms to promote technical workshops, developer events, and community initiatives.",
  },
  {
    date: "2026 — PRESENT",
    role: "VP Communications",
    org: "Society of Algorithmic Modelling (UTMSAM)",
    copy: "Support marketing and event promotion through content creation and initiatives aimed at increasing student engagement.",
  },
  {
    date: "2026",
    role: "Undergraduate Researcher",
    org: "UofT",
    copy: "Conducted a scoping review on decolonizing computing education, examining how terminology, curriculum practices, and approaches to inclusivity have evolved within computing education research.",
  },
];

const skillGroups = [
  { name: "Programming", skills: ["Python", "Java", "C++", "SQL", "R", "SQL", "HTML", "CSS"] },
  { name: "AI / ML", skills: ["PyTorch", "scikit-learn", "Pandas", "NumPy", "Computer Vision"] },
  { name: "Generative AI", skills: ["LLMs", "RAG", "Vector Databases", "Prompt Engineering"] },
  { name: "Web Development", skills: ["React", "TypeScript", "Node.js", "FastAPI", "REST APIs"] },
  { name: "Tools", skills: ["Git", "Docker", "Linux", "PostgreSQL", "AWS", "Azure", "Firebase"] },
];

function PortfolioLayout() {
  const [isLight, setIsLight] = useState(false);

  return (
    <div className="site-shell" data-theme={isLight ? "light" : "dark"}>
      <div className="ambient-field" aria-hidden="true">
        <InteractiveBackground />
        <div className="ambient-orb orb-lime" />
        <div className="ambient-orb orb-lilac" />
        <div className="ambient-orb orb-rose" />
        <svg className="ambient-network" viewBox="0 0 1440 900" preserveAspectRatio="none">
          <g>
            <path d="M-40 650 170 530l184 92 210-260 195 126 260-284 178 175 287-105" />
            <path d="m170 530 69-286 325 118 195-227 260 69 178-164" />
            <path d="m354 622 224 161 181-295 258 219 180-328 287 115" />
          </g>
          <g className="ambient-nodes">
            <circle cx="170" cy="530" r="3" />
            <circle cx="239" cy="244" r="2" />
            <circle cx="354" cy="622" r="3" />
            <circle cx="564" cy="362" r="4" />
            <circle cx="759" cy="488" r="3" />
            <circle cx="1019" cy="204" r="4" />
            <circle cx="1197" cy="379" r="3" />
          </g>
        </svg>
      </div>
      <header className="nav-shell">
        <button
          type="button"
          aria-label="Light mode"
          aria-pressed={isLight}
          onClick={() => setIsLight((current) => !current)}
          className="inline-flex min-h-11 w-fit cursor-pointer items-center gap-2 rounded-full border border-(--border-strong) bg-(--surface) px-3 text-sm font-medium text-(--text) transition-colors hover:border-(--cyan) hover:bg-(--surface-light)"
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            {isLight ? (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4" />
              </>
            ) : (
              <path d="M20.9 13.3A9 9 0 0 1 10.7 3.1 9 9 0 1 0 20.9 13.3Z" />
            )}
          </svg>
          <span aria-hidden="true">{isLight ? "Light" : "Dark"}</span>
        </button>
        <nav aria-label="Main navigation">
          <Link to="/#home">Home</Link>
          <Link to="/#projects">Projects</Link>
          <Link to="/#experience">Experience</Link>
          <Link to="/#about">About</Link>
          <Link to="/#research">Research</Link>
        </nav>
        <div className="flex items-center justify-end gap-3">
          <Link
            to="/#research"
            className="inline-flex min-h-11 items-center px-1 text-sm font-medium text-(--text) min-[761px]:hidden"
          >
            Research
          </Link>
          <a
            href="/Saara_resume.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="resume-button"
          >
            Resume <ArrowUpRight size={14} />
          </a>
        </div>
      </header>

      <Outlet />

      <footer>
      </footer>
      <ScrollRestoration />
    </div>
  );
}

function HomePage() {
  return (
      <main>
        <section className="hero" id="home">
          <div className="hero-copy">
            <h1>
              <span className="hero-title-top">Exploring AI.</span>
              <span className="hero-title-middle">Building software.</span>
              <span className="hero-title-bottom">Solving problems.</span>
            </h1>
            <p className="hero-intro">
              Hello, I am Saara, a Computer Science and Statistics student at the University of Toronto with
              experience in software development, AI-driven projects, and technical research.
              I&apos;m interested in machine learning, applied AI, and building technology that
              solves meaningful problems.
            </p>
            <div className="hero-credentials" aria-label="Areas of focus">
              <div>
                <span>Studying</span>
                <strong>Computer Science + Statistics at UofT</strong>
              </div>
              <div>
                <span>Focused on</span>
                <strong>Applied AI + ML Engineering</strong>
              </div>
            </div>
          </div>
          <NetworkGraphic />
        </section>

<section className="section about-section" id="about">
          <div className="about-label">
            <p className="eyebrow">
              <span>04</span>About me
            </p>
            <div className="about-photo">
              <img
                src={`${import.meta.env.BASE_URL}images/saara.JPG`}
                alt="Portrait of Saara Luthra"
              />
            </div>
          </div>
          <div className="about-content">
            <p className="about-lead">
              <em>Hello, I'm Saara Luthra</em>
            </p>
            <div className="about-columns">
              <p>
                I'm a Computer Science and Statistics student at the University of Toronto with an interest in artificial intelligence, machine learning, and software development. 
                I enjoy exploring how technology can solve real-world problems, from developing software applications to working on AI-driven projects and research. 
                I'm always looking to learn, experiment, and take on new challenges at the intersection of software engineering and AI.
              </p>
              <p>
                Currently seeking AI/ML Engineering and Applied AI opportunities where I can
                contribute, learn quickly, and help build systems with real-world impact.
              </p>
            </div>
            <div className="about-meta">
              <div>
                <span>Education</span>
                <strong>B.S. Computer Science & Statistics</strong>
                <p>University Name · Expected 2028</p>
              </div>
            </div>
          </div>
        </section>

        <section className="section" id="projects">
          <SectionHeader
            number="01"
            eyebrow="Selected work"
            title="Featured projects"
          />
          <div className="bento-grid">
            {projects.map((project, index) => (
              <article className={`project-card project-${index + 1}`} key={project.number}>
                {project.visual && <div className={`project-visual ${project.visual}`}>
                  <span className="project-number">/{project.number}</span>
                  {project.visual === "terminal" && (
                    <div className="terminal-window">
                      <div className="terminal-top">
                        <i />
                        <i />
                        <i />
                        <span>model.py</span>
                      </div>
                      <div className="code-lines">
                        <p>
                          <b>01</b>
                          <span className="green">class</span> NeuralNetwork:
                        </p>
                        <p>
                          <b>02</b>&nbsp;&nbsp;<span className="green">def</span> forward(self, x):
                        </p>
                        <p>
                          <b>03</b>&nbsp;&nbsp;&nbsp;&nbsp;features = self.encoder(x)
                        </p>
                        <p>
                          <b>04</b>&nbsp;&nbsp;&nbsp;&nbsp;
                          <span className="muted"># intelligent inference</span>
                        </p>
                        <p>
                          <b>05</b>&nbsp;&nbsp;&nbsp;&nbsp;<span className="green">return</span>{" "}
                          self.head(features)
                        </p>
                      </div>
                    </div>
                  )}
                  {project.visual === "signal" && (
                    <div className="signal-visual">
                      {[16, 32, 23, 48, 62, 40, 71, 86, 56, 74, 35, 24].map((height, i) => (
                        <i key={i} style={{ height }} />
                      ))}
                      <div className="signal-label">
                        <span /> GENERATING RESPONSE
                      </div>
                    </div>
                  )}
                </div>}
                <div className="project-content">
                  <p className="project-label">{project.label}</p>
                  <h3>{project.title}</h3>
                  <p>{project.description}</p>
                  {project.note && (
                  <p className="project-note">{project.note}</p>
                    )}
                  <div className="project-bottom">
                    <div className="tags">
                      {project.tags.map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                    <ProjectLinks code={project.code} demo={project.demo} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="section experience-section" id="experience">
          <SectionHeader number="02" eyebrow="Experience" title="Learning by doing" />
          <div className="timeline">
            {experience.map((item, index) => (
              <article className="timeline-item" key={item.role}>
                <div className="timeline-marker">
                  <span>{String(index + 1).padStart(2, "0")}</span>
                </div>
                <p className="timeline-date">{item.date}</p>
                <div className="timeline-main">
                  <h3>{item.role}</h3>
                  <p className="timeline-org">{item.org}</p>
                </div>
                <p className="timeline-copy">{item.copy}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="section skills-section" id="skills">
          <SectionHeader
            number="03"
            eyebrow="Technical toolkit"
            title="Skills & technologies"
          />
          <div className="skills-grid">
            {skillGroups.map((group, index) => (
              <article className="skill-group" key={group.name}>
                <div className="skill-icon">
                  {index === 1 || index === 2 ? <BrainIcon /> : <CodeIcon />}
                </div>
                <h3>{group.name}</h3>
                <ul>
                  {group.skills.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>

        <ResearchSection />

        <ContactSection />
      </main>
  );
}

function ContactSection() {
  const links = [
    {
      label: "Email",
      detail: "luthrasaara@gmail.com",
      href: "mailto:luthrasaara@gmail.com",
      external: false,
      icon: (
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m4 7 8 6 8-6" />
        </svg>
      ),
    },
    { label: "GitHub", href: "https://github.com/luthrasaara", external: true, icon: <GithubIcon /> },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/saara-luthra/", external: true, icon: <LinkedinIcon /> },
  ];

  return (
    <section
      className="contact-section"
      id="contact"
      aria-labelledby="contact-heading"
    >
      <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-9 pb-12 text-center sm:min-h-[24rem] sm:justify-center sm:pb-16">
        <div>
          <p className="text-sm font-medium tracking-wide text-(--lilac)">
            Let’s keep in touch
          </p>
          <h2 id="contact-heading" className="relative mt-3 inline-block text-[clamp(3rem,8vw,7rem)] leading-none font-medium tracking-[-0.065em]">
            Contact
            <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" className="pointer-events-none absolute -top-2 -right-8 size-9 sm:-top-3 sm:-right-11 sm:size-12">
              <path d="M30 3c0 10-5 15-15 15 10 0 15 5 15 15 0-10 5-15 15-15C35 18 30 13 30 3Z" fill="currentColor" className="text-(--rose)" />
              <path d="M11 25c0 5-3 8-8 8 5 0 8 3 8 8 0-5 3-8 8-8-5 0-8-3-8-8Z" fill="currentColor" className="text-(--lilac)" />
            </svg>
          </h2>
          <p className="mt-5 max-w-sm text-base leading-relaxed text-(--muted)">
            Open to AI/ML engineering, applied AI, and research opportunities.
          </p>
        </div>
        <ul className="flex w-full flex-wrap justify-center gap-x-7 gap-y-1">
          {links.map(({ label, detail, href, external, icon }) => (
            <li key={href} className={detail ? "w-full" : undefined}>
              <a
                href={href}
                target={external ? "_blank" : undefined}
                rel={external ? "noreferrer" : undefined}
                className={`inline-flex min-h-11 max-w-full items-center gap-2.5 text-(--text) underline-offset-4 transition-colors hover:text-(--lilac) hover:underline ${detail ? "text-base font-semibold sm:text-lg" : "text-sm font-medium"}`}
              >
                <span className="shrink-0 text-(--lilac)">{icon}</span>
                {detail ? <span className="break-all"><span className="sr-only">{label}: </span>{detail}</span> : label}
                <ArrowUpRight size={14} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}


function ResearchSection() {
  return (
    <section className="section" id="research" aria-labelledby="research-heading">
        <SectionHeader
            number="05"
            eyebrow="Research Paper"
            title="Research"
          />

      <article className="mt-10 grid overflow-hidden rounded-2xl border border-(--border) bg-(--surface) sm:grid-cols-[1fr_minmax(15rem,28%)]">

        {/* Left: Research details */}
        <div className="p-6 sm:p-10">
          <p className="font-mono text-sm text-(--cyan)">
            01 / PUBLICATION · 2026
          </p>

          <h3 className="mt-5 text-3xl tracking-tight sm:text-4xl">
            Ctrl+Alt+Decolonize!
          </h3>

          <h4 className="mt-2 text-lg text-(--lilac) leading-relaxed">
            Mapping Terminology and Curriculum Change in Computing Education
          </h4>

          <p className="mt-5 max-w-prose text-base leading-relaxed text-(--text)">
            Co-authored a scoping review examining how decolonial and
            Indigenous-centered concepts are defined, interpreted, and
            implemented in post-secondary computing education.
            The research explored how these concepts translate into
            classroom practices and curriculum development.
          </p>

          {/* Research statistics */}
          <div className="mt-8 grid grid-cols-3 gap-4 border-y border-(--border) py-6">
            <div>
              <p className="text-2xl font-semibold text-(--cyan) sm:text-3xl">
                3,319
              </p>
              <p className="mt-2 text-xs text-(--muted)">
                Records identified
              </p>
            </div>

            <div>
              <p className="text-2xl font-semibold text-(--lilac) sm:text-3xl">
                10
              </p>
              <p className="mt-2 text-xs text-(--muted)">
                Studies included
              </p>
            </div>

            <div>
              <p className="text-2xl font-semibold text-(--rose) sm:text-3xl">
                4
              </p>
              <p className="mt-2 text-xs text-(--muted)">
                Databases searched
              </p>
            </div>
          </div>

          {/* Authors and publication */}
          <div className="mt-8 border-t border-(--border) pt-6">
            <p className="text-sm text-(--text)">
              Saara Luthra · Tiana Kayemba · Professor Rutwa Engineer
            </p>

            <p className="mt-2 text-xs leading-relaxed text-(--muted)">
              Proceedings of SIGCSE Virtual 2026 · ACM
            </p>
          </div>
        </div>

        {/* Right: Publication information */}
        <div className="flex flex-col justify-between gap-8 border-t border-(--border) bg-(--surface-light) p-6 sm:border-l sm:border-t-0 sm:p-8">

          <div>
            <svg
              aria-hidden="true"
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-(--lilac)"
            >
              <path d="M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 4h5" />
            </svg>

            <p className="mt-6 text-lg font-medium">
              Published Research
            </p>

            <p className="mt-2 text-sm leading-relaxed text-(--muted)">
              Undergraduate research exploring decolonial approaches
              to computing education.
            </p>
          </div>

          <div>
            <span className="inline-flex rounded-full border border-(--border-strong) px-3 py-2 text-xs text-(--green)">
              ● Published · 2026
            </span>

            <a
              href="https://dl.acm.org/doi/10.1145/3795867.3830980"
              target="_blank"
              rel="Ctrl+Alt+Decolonize!"
              className="mt-6 flex items-center justify-between rounded-lg border border-(--border-strong) px-4 py-3 text-sm transition-colors hover:border-(--lilac) hover:text-(--lilac)"
            >
              Read publication
              <span>↗</span>
            </a>
          </div>
        </div>
      </article>
    </section>
  );
}


const router = createBrowserRouter(
  [
    {
      path: "/",
      Component: PortfolioLayout,
      children: [
        { index: true, Component: HomePage },
        { path: "research", loader: () => redirect("/#research") },
      ],
    },
  ],
  {
    basename: "/saara_portfolio",
  }
);

export default function App() {
  return <RouterProvider router={router} />;
}
