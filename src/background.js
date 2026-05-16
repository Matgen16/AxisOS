/* ============================================
   AXIS OS — Animated Background Engine
   Drifting aurora orbs, canvas-based.
   Each tab has its own color palette.
   ============================================ */

window.AxisBackground = (() => {

  const canvas = document.getElementById('bgCanvas');
  const ctx    = canvas.getContext('2d');

  // ── Tab color palettes ───────────────────────
  // Each tab gets 3 orb colors [primary, secondary, tertiary]
  const PALETTES = {
    home:     ['#1ec8c8', '#0e6e8c', '#0a3a4a'],
    youtube:  ['#cc2200', '#8c1a0e', '#3a0a06'],
    steam:    ['#1a8fff', '#0e4a8c', '#06213a'],
    apps:     ['#9b5de5', '#5a1a8c', '#2a063a'],
    settings: ['#1ec8c8', '#0e6e8c', '#0a3a4a'],
  };

  // Current active palette (rgb arrays for smooth interpolation)
  let activePalette = hexesToRgb(PALETTES.home);
  let targetPalette = hexesToRgb(PALETTES.home);
  let paletteT = 1; // 0..1 interpolation progress

  // ── Orbs ────────────────────────────────────
  // Each orb drifts slowly, breathes (pulses radius), stays within bounds
  const NUM_ORBS = 5;
  const orbs = [];

  function initOrbs() {
    for (let i = 0; i < NUM_ORBS; i++) {
      orbs.push(makeOrb(i));
    }
  }

  function makeOrb(i) {
    const w = canvas.width, h = canvas.height;
    return {
      x:   Math.random() * w,
      y:   Math.random() * h,
      // target position it drifts toward
      tx:  Math.random() * w,
      ty:  Math.random() * h,
      // base radius as fraction of screen
      r:   (0.18 + Math.random() * 0.22) * Math.min(w, h),
      // breathing phase offset
      phase: Math.random() * Math.PI * 2,
      // drift speed (pixels per frame)
      speed: 0.18 + Math.random() * 0.22,
      // which palette slot this orb uses
      colorIdx: i % 3,
      // opacity
      alpha: 0.13 + Math.random() * 0.1,
    };
  }

  function updateOrb(orb) {
    const w = canvas.width, h = canvas.height;
    // Drift toward target
    const dx = orb.tx - orb.x;
    const dy = orb.ty - orb.y;
    const dist = Math.sqrt(dx*dx + dy*dy);

    if (dist < 2) {
      // Pick new target
      orb.tx = w * 0.1 + Math.random() * w * 0.8;
      orb.ty = h * 0.1 + Math.random() * h * 0.8;
    } else {
      orb.x += (dx / dist) * orb.speed;
      orb.y += (dy / dist) * orb.speed;
    }

    // Breathing
    orb.phase += 0.004;
  }

  function drawOrb(orb, palette) {
    const breathe = 1 + Math.sin(orb.phase) * 0.12;
    const r = orb.r * breathe;
    const col = palette[orb.colorIdx];

    const grad = ctx.createRadialGradient(orb.x, orb.y, 0, orb.x, orb.y, r);
    grad.addColorStop(0,   `rgba(${col.r},${col.g},${col.b},${orb.alpha})`);
    grad.addColorStop(0.5, `rgba(${col.r},${col.g},${col.b},${orb.alpha * 0.4})`);
    grad.addColorStop(1,   `rgba(${col.r},${col.g},${col.b},0)`);

    ctx.beginPath();
    ctx.arc(orb.x, orb.y, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
  }

  // ── Particles (tiny floating dots) ──────────
  const NUM_PARTICLES = 38;
  const particles = [];

  function initParticles() {
    for (let i = 0; i < NUM_PARTICLES; i++) {
      particles.push(makeParticle());
    }
  }

  function makeParticle() {
    return {
      x:     Math.random() * canvas.width,
      y:     Math.random() * canvas.height,
      vx:    (Math.random() - 0.5) * 0.22,
      vy:    -0.08 - Math.random() * 0.18,  // slowly float upward
      r:     0.6 + Math.random() * 1.2,
      alpha: 0.08 + Math.random() * 0.18,
      life:  Math.random(),  // 0..1, respawn when it hits 1
    };
  }

  function updateParticle(p) {
    p.x  += p.vx;
    p.y  += p.vy;
    p.life += 0.0012 + Math.random() * 0.0006;

    if (p.life >= 1 || p.y < -10 || p.x < -10 || p.x > canvas.width + 10) {
      // Respawn from bottom
      p.x    = Math.random() * canvas.width;
      p.y    = canvas.height + 5;
      p.vx   = (Math.random() - 0.5) * 0.22;
      p.vy   = -0.08 - Math.random() * 0.18;
      p.life = 0;
    }
  }

  function drawParticle(p, palette) {
    // Fade in/out over lifetime
    const fade = Math.sin(p.life * Math.PI);
    const col  = palette[0];
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${col.r},${col.g},${col.b},${p.alpha * fade})`;
    ctx.fill();
  }

  // ── Palette interpolation ────────────────────
  function hexesToRgb(hexArr) {
    return hexArr.map(h => {
      const n = parseInt(h.replace('#',''), 16);
      return { r: (n>>16)&255, g: (n>>8)&255, b: n&255 };
    });
  }

  function lerpPalette(a, b, t) {
    return a.map((ca, i) => ({
      r: Math.round(ca.r + (b[i].r - ca.r) * t),
      g: Math.round(ca.g + (b[i].g - ca.g) * t),
      b: Math.round(ca.b + (b[i].b - ca.b) * t),
    }));
  }

  // ── Resize handling ──────────────────────────
  function resize() {
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    // Re-scatter orbs within new bounds
    orbs.forEach(o => {
      o.tx = canvas.width  * 0.1 + Math.random() * canvas.width  * 0.8;
      o.ty = canvas.height * 0.1 + Math.random() * canvas.height * 0.8;
    });
  }

  // ── Main render loop ─────────────────────────
  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);

    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Advance palette interpolation
    if (paletteT < 1) {
      paletteT = Math.min(1, paletteT + 0.008);
    }
    const palette = lerpPalette(activePalette, targetPalette, paletteT);

    // Draw orbs
    orbs.forEach(orb => {
      updateOrb(orb);
      drawOrb(orb, palette);
    });

    // Draw particles
    particles.forEach(p => {
      updateParticle(p);
      drawParticle(p, palette);
    });
  }

  // ── Public API ───────────────────────────────
  function setTab(tabId) {
    const raw = PALETTES[tabId] || PALETTES.home;
    // Update target; snap active if first call
    if (paletteT >= 1) activePalette = lerpPalette(activePalette, targetPalette, 1);
    activePalette = lerpPalette(activePalette, targetPalette, paletteT);
    targetPalette = hexesToRgb(raw);
    paletteT = 0;
  }

  // Also react to the user's chosen accent theme
  function setTheme(themeAccents) {
    // themeAccents: [primary, mid, dark] hex strings
    targetPalette = hexesToRgb(themeAccents);
    activePalette = lerpPalette(activePalette, targetPalette, paletteT);
    paletteT = 0;
  }

  function init() {
    resize();
    initOrbs();
    initParticles();
    requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
  }

  return { init, setTab, setTheme };
})();
