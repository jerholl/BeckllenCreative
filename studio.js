/* ── BECKLLEN CREATIVE — SHARED INTERACTIVE STUDIO SCRIPT ── */

export const STUDIO_FILMS = [
    {
        id: 'lantern-bridge',
        title: 'The Lantern Bridge',
        category: 'stop-motion',
        badge: 'Stop-Motion',
        badgeTone: 'warm',
        year: '2026',
        format: 'Short Film • 2.39:1',
        fps: '12 FPS (On Twos)',
        scale: '1:6 Miniature Set',
        pipeline: 'Dragonframe + Steel Armatures',
        duration: '06:40',
        image: './assets/hero-stage.jpg',
        summary: 'A tactile forest fable shot frame-by-frame across a 14-foot pine miniature stage with hand-felted costumes, practical cotton mist, and custom brass lantern LEDs.',
        breakdown: 'Captured over 4,800 individual RAW frames on Dragonframe using machined ball-and-socket stainless armatures and silicone faces. Practical fog and dual-temperature tungsten/teal lighting give every leaf and pebble tangible depth.'
    },
    {
        id: 'clockwork-oak',
        title: 'The Clockwork Oak',
        category: 'hybrid',
        badge: 'Hybrid 3D + Clay',
        badgeTone: 'warm',
        year: '2026',
        format: 'Brand Film • 16:9',
        fps: '12/24 FPS Mixed',
        scale: '1:8 Tree Diorama',
        pipeline: '3D-Printed Faces + Blender',
        duration: '02:15',
        image: './assets/film-clockwork.jpg',
        summary: 'An inventor inside an ancient oak workshop blends sculpted polymer clay puppets, 3D-printed replacement expressions, and CG volumetric dust motes.',
        breakdown: 'We sculpted the character body in Monster Clay and cast it in pigmented silicone, while designing 48 modular facial expressions in ZBrush and printing them on a 12K resin printer—seamlessly composited with CG micro-particles.'
    },
    {
        id: 'paper-koi',
        title: 'Origami Koi',
        category: '3d-cg',
        badge: 'Stylized 3D CG',
        badgeTone: 'cool',
        year: '2026',
        format: 'Music Video • 2.39:1',
        fps: '12 FPS Stepped CG',
        scale: 'Virtual Miniature',
        pipeline: 'Blender + Houdini + Nuke',
        duration: '03:28',
        image: './assets/film-neon-koi.jpg',
        summary: 'A rain-soaked stylized 3D world crafted with procedural fingerprint displacement, hand-painted clay shaders, and stepped stop-motion camera timing.',
        breakdown: 'Every cobblestone, lantern, and origami scale carries scanned clay-fingerprint bump maps and subtle frame-jitter shaders so pure CG animation moves with the soulful charm of a physical miniature.'
    },
    {
        id: 'midnight-viaduct',
        title: 'Midnight Viaduct',
        category: 'stop-motion',
        badge: 'Stop-Motion',
        badgeTone: 'warm',
        year: '2025',
        format: 'Title Sequence • 16:9',
        fps: '12 FPS (On Twos)',
        scale: '1:12 Gauge Set',
        pipeline: 'Practical Brass + Motion Control',
        duration: '01:50',
        image: './assets/film-night-train.jpg',
        summary: 'A hand-soldered brass and basswood locomotive steams across an alpine stone viaduct under motion-controlled macro camera sweeps.',
        breakdown: 'Custom stepper-motor motion control moved both the camera rig and individual train wheels in sub-millimeter increments, paired with sculpted wire-supported cotton steam illuminated by hidden miniature amber LEDs.'
    },
    {
        id: 'armature-study',
        title: 'Armature & Face Lab',
        category: 'hybrid',
        badge: 'R&D / Rigging',
        badgeTone: 'cool',
        year: '2026',
        format: 'Studio Reel • 16:9',
        fps: '24 FPS / 12 FPS',
        scale: '1:6 Character Rig',
        pipeline: 'Machined Steel + 12K Resin',
        duration: '01:20',
        image: './assets/studio-workbench.jpg',
        summary: 'Inside our fabrication bench: custom tie-down steel skeletons, magnetic 3D-printed replacement faces, and miniature architectural facades.',
        breakdown: 'Our in-house workshop bridges traditional machine-shop puppetry with rapid 3D CAD tooling—letting directors iterate character expressions in hours instead of weeks while keeping real physical weight on stage.'
    }
];

export const LEGACY_POST_SLUGS = new Set([
    'isn-t-it-weird',
    'hotels-and-marketing',
    'is-marketing-in-hospitality-important',
    'what-is-brand-storytelling'
]);

export const STUDIO_ARTICLES = [
    {
        slug: 'why-shooting-on-twos-feels-alive',
        title: 'Why Shooting on Twos Still Beats Hyper-Smooth 60fps',
        excerpt: 'At 12 frames per second on a real soundstage, the viewer’s eye fills in gravity, breath, and intention—a lesson we carry straight into 3D CG.',
        category: 'Animation Craft',
        author: 'Jeremy H.',
        date: '2026-11-18',
        image: './assets/hero-stage.jpg',
        body: [
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'During our third week on The Lantern Bridge stage, we ran a side-by-side frame test on a 1:6 clay traveler crossing wet stone. One pass was shot on ones—twenty-four tiny physical adjustments for every single second of screen time. The second pass was shot on twos, holding each pose for two frames at twelve distinct poses per second.' }] },
            { _type: 'block', style: 'h2', children: [{ _type: 'span', text: 'Weight lives in the gaps between frames' }] },
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'On paper, twenty-four unique poses should look twice as lifelike. Under the studio monitor, the opposite happened. Shooting on ones smoothed away the micro-tension of a boot finding grip on moss; shooting on twos let the audience feel the weight of the lantern and the hesitation before a step.' }] },
            { _type: 'block', style: 'blockquote', children: [{ _type: 'span', text: 'When every pose earns its keep on stage, the audience leans in—their imagination completes the motion between exposures.' }] },
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'We apply the exact same cadence to our stylized 3D CG productions. By stepping character splines onto twos while keeping subtle camera drift and atmospheric dust on ones, digital films inherit the unmistakable heartbeat of stop-motion.' }] }
        ]
    },
    {
        slug: '3d-printed-replacement-faces-guide',
        title: 'Inside Our 12K Resin Replacement-Face Pipeline',
        excerpt: 'How ZBrush sculpting, matte 12K resin prints, and tiny neodymium magnets let hand-built puppets act with expressive range.',
        category: 'Fabrication',
        author: 'Zakei A.',
        date: '2026-10-29',
        image: './assets/studio-workbench.jpg',
        body: [
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'Traditional plasticine puppets are pure joy to sculpt on camera, but under hot tungsten stage lights soft clay remembers every stray thumbprint during a fourteen-hour shoot day. For The Clockwork Oak, we needed crisp phonetic lip-sync without losing handmade warmth.' }] },
            { _type: 'block', style: 'h2', children: [{ _type: 'span', text: 'Bridging digital sculpts and physical paint' }] },
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'We sculpted forty-eight modular faceplates in ZBrush—from subtle half-blinks to wide-eyed wonder—retaining slight chisel bevels and asymmetrical brow ridges so nothing read as sterile CAD geometry. Each plate printed at 12K resolution in matte bone-toned resin.' }] },
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'After curing, our fabrication bench sanded every seam line, anchored twin 3mm neodymium magnets behind the cheekbones, and hand-glazed freckles and warm cheek undertones with matte acrylic washes. On stage, an animator can swap an entire emotional beat in four seconds without nudging the steel armature underneath.' }] }
        ]
    },
    {
        slug: 'tactile-shaders-in-3d-animation',
        title: 'Making 3D CG Feel Like Painted Wood, Felt & Clay',
        excerpt: 'Scanning real Monster Clay thumbprints, building wool fuzz cards, and breaking sterile CG perfection on Origami Koi.',
        category: '3D Look-Dev',
        author: 'Zakei A.',
        date: '2026-10-12',
        image: './assets/film-neon-koi.jpg',
        body: [
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'Audiences can spot default 3D shaders in half a second: razor-sharp edges, mathematically uniform roughness, and lighting that never scatters through real dust. When we designed Origami Koi, our rule was simple—every surface in the scene had to feel like something you could hold in your palm.' }] },
            { _type: 'block', style: 'h2', children: [{ _type: 'span', text: 'Scanning real imperfections off the workbench' }] },
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'Instead of relying purely on procedural noise, we pressed real thumbprints into blocks of gray sculpting clay, photographed them under raking cross-polarized light, and baked those micro-ridges directly into our Blender roughness and bump libraries.' }] },
            { _type: 'block', style: 'blockquote', children: [{ _type: 'span', text: 'Imperfection isn’t a post-process filter—it lives in how paint pools in a woodgrain corner and how paper fibers catch a neon puddle.' }] },
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'Combined with subtle hand-animated boil on lantern paper textures and stepped 12fps fish fin arcs, the final 3D frames sit comfortably right alongside our physical stop-motion reels.' }] }
        ]
    },
    {
        slug: 'lighting-miniature-sets-like-imax',
        title: 'Lighting 1:6 Miniature Sets Like Full-Scale Cinema',
        excerpt: 'Lessons from Midnight Viaduct: why tiny practical bulbs, black wrap flags, and macro lens discipline sell real monumental scale.',
        category: 'Cinematography',
        author: 'Jeremy H.',
        date: '2026-09-22',
        image: './assets/film-night-train.jpg',
        body: [
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'The fastest way to shrink a two-foot miniature viaduct into a tabletop toy is blasting it with a single wide softbox overhead. Real scale comes from contrast ratio, narrow depth-of-field discipline, and light sources that look motivated from inside the miniature world itself.' }] },
            { _type: 'block', style: 'h2', children: [{ _type: 'span', text: 'Practical tungsten inside brass & basswood' }] },
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'On Midnight Viaduct, we wired grain-of-wheat 2700K incandescent bulbs inside every passenger carriage and tucked a focused pin-spot under the cotton-wool locomotive steam. Cool cyan bounce cards off-camera carved out the canyon snowbanks without washing out the warm cabin glow.' }] },
            { _type: 'block', style: 'normal', children: [{ _type: 'span', text: 'Paired with a 50mm macro prime stopped down for crisp foreground stone arches and soft atmospheric haze in the valley, our motion-controlled Dragonframe slider sweeps made an eight-foot studio table feel like an alpine mountain pass.' }] }
        ]
    }
];

export function initNavigation() {
    const nav = document.getElementById('nav');
    if (nav && nav.classList.contains('over-video')) {
        const updateNav = () => {
            if (window.scrollY > 40) {
                nav.classList.remove('over-video');
                nav.classList.add('scrolled');
            } else {
                nav.classList.add('over-video');
                nav.classList.remove('scrolled');
            }
        };
        window.addEventListener('scroll', updateNav, { passive: true });
        updateNav();
    }

    const btn = document.getElementById('hamburger');
    const menu = document.getElementById('mobile-menu');
    if (btn && menu) {
        btn.addEventListener('click', () => {
            btn.classList.toggle('open');
            menu.classList.toggle('open');
        });
        menu.querySelectorAll('a').forEach(a => {
            a.addEventListener('click', () => {
                btn.classList.remove('open');
                menu.classList.remove('open');
            });
        });
    }

    // Live 24fps timecode ticker in nav
    const tcEl = document.getElementById('nav-timecode');
    if (tcEl) {
        let frame = 14 * 24 + 8;
        setInterval(() => {
            frame = (frame + 2) % (3600 * 24);
            const f = String(frame % 24).padStart(2, '0');
            const totalSec = Math.floor(frame / 24);
            const s = String(totalSec % 60).padStart(2, '0');
            const m = String(Math.floor(totalSec / 60) % 60).padStart(2, '0');
            tcEl.textContent = `00:${m}:${s}:${f}`;
        }, 83); // ~12fps step display
    }
}

export function initFilmModal() {
    const modal = document.getElementById('film-modal');
    if (!modal) return;

    const closeBtn = modal.querySelector('#film-modal-close');
    const imgEl = modal.querySelector('#modal-film-img');
    const badgeEl = modal.querySelector('#modal-film-badge');
    const titleEl = modal.querySelector('#modal-film-title');
    const descEl = modal.querySelector('#modal-film-desc');
    const fpsEl = modal.querySelector('#modal-film-fps');
    const scaleEl = modal.querySelector('#modal-film-scale');
    const pipeEl = modal.querySelector('#modal-film-pipeline');
    const durEl = modal.querySelector('#modal-film-duration');

    const close = () => {
        modal.classList.remove('open');
        document.body.style.overflow = '';
    };

    closeBtn?.addEventListener('click', close);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) close();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('open')) close();
    });

    window.openFilmModal = (filmId) => {
        const film = STUDIO_FILMS.find(f => f.id === filmId);
        if (!film) return;
        imgEl.src = film.image;
        imgEl.alt = film.title;
        badgeEl.textContent = `${film.badge} • ${film.format}`;
        titleEl.textContent = film.title;
        descEl.textContent = film.breakdown;
        fpsEl.textContent = film.fps;
        scaleEl.textContent = film.scale;
        pipeEl.textContent = film.pipeline;
        durEl.textContent = film.duration;
        modal.classList.add('open');
        document.body.style.overflow = 'hidden';
    };

    document.querySelectorAll('[data-film-id]').forEach(el => {
        el.addEventListener('click', () => {
            window.openFilmModal(el.getAttribute('data-film-id'));
        });
    });
}

/* Interactive 3D & Stop-Motion Frame-Rate Stage Canvas */
export function initStageSimulator() {
    const canvas = document.getElementById('stage-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const fpsLabel = document.getElementById('stage-fps-label');
    const frameReadout = document.getElementById('stage-frame-num');
    const onionBtn = document.getElementById('onion-toggle');
    const fpsButtons = document.querySelectorAll('.fps-btn');

    let targetFps = 12;
    let onionSkin = true;
    let pointerX = 0;
    let pointerY = 0;
    let frameCount = 142;
    let animTime = 0;
    let lastRender = 0;
    const trail = [];

    function resize() {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(320, Math.floor(rect.width * dpr));
        canvas.height = Math.max(200, Math.floor(rect.height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    canvas.addEventListener('mousemove', (e) => {
        const r = canvas.getBoundingClientRect();
        pointerX = ((e.clientX - r.left) / r.width - 0.5) * 2;
        pointerY = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    canvas.addEventListener('mouseleave', () => {
        pointerX = 0;
        pointerY = 0;
    });

    fpsButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            fpsButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            targetFps = Number(btn.dataset.fps) || 12;
            if (fpsLabel) {
                fpsLabel.textContent = targetFps === 12 ? '12 FPS • ON TWOS' : '24 FPS • SMOOTH CG';
            }
        });
    });

    onionBtn?.addEventListener('click', () => {
        onionSkin = !onionSkin;
        onionBtn.classList.toggle('active', onionSkin);
        onionBtn.textContent = onionSkin ? 'Onion Skin: ON' : 'Onion Skin: OFF';
    });

    function drawPuppetRig(t, alpha, tint) {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const cx = w * 0.5 + pointerX * 16;
        const cy = h * 0.58 + pointerY * 8;

        ctx.save();
        ctx.globalAlpha = alpha;

        // Subtle miniature stage ground plane
        const bob = Math.sin(t * 2.2) * 8;
        const swing = Math.sin(t * 2.2) * 0.34;
        const armSwing = Math.cos(t * 2.2) * 0.42;

        // 3D wireframe ring behind character
        ctx.save();
        ctx.translate(cx, cy - 26);
        ctx.rotate(t * 0.45);
        ctx.strokeStyle = tint || 'rgba(56, 232, 198, 0.38)';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(0, 0, 74, 24, 0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0, 0, 56, 56, -0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Puppet shadow
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 52, 34 - bob * 0.4, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Legs (ball-and-socket look)
        const drawLimb = (x1, y1, x2, y2, color, width) => {
            ctx.strokeStyle = color;
            ctx.lineWidth = width;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.fillStyle = '#38e8c6';
            ctx.beginPath();
            ctx.arc(x1, y1, 3, 0, Math.PI * 2);
            ctx.fill();
        };

        const bodyY = cy - 10 + bob;
        drawLimb(cx - 10, bodyY + 18, cx - 14 - Math.sin(swing) * 14, cy + 48, '#7a6f8f', 6);
        drawLimb(cx + 10, bodyY + 18, cx + 14 + Math.sin(swing) * 14, cy + 48, '#9a8eb0', 6);

        // Torso (warm clay/felt coat)
        ctx.fillStyle = tint || '#ff6b35';
        ctx.beginPath();
        ctx.roundRect(cx - 18, bodyY - 14, 36, 36, 12);
        ctx.fill();

        // Back arm + glowing lantern
        const handX = cx + 28 + Math.sin(armSwing) * 10;
        const handY = bodyY + 6 + Math.cos(armSwing) * 5;
        drawLimb(cx + 14, bodyY - 6, handX, handY, '#d98a5b', 5);

        // Lantern glow
        const grad = ctx.createRadialGradient(handX, handY + 14, 2, handX, handY + 14, 38);
        grad.addColorStop(0, 'rgba(255, 196, 92, 0.85)');
        grad.addColorStop(0.5, 'rgba(255, 107, 53, 0.28)');
        grad.addColorStop(1, 'rgba(255, 107, 53, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(handX, handY + 14, 38, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.roundRect(handX - 5, handY + 6, 10, 14, 3);
        ctx.fill();

        // Head (sculpted clay sphere with rim light)
        const headGrad = ctx.createRadialGradient(cx - 6, bodyY - 34, 4, cx, bodyY - 28, 22);
        headGrad.addColorStop(0, '#f7d6be');
        headGrad.addColorStop(1, '#c98a6b');
        ctx.fillStyle = headGrad;
        ctx.beginPath();
        ctx.arc(cx, bodyY - 30, 18, 0, Math.PI * 2);
        ctx.fill();

        // Brass goggles
        ctx.fillStyle = '#241e30';
        ctx.strokeStyle = '#ff944d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx - 6, bodyY - 32, 5.5, 0, Math.PI * 2);
        ctx.arc(cx + 6, bodyY - 32, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.restore();
    }

    function renderStage(now) {
        const interval = 1000 / targetFps;
        if (now - lastRender >= interval) {
            const dt = interval / 1000;
            animTime += dt;
            lastRender = now - ((now - lastRender) % interval);
            frameCount++;
            if (frameReadout) {
                frameReadout.textContent = `FRM ${String(frameCount).padStart(4, '0')}`;
            }

            trail.push(animTime);
            if (trail.length > 3) trail.shift();

            const w = canvas.clientWidth;
            const h = canvas.clientHeight;

            // Stage backdrop
            const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
            bgGrad.addColorStop(0, '#12101c');
            bgGrad.addColorStop(1, '#09080d');
            ctx.fillStyle = bgGrad;
            ctx.fillRect(0, 0, w, h);

            // Perspective 3D studio grid floor
            ctx.save();
            ctx.strokeStyle = 'rgba(246, 242, 234, 0.08)';
            ctx.lineWidth = 1;
            const horizon = h * 0.66 + pointerY * 10;
            const vanishX = w * 0.5 + pointerX * 26;
            for (let i = -8; i <= 8; i++) {
                ctx.beginPath();
                ctx.moveTo(vanishX + i * 28, horizon);
                ctx.lineTo(vanishX + i * 95, h);
                ctx.stroke();
            }
            for (let r = 1; r <= 5; r++) {
                const y = horizon + Math.pow(r / 5, 1.55) * (h - horizon);
                ctx.beginPath();
                ctx.moveTo(0, y);
                ctx.lineTo(w, y);
                ctx.stroke();
            }
            ctx.restore();

            // Onion skin previous frames
            if (onionSkin && trail.length > 1) {
                for (let i = 0; i < trail.length - 1; i++) {
                    drawPuppetRig(trail[i], 0.14 + i * 0.08, 'rgba(56, 232, 198, 0.55)');
                }
            }

            // Current frame puppet
            drawPuppetRig(animTime, 1, null);

            // Viewfinder crosshairs
            ctx.strokeStyle = 'rgba(255, 107, 53, 0.25)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(w / 2 - 8, h / 2);
            ctx.lineTo(w / 2 + 8, h / 2);
            ctx.moveTo(w / 2, h / 2 - 8);
            ctx.lineTo(w / 2, h / 2 + 8);
            ctx.stroke();
        }
        requestAnimationFrame(renderStage);
    }

    requestAnimationFrame(renderStage);
}
