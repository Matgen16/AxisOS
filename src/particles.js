/* AXIS OS — Particles */
(function () {
  const canvas = document.getElementById('bgCanvas');
  const ctx = canvas.getContext('2d');
  let W, H, particles = [];
  const COUNT = 55;

  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }

  function getAccentRgb() {
    const hex = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#1ec8c8';
    const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
    return `${r},${g},${b}`;
  }

  function makeParticle() {
    return { x: Math.random()*W, y: Math.random()*H, r: Math.random()*1.4+0.4,
             vx: (Math.random()-0.5)*0.18, vy: (Math.random()-0.5)*0.18,
             alpha: Math.random()*0.35+0.05, pulse: Math.random()*Math.PI*2 };
  }

  function init() { particles = Array.from({length:COUNT}, makeParticle); }

  function draw() {
    requestAnimationFrame(draw);
    ctx.clearRect(0,0,W,H);
    const rgb = getAccentRgb();
    for (const p of particles) {
      p.x += p.vx; p.y += p.vy; p.pulse += 0.008;
      if (p.x < -10) p.x = W+10; if (p.x > W+10) p.x = -10;
      if (p.y < -10) p.y = H+10; if (p.y > H+10) p.y = -10;
      const a = p.alpha * (0.7 + 0.3*Math.sin(p.pulse));
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fillStyle = `rgba(${rgb},${a})`; ctx.fill();
    }
  }

  resize(); init(); draw();
  window.addEventListener('resize', resize);
})();
