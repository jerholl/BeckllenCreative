import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Film, Mail, Play, X } from 'lucide-react';

interface FilmItem {
  id: string;
  title: string;
  category: 'live-action' | 'stop-motion' | '3d-cg' | 'hybrid';
  badge: string;
  year: string;
  format: string;
  fps: string;
  scale: string;
  pipeline: string;
  duration: string;
  image: string;
  summary: string;
  breakdown: string;
}

const FILMS: FilmItem[] = [
  {
    id: 'glass-harbor',
    title: 'Glass Harbor',
    category: 'live-action',
    badge: 'Live-Action',
    year: '2026',
    format: 'Narrative Short • 2.39:1',
    fps: '24 FPS Anamorphic',
    scale: 'On-Location Pier 14',
    pipeline: 'Alexa Mini LF + 16mm Inserts',
    duration: '14:20',
    image: './modern_noir_hero.png',
    summary:
      'A nocturnal harbor thriller shot on 40mm anamorphic primes across working docks, rain-slicked asphalt, and practical 16mm editing suites.',
    breakdown:
      'Principal photography across three night shoots utilizing 18K HMI condors, water-truck wetdowns, Steadicam low-mode tracking, and DaVinci Resolve film emulation.',
  },
  {
    id: 'lantern-bridge',
    title: 'The Lantern Bridge',
    category: 'stop-motion',
    badge: 'Stop-Motion',
    year: '2026',
    format: 'Short Film • 2.39:1',
    fps: '12 FPS (On Twos)',
    scale: '1:6 Miniature Set',
    pipeline: 'Dragonframe + Steel Armatures',
    duration: '06:40',
    image: './assets/hero-stage.jpg',
    summary:
      'A tactile forest fable shot frame-by-frame across a 14-foot pine miniature stage with hand-felted costumes, practical cotton mist, and custom brass lantern LEDs.',
    breakdown:
      'Captured over 4,800 individual RAW frames on Dragonframe using machined ball-and-socket stainless armatures and silicone faces. Practical fog and dual-temperature tungsten/teal lighting give every leaf and pebble tangible depth.',
  },
  {
    id: 'clockwork-oak',
    title: 'The Clockwork Oak',
    category: 'hybrid',
    badge: 'Hybrid 3D + Clay',
    year: '2026',
    format: 'Brand Film • 16:9',
    fps: '12/24 FPS Mixed',
    scale: '1:8 Tree Diorama',
    pipeline: '3D-Printed Faces + Blender',
    duration: '02:15',
    image: './assets/film-clockwork.jpg',
    summary:
      'An inventor inside an ancient oak workshop blends sculpted polymer clay puppets, 3D-printed replacement expressions, and CG volumetric dust motes.',
    breakdown:
      'We sculpted the character body in Monster Clay and cast it in pigmented silicone, while designing 48 modular facial expressions in ZBrush and printing them on a 12K resin printer—seamlessly composited with CG micro-particles.',
  },
  {
    id: 'paper-koi',
    title: 'Origami Koi',
    category: '3d-cg',
    badge: 'Stylized 3D CG',
    year: '2026',
    format: 'Music Video • 2.39:1',
    fps: '12 FPS Stepped CG',
    scale: 'Virtual Miniature',
    pipeline: 'Blender + Houdini + Nuke',
    duration: '03:28',
    image: './assets/film-neon-koi.jpg',
    summary:
      'A rain-soaked stylized 3D world crafted with procedural fingerprint displacement, hand-painted clay shaders, and stepped stop-motion camera timing.',
    breakdown:
      'Every cobblestone, lantern, and origami scale carries scanned clay-fingerprint bump maps and subtle frame-jitter shaders so pure CG animation moves with the soulful charm of a physical miniature.',
  },
  {
    id: 'midnight-viaduct',
    title: 'Midnight Viaduct',
    category: 'stop-motion',
    badge: 'Stop-Motion',
    year: '2025',
    format: 'Title Sequence • 16:9',
    fps: '12 FPS (On Twos)',
    scale: '1:12 Gauge Set',
    pipeline: 'Practical Brass + Motion Control',
    duration: '01:50',
    image: './assets/film-night-train.jpg',
    summary:
      'A hand-soldered brass and basswood locomotive steams across an alpine stone viaduct under motion-controlled macro camera sweeps.',
    breakdown:
      'Custom stepper-motor motion control moved both the camera rig and individual train wheels in sub-millimeter increments, paired with sculpted wire-supported cotton steam illuminated by hidden miniature amber LEDs.',
  },
  {
    id: 'armature-study',
    title: 'Armature & Face Lab',
    category: 'hybrid',
    badge: 'R&D / Rigging',
    year: '2026',
    format: 'Studio Reel • 16:9',
    fps: '24 FPS / 12 FPS',
    scale: '1:6 Character Rig',
    pipeline: 'Machined Steel + 12K Resin',
    duration: '01:20',
    image: './assets/studio-workbench.jpg',
    summary:
      'Inside our fabrication bench: custom tie-down steel skeletons, magnetic 3D-printed replacement faces, and miniature architectural facades.',
    breakdown:
      'Our in-house workshop bridges traditional machine-shop puppetry with rapid 3D CAD tooling—letting directors iterate character expressions in hours instead of weeks while keeping real physical weight on stage.',
  },
];

interface JournalArticle {
  slug: string;
  title: string;
  category: string;
  author: string;
  date: string;
  image: string;
  excerpt: string;
  paragraphs: string[];
}

const JOURNAL_STORIES: JournalArticle[] = [
  {
    slug: 'why-shooting-on-twos-feels-alive',
    title: 'Why Shooting on Twos Still Beats Hyper-Smooth 60fps',
    category: 'Animation Craft',
    author: 'Jeremy H.',
    date: 'Nov 18, 2026',
    image: './assets/hero-stage.jpg',
    excerpt:
      'At 12 frames per second on a real soundstage, the viewer’s eye fills in gravity, breath, and intention—a lesson we carry straight into 3D CG.',
    paragraphs: [
      'During our third week on The Lantern Bridge stage, we ran a side-by-side frame test on a 1:6 clay traveler crossing wet stone. One pass was shot on ones—twenty-four tiny physical adjustments per second. The second pass was shot on twos, holding each pose for two frames at twelve distinct poses per second.',
      'Under the studio monitor, shooting on twos let the audience feel the weight of the lantern and the hesitation before a step. We apply that exact same stepped timing discipline to our stylized 3D CG productions.',
    ],
  },
  {
    slug: '3d-printed-replacement-faces-guide',
    title: 'Inside Our 12K Resin Replacement-Face Pipeline',
    category: 'Fabrication',
    author: 'Zakei A.',
    date: 'Oct 29, 2026',
    image: './assets/studio-workbench.jpg',
    excerpt:
      'How ZBrush sculpting, matte 12K resin prints, and tiny neodymium magnets let hand-built puppets act with expressive range.',
    paragraphs: [
      'For The Clockwork Oak, we needed crisp phonetic lip-sync without losing handmade warmth. We sculpted forty-eight modular faceplates in ZBrush, keeping subtle chisel bevels and asymmetrical brow ridges so nothing read as sterile CAD geometry.',
      'Each plate printed at 12K resolution in matte bone-toned resin, anchored with twin 3mm neodymium magnets behind the cheekbones, and hand-glazed with acrylic washes so animators can swap expressions in four seconds.',
    ],
  },
  {
    slug: 'tactile-shaders-in-3d-animation',
    title: 'Making 3D CG Feel Like Painted Wood, Felt & Clay',
    category: '3D Look-Dev',
    author: 'Zakei A.',
    date: 'Oct 12, 2026',
    image: './assets/film-neon-koi.jpg',
    excerpt:
      'Scanning real Monster Clay thumbprints, building wool fuzz cards, and breaking sterile CG perfection on Origami Koi.',
    paragraphs: [
      'Audiences spot default 3D shaders in half a second: razor-sharp edges and uniform specular highlights. On Origami Koi, we pressed real thumbprints into sculpting clay, photographed them under cross-polarized light, and baked those micro-ridges into our Blender roughness and bump libraries.',
      'Combined with subtle texture boil on paper lanterns and stepped 12fps fin arcs, the final 3D frames sit comfortably alongside our physical stop-motion reels.',
    ],
  },
  {
    slug: 'lighting-miniature-sets-like-imax',
    title: 'Lighting 1:6 Miniature Sets Like Full-Scale Cinema',
    category: 'Cinematography',
    author: 'Jeremy H.',
    date: 'Sep 22, 2026',
    image: './assets/film-night-train.jpg',
    excerpt:
      'Lessons from Midnight Viaduct: why tiny practical bulbs, black wrap flags, and macro lens discipline sell real monumental scale.',
    paragraphs: [
      'The fastest way to shrink a two-foot miniature viaduct into a tabletop toy is blasting it with one overhead softbox. Real scale comes from contrast ratio, narrow depth-of-field discipline, and motivated practical light inside the set.',
      'On Midnight Viaduct, we wired 2700K incandescent bulbs inside every passenger carriage and tucked a focused pin-spot under the cotton-wool locomotive steam.',
    ],
  },
];

interface StudioHomeViewProps {
  onOpenTool: (tab: 'schedule' | 'todos' | 'screenplay' | 'breakdown' | 'storyboard' | 'budget') => void;
}

export const StudioHomeView: React.FC<StudioHomeViewProps> = ({ onOpenTool }) => {
  const [fpsMode, setFpsMode] = useState<12 | 24>(12);
  const [onionSkin, setOnionSkin] = useState(true);
  const [frameNum, setFrameNum] = useState(142);
  const [filmFilter, setFilmFilter] = useState<'all' | 'live-action' | 'stop-motion' | '3d-cg' | 'hybrid'>('all');
  const [activeFilm, setActiveFilm] = useState<FilmItem | null>(null);
  const [activeArticle, setActiveArticle] = useState<JournalArticle | null>(null);
  const [contactSent, setContactSent] = useState(false);
  const [contactSending, setContactSending] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let last = 0;
    let t = 0;
    const trail: number[] = [];

    const drawRig = (time: number, alpha: number, tint: string | null) => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w * 0.5 + pointerRef.current.x * 16;
      const cy = h * 0.58 + pointerRef.current.y * 8;
      const bob = Math.sin(time * 2.2) * 7;
      const swing = Math.sin(time * 2.2) * 0.34;
      const armSwing = Math.cos(time * 2.2) * 0.42;

      ctx.save();
      ctx.globalAlpha = alpha;

      ctx.save();
      ctx.translate(cx, cy - 26);
      ctx.rotate(time * 0.45);
      ctx.strokeStyle = tint ?? 'rgba(56, 232, 198, 0.4)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 70, 22, 0.25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const bodyY = cy - 10 + bob;
      ctx.strokeStyle = tint ?? '#9a8eb0';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 10, bodyY + 18);
      ctx.lineTo(cx - 14 - Math.sin(swing) * 14, cy + 44);
      ctx.moveTo(cx + 10, bodyY + 18);
      ctx.lineTo(cx + 14 + Math.sin(swing) * 14, cy + 44);
      ctx.stroke();

      ctx.fillStyle = tint ?? '#ff6b35';
      ctx.beginPath();
      ctx.roundRect(cx - 17, bodyY - 14, 34, 34, 11);
      ctx.fill();

      const handX = cx + 28 + Math.sin(armSwing) * 10;
      const handY = bodyY + 6 + Math.cos(armSwing) * 5;
      ctx.strokeStyle = tint ?? '#d98a5b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx + 14, bodyY - 6);
      ctx.lineTo(handX, handY);
      ctx.stroke();

      const g = ctx.createRadialGradient(handX, handY + 12, 2, handX, handY + 12, 34);
      g.addColorStop(0, 'rgba(255, 209, 102, 0.85)');
      g.addColorStop(1, 'rgba(255, 107, 53, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(handX, handY + 12, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = tint ?? '#f7d6be';
      ctx.beginPath();
      ctx.arc(cx, bodyY - 28, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const tick = (now: number) => {
      const interval = 1000 / fpsMode;
      if (now - last >= interval) {
        t += interval / 1000;
        last = now;
        setFrameNum((n) => n + 1);
        trail.push(t);
        if (trail.length > 3) trail.shift();

        const w = canvas.width;
        const h = canvas.height;
        ctx.fillStyle = '#0d0b14';
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(246, 242, 234, 0.08)';
        ctx.lineWidth = 1;
        const horizon = h * 0.66;
        for (let i = -6; i <= 6; i += 1) {
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + i * 24, horizon);
          ctx.lineTo(w * 0.5 + i * 85, h);
          ctx.stroke();
        }
        if (onionSkin && trail.length > 1) {
          for (let i = 0; i < trail.length - 1; i += 1) {
            drawRig(trail[i], 0.16 + i * 0.08, 'rgba(56, 232, 198, 0.55)');
          }
        }
        drawRig(t, 1, null);
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fpsMode, onionSkin]);

  async function handleContactSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setContactSending(true);
    try {
      const res = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        body: new FormData(e.currentTarget),
      });
      const json = (await res.json()) as { success?: boolean };
      if (json.success) {
        setContactSent(true);
      }
    } catch {
      // ignore network failure in local offline test
    } finally {
      setContactSending(false);
    }
  }

  const visibleFilms = filmFilter === 'all' ? FILMS : FILMS.filter((f) => f.category === filmFilter);

  return (
    <div className="home-showcase">
      {/* HERO */}
      <section className="hero-banner">
        <img
          src="./assets/hero-stage.jpg"
          alt="Beckllen Creative stop-motion miniature stage"
          className="hero-banner-bg"
        />
        <div className="hero-banner-scrim" />

        <div className="hero-banner-grid">
          <div>
            <span className="mono-badge" style={{ color: 'var(--teal)', borderColor: 'rgba(56,232,198,0.4)' }}>
              Live-Action, 3D &amp; Stop-Motion Film Studio + Crew Suite
            </span>
            <h1 className="hero-h1">
              Cinema across live sets &amp; <span>crafted worlds.</span>
            </h1>
            <p className="hero-copy">
              Beckllen Creative produces live-action narrative films, commercials, stop-motion shorts, and stylized 3D VFX—powered right here by our unified crew pre-production suite.
            </p>
            <div className="inline-controls" style={{ marginTop: 18 }}>
              <button type="button" className="btn-accent" onClick={() => onOpenTool('schedule')}>
                Open Monthly Roadmap <ArrowRight size={15} />
              </button>
              <button type="button" className="btn-ghost-sm" onClick={() => onOpenTool('storyboard')}>
                <Play size={14} /> Launch Storyboard Studio
              </button>
              <button type="button" className="btn-ghost-sm" onClick={() => onOpenTool('screenplay')}>
                Fade In PDFs &amp; Breakdown
              </button>
            </div>
          </div>

          <div className="stage-sim-card">
            <div className="stage-sim-bar">
              <span>{fpsMode === 12 ? '12 FPS • ON TWOS' : '24 FPS • SMOOTH CG'}</span>
              <span>FRM {String(frameNum).padStart(4, '0')}</span>
            </div>
            <canvas
              ref={canvasRef}
              width={440}
              height={250}
              className="stage-sim-canvas"
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                pointerRef.current = {
                  x: ((e.clientX - r.left) / r.width - 0.5) * 2,
                  y: ((e.clientY - r.top) / r.height - 0.5) * 2,
                };
              }}
            />
            <div className="stage-sim-controls">
              <div className="segmented">
                <button type="button" className={fpsMode === 12 ? 'active' : ''} onClick={() => setFpsMode(12)}>
                  12 FPS (Stop-Mo)
                </button>
                <button type="button" className={fpsMode === 24 ? 'active' : ''} onClick={() => setFpsMode(24)}>
                  24 FPS (3D CG)
                </button>
              </div>
              <button
                type="button"
                className={`btn-ghost-sm ${onionSkin ? 'active-chip' : ''}`}
                onClick={() => setOnionSkin((v) => !v)}
              >
                Onion Skin: {onionSkin ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* QUICK LAUNCH TO ALL 6 PRODUCTION TOOLS */}
      <section className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Crew Pre-Production &amp; Production Suite</h2>
            <p className="muted-sm">Jump straight into any production board—all synced across scenes, breakdowns, storyboards, and budget.</p>
          </div>
        </div>
        <div className="tool-launch-grid">
          <button type="button" className="tool-launch-card" onClick={() => onOpenTool('schedule')}>
            <span className="mono-badge">01 • Roadmap</span>
            <strong>Monthly Production &amp; Crew Board</strong>
            <small>Social posts, props, locations, shoot prep &amp; crew shifts</small>
          </button>
          <button type="button" className="tool-launch-card" onClick={() => onOpenTool('todos')}>
            <span className="mono-badge">02 • Tasks</span>
            <strong>Crew To-Do List</strong>
            <small>Filter by department, scene, assignee &amp; due date</small>
          </button>
          <button type="button" className="tool-launch-card" onClick={() => onOpenTool('screenplay')}>
            <span className="mono-badge">03 • Fade In PDF</span>
            <strong>Screenplay Revisions</strong>
            <small>v1/v2/v3 pdf.js reader, auto-headings &amp; diff flags</small>
          </button>
          <button type="button" className="tool-launch-card" onClick={() => onOpenTool('breakdown')}>
            <span className="mono-badge">04 • Breakdown</span>
            <strong>Script Tagging &amp; Matrix</strong>
            <small>Cast, Props, Wardrobe, SFX/VFX &amp; CSV/print</small>
          </button>
          <button type="button" className="tool-launch-card" onClick={() => onOpenTool('storyboard')}>
            <span className="mono-badge">05 • Storyboards</span>
            <strong>Canvas + Poseable Mannequins</strong>
            <small>Aspect masks, ref tracing, undo/redo &amp; pose library</small>
          </button>
          <button type="button" className="tool-launch-card" onClick={() => onOpenTool('budget')}>
            <span className="mono-badge">06 • Budget</span>
            <strong>Movie Magic-Style Budgeting</strong>
            <small>Account codes, OT/fringe, variance &amp; breakdown links</small>
          </button>
        </div>
      </section>

      {/* FILMOGRAPHY SLATE */}
      <section className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Selected Filmography &amp; Slate</h2>
            <p className="muted-sm">Click any film still to inspect miniature scale, cadence, and pipeline specs.</p>
          </div>
          <div className="inline-controls">
            {(['all', 'live-action', 'stop-motion', '3d-cg', 'hybrid'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                className={`revision-pill ${filmFilter === cat ? 'active' : ''}`}
                onClick={() => setFilmFilter(cat)}
              >
                {cat === 'all'
                  ? 'All Films'
                  : cat === 'live-action'
                  ? 'Live-Action'
                  : cat === 'stop-motion'
                  ? 'Stop-Motion'
                  : cat === '3d-cg'
                  ? '3D CG'
                  : 'Hybrid & R&D'}
              </button>
            ))}
          </div>
        </div>
        <div className="film-showcase-grid">
          {visibleFilms.map((film) => (
            <article key={film.id} className="film-showcase-card" onClick={() => setActiveFilm(film)}>
              <div className="film-showcase-thumb">
                <img src={film.image} alt={film.title} />
                <span className="film-showcase-badge">{film.badge}</span>
              </div>
              <div className="film-showcase-body">
                <span className="mono-sm">{film.year} • {film.format}</span>
                <h3>{film.title}</h3>
                <p className="muted-sm">{film.summary}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* STUDIO & FOUNDERS */}
      <section className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>The Filmmakers</h2>
            <p className="muted-sm">Directed by co-founders uniting live-action cinematography, miniature stages, and 3D VFX pipelines.</p>
          </div>
        </div>
        <div className="founders-grid">
          <div className="founder-card">
            <img src="./unnamed1.jpg" alt="Jeremy H." />
            <div>
              <span className="mono-badge" style={{ color: 'var(--accent)' }}>Co-Founder &amp; Director</span>
              <h3 style={{ marginTop: 8 }}>Jeremy H.</h3>
              <p className="muted-sm">Leads live-action directing, anamorphic camera blocking, and stop-motion soundstage pacing.</p>
            </div>
          </div>
          <div className="founder-card">
            <img src="./unnamed.jpg" alt="Zakei A." />
            <div>
              <span className="mono-badge" style={{ color: 'var(--teal)' }}>Co-Founder &amp; Creative Director</span>
              <h3 style={{ marginTop: 8 }}>Zakei A.</h3>
              <p className="muted-sm">Directs production design, stylized 3D look-dev, VFX integration, and visual world-building.</p>
            </div>
          </div>
        </div>
      </section>

      {/* JOURNAL (4 ANIMATION & STOP MOTION STORIES) */}
      <section className="panel-card">
        <div className="panel-header-row">
          <div>
            <h2>Studio Journal — Animation &amp; Stop-Motion Stories</h2>
            <p className="muted-sm">Four behind-the-scenes dispatches from our stages and 3D look-dev bench.</p>
          </div>
        </div>
        <div className="journal-grid">
          {JOURNAL_STORIES.map((post) => (
            <article key={post.slug} className="film-showcase-card" onClick={() => setActiveArticle(post)}>
              <div className="film-showcase-thumb" style={{ height: 150 }}>
                <img src={post.image} alt={post.title} />
                <span className="film-showcase-badge">{post.category}</span>
              </div>
              <div className="film-showcase-body">
                <span className="mono-sm">{post.date} • {post.author}</span>
                <h3>{post.title}</h3>
                <p className="muted-sm">{post.excerpt}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* CONTACT / COMMISSION */}
      <section className="panel-card">
        <div className="split-two">
          <div>
            <h2>Commission a Film or Commercial</h2>
            <p className="muted-sm" style={{ marginTop: 8 }}>
              Send your treatment, track, or product brief. Directors Jeremy H. &amp; Zakei A. reply within 24–48 hours.
            </p>
            <p className="mono-sm" style={{ marginTop: 14 }}>
              <Mail size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              hello@beckllencreative.com
            </p>
          </div>
          {contactSent ? (
            <div className="banner-info">Thanks — our directors received your brief and will reply within 24–48 hours.</div>
          ) : (
            <form onSubmit={handleContactSubmit} className="shot-fields">
              <input type="hidden" name="access_key" value="f194ed76-e0f0-417f-b02a-cd74f340e00c" />
              <input type="hidden" name="subject" value="New Film Inquiry — Beckllen Creative" />
              <div className="inline-controls">
                <input name="first_name" placeholder="Name" required style={{ flex: 1 }} />
                <input type="email" name="email" placeholder="Email" required style={{ flex: 1 }} />
              </div>
              <textarea name="message" rows={3} placeholder="Tell us about your live-action, 3D, or stop-motion film project..." required />
              <button type="submit" className="btn-accent" disabled={contactSending}>
                <Film size={14} /> {contactSending ? 'Sending…' : 'Send Production Brief'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* FILM MODAL */}
      {activeFilm && (
        <div className="modal-backdrop" onClick={() => setActiveFilm(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <img src={activeFilm.image} alt={activeFilm.title} className="modal-hero-img" />
            <button type="button" className="modal-close-btn" onClick={() => setActiveFilm(null)}>
              <X size={18} />
            </button>
            <div className="modal-body-pad">
              <span className="mono-badge">{activeFilm.badge} • {activeFilm.format}</span>
              <h2 style={{ marginTop: 10 }}>{activeFilm.title}</h2>
              <p className="muted-sm" style={{ marginTop: 8, lineHeight: 1.7 }}>{activeFilm.breakdown}</p>
              <div className="kpi-grid" style={{ marginTop: 16 }}>
                <div className="kpi-card"><span>Cadence</span><strong style={{ fontSize: '0.95rem' }}>{activeFilm.fps}</strong></div>
                <div className="kpi-card"><span>Scale</span><strong style={{ fontSize: '0.95rem' }}>{activeFilm.scale}</strong></div>
                <div className="kpi-card"><span>Pipeline</span><strong style={{ fontSize: '0.95rem' }}>{activeFilm.pipeline}</strong></div>
                <div className="kpi-card"><span>Runtime</span><strong style={{ fontSize: '0.95rem' }}>{activeFilm.duration}</strong></div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* JOURNAL MODAL */}
      {activeArticle && (
        <div className="modal-backdrop" onClick={() => setActiveArticle(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <img src={activeArticle.image} alt={activeArticle.title} className="modal-hero-img" />
            <button type="button" className="modal-close-btn" onClick={() => setActiveArticle(null)}>
              <X size={18} />
            </button>
            <div className="modal-body-pad">
              <span className="mono-badge">{activeArticle.category} • {activeArticle.date} • By {activeArticle.author}</span>
              <h2 style={{ marginTop: 10 }}>{activeArticle.title}</h2>
              {activeArticle.paragraphs.map((p, i) => (
                <p key={i} className="muted-sm" style={{ marginTop: 12, lineHeight: 1.75, fontSize: '0.94rem' }}>{p}</p>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
