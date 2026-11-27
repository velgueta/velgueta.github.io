/* Homepage hero: fiber-optic cables carrying light pulses; a seismic
   wavefront periodically sweeps through and strains the fibers (DAS). */
(function () {
  const canvas = document.querySelector('.hero-fibers');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const hero = canvas.parentElement;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, dpr = 1, fibers = [], quakes = [], nextQuake = 1.2, last = 0, running = true;

  const rand = (a, b) => a + Math.random() * (b - a);

  function build() {
    const n = W < 600 ? 4 : 6;
    fibers = Array.from({ length: n }, (_, i) => {
      const base = 0.18 + (0.72 * (i + 0.5)) / n;
      return {
        base,
        a1: rand(0.03, 0.08), k1: rand(1.2, 2.6), p1: rand(0, 6.28), s1: rand(0.04, 0.12),
        a2: rand(0.01, 0.03), k2: rand(4, 7), p2: rand(0, 6.28), s2: rand(0.1, 0.25),
        width: rand(0.9, 1.6),
        photons: Array.from({ length: Math.round(rand(2, 3)) }, () => ({
          x: Math.random(), v: rand(0.07, 0.16), back: Math.random() < 0.25,
        })),
      };
    });
  }

  function resize() {
    const r = hero.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    build();
  }

  // Ricker-like wavelet: displacement as a function of distance behind the front.
  const wavelet = u => (1 - 2 * u * u) * Math.exp(-u * u);

  function displacement(x, y) {
    let d = 0;
    for (const q of quakes) {
      const dist = Math.hypot(x - q.x, y - q.y);
      const u = (dist - q.r) / q.w;
      if (u > -3 && u < 3) d += q.amp * q.fade * wavelet(u);
    }
    return d;
  }

  function fiberPoints(f, t) {
    const pts = [], step = W < 600 ? 8 : 6;
    for (let x = -10; x <= W + 10; x += step) {
      const nx = x / W;
      let y = H * (f.base
        + f.a1 * Math.sin(f.k1 * nx * 6.28 + f.p1 + t * f.s1)
        + f.a2 * Math.sin(f.k2 * nx * 6.28 + f.p2 + t * f.s2));
      const d = displacement(x, y);
      pts.push([x, y + d, Math.abs(d)]);
    }
    return pts;
  }

  function stroke(pts, color, width) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }

  function at(pts, s) {
    const i = Math.max(0, Math.min(pts.length - 2, Math.floor(s * (pts.length - 1))));
    const f = s * (pts.length - 1) - i;
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
  }

  function frame(now) {
    if (!running) return;
    const t = now / 1000, dt = Math.min(0.05, last ? t - last : 0);
    last = t;

    // Spawn and advance seismic wavefronts from below the hero.
    nextQuake -= dt;
    if (nextQuake <= 0 && !still) {
      quakes.push({ x: rand(0.1, 0.9) * W, y: H * rand(1.15, 1.6), r: 0, v: Math.max(W, 700) * 0.32,
        w: rand(22, 34), amp: rand(7, 12), fade: 1 });
      nextQuake = rand(4.5, 7.5);
    }
    for (const q of quakes) {
      q.r += q.v * dt;
      q.fade = Math.max(0, 1 - q.r / (Math.hypot(W, H) * 1.6));
    }
    quakes = quakes.filter(q => q.fade > 0.02);

    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';

    // Faint wavefront rings so the source of the shaking reads.
    for (const q of quakes) {
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.max(1, q.r), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 200, 120, ${0.10 * q.fade})`;
      ctx.lineWidth = q.w * 0.9;
      ctx.stroke();
    }

    for (const f of fibers) {
      const pts = fiberPoints(f, still ? 0 : t);
      stroke(pts, 'rgba(62, 230, 255, 0.07)', 7);           // glow
      stroke(pts, 'rgba(150, 230, 255, 0.32)', f.width);   // core

      // Strained segments light up warm, like a DAS strain-rate record.
      for (let i = 1; i < pts.length; i++) {
        const s = Math.min(1, pts[i][2] / 8);
        if (s < 0.08) continue;
        ctx.beginPath();
        ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
        ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.strokeStyle = `rgba(255, ${Math.round(210 - 90 * s)}, ${Math.round(120 - 40 * s)}, ${0.25 + 0.65 * s})`;
        ctx.lineWidth = f.width + 2 * s;
        ctx.stroke();
      }

      // Photons: a bright head with a fading tail along the fiber.
      for (const p of f.photons) {
        if (!still) {
          p.x += (p.back ? -1 : 1) * p.v * dt;
          if (p.x > 1.08) p.x = -0.08;
          if (p.x < -0.08) p.x = 1.08;
        }
        const tail = 0.07;
        for (let k = 0; k < 14; k++) {
          const s = p.x - (p.back ? -1 : 1) * tail * (k / 14);
          if (s < 0 || s > 1) continue;
          const [x, y] = at(pts, s);
          ctx.beginPath();
          ctx.arc(x, y, 1.8 * (1 - k / 14) + 0.4, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(200, 245, 255, ${0.55 * (1 - k / 14)})`;
          ctx.fill();
        }
        if (p.x >= 0 && p.x <= 1) {
          const [x, y] = at(pts, p.x);
          const g = ctx.createRadialGradient(x, y, 0, x, y, 12);
          g.addColorStop(0, 'rgba(235, 255, 255, 0.95)');
          g.addColorStop(0.25, 'rgba(120, 235, 255, 0.45)');
          g.addColorStop(1, 'rgba(62, 230, 255, 0)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    if (!still) requestAnimationFrame(frame);
  }

  const ro = new ResizeObserver(() => { resize(); if (still) frame(0); });
  ro.observe(hero);
  // Pause when the hero scrolls out of view.
  const io = new IntersectionObserver(([e]) => {
    const was = running;
    running = e.isIntersecting;
    if (running && !was && !still) { last = 0; requestAnimationFrame(frame); }
  });
  io.observe(hero);
  resize();
  requestAnimationFrame(frame);
})();
