// confetti.js
// Small reusable confetti animation helper. Exposes `window.Confetti.fire(options)`.
// Usage:
//   window.Confetti.fire({ target: elementOrSelector, particleCount: 80, duration: 1500, colors: [...] })
(function () {
  function now() { return performance && performance.now ? performance.now() : Date.now(); }

  function createCanvasOver(target) {
    const rect = target instanceof Element ? target.getBoundingClientRect() : null;
    const canvas = document.createElement('canvas');
    canvas.className = 'confetti-canvas';
    canvas.style.position = rect ? 'absolute' : 'fixed';
    canvas.style.pointerEvents = 'none';
    canvas.style.left = rect ? (window.scrollX + rect.left) + 'px' : '0';
    canvas.style.top = rect ? (window.scrollY + rect.top) + 'px' : '0';
    canvas.style.zIndex = String(2147483000);
    canvas.style.width = rect ? rect.width + 'px' : '100%';
    canvas.style.height = rect ? rect.height + 'px' : '100%';
    canvas.width = rect ? Math.max(1, Math.floor(rect.width * devicePixelRatio)) : Math.max(1, Math.floor(window.innerWidth * devicePixelRatio));
    canvas.height = rect ? Math.max(1, Math.floor(rect.height * devicePixelRatio)) : Math.max(1, Math.floor(window.innerHeight * devicePixelRatio));
    // scale for high-DPI
    const ctx = canvas.getContext('2d');
    canvas._ctx = ctx;
    if (devicePixelRatio !== 1) {
      canvas.style.transformOrigin = '0 0';
      canvas.style.transform = 'scale(' + (1 / devicePixelRatio) + ')';
    }
    document.body.appendChild(canvas);
    return { canvas, rect };
  }

  function random(min, max) { return Math.random() * (max - min) + min; }

  function makeParticles(count, area, colors) {
    const particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: random(0, area.w),
        y: random(0, area.h * 0.3),
        size: random(6, 12),
        color: colors[Math.floor(Math.random() * colors.length)],
        wobble: random(0, Math.PI * 2),
        wobbleSpeed: random(0.01, 0.05),
        vx: random(-1.5, 1.5),
        vy: random(2, 5),
        rotation: random(0, 2 * Math.PI),
        drag: 0.99,
        life: 1,
        decay: random(0.005, 0.01)
      });
    }
    return particles;
  }

  function drawParticle(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation + Math.sin(p.wobble) * 0.5);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    ctx.restore();
  }

  function fireRaw(opts) {
    const target = opts.target || null;
    const colors = opts.colors && opts.colors.length ? opts.colors : ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6'];
    const particleCount = opts.particleCount || 80;
    const duration = typeof opts.duration === 'number' ? opts.duration : 1500;

    const { canvas, rect } = createCanvasOver(target || null);
    const ctx = canvas._ctx;
    const area = rect ? { w: rect.width, h: rect.height } : { w: window.innerWidth, h: window.innerHeight };

    const particles = makeParticles(particleCount, area, colors);

    let raf = null;
    const start = now();

    function loop() {
      const t = now();
      const elapsed = t - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const pxRatio = devicePixelRatio || 1;
      ctx.save();
      ctx.scale(pxRatio, pxRatio);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.wobble += p.wobbleSpeed;
        p.x += p.vx;
        p.y += p.vy + Math.sin(p.wobble) * 0.5;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.vy += 0.07; // gravity
        p.rotation += 0.05;
        p.life -= p.decay;
        if (p.y > area.h + 20 || p.x < -50 || p.x > area.w + 50 || p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        drawParticle(ctx, p);
      }
      ctx.restore();
      if ((elapsed < duration && particles.length) || particles.length) {
        raf = requestAnimationFrame(loop);
      } else {
        cleanup();
      }
    }

    function cleanup() {
      if (raf) cancelAnimationFrame(raf);
      try { canvas.parentNode && canvas.parentNode.removeChild(canvas); } catch (e) {}
    }

    raf = requestAnimationFrame(loop);
    // Safeguard: ensure cleanup after duration + buffer
    setTimeout(cleanup, duration + 2000);
  }

  // Public API
  const Confetti = {
    fire(opts = {}) {
      // opts.target: Element or CSS selector; if not provided, covers viewport
      let target = null;
      if (opts.target) {
        if (typeof opts.target === 'string') target = document.querySelector(opts.target);
        else if (opts.target instanceof Element) target = opts.target;
      }
      fireRaw({ target, particleCount: opts.particleCount || 80, duration: opts.duration || 1500, colors: opts.colors });
    }
  };

  window.Confetti = window.Confetti || Confetti;
  // Convenience global shorthand: call `confetti()` or `confetti({...})` anywhere.
  if (!window.confetti) window.confetti = function (opts) { return window.Confetti && window.Confetti.fire ? window.Confetti.fire(opts || {}) : null; };
})();
