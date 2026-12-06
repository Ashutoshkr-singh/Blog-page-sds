// Smooth jumps (contents, ruler names, heading links, Listen following along).
// Curve read from the reference video: a short slow start, a fast middle, a long soft landing.
// Wheel scrolling glides with Lenis (same settings as the home page); jumps use the measured curve.
(function () {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // cubic-bezier(.7, 0, .1, 1)
  const bez = (x1, y1, x2, y2) => {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const X = t => ((ax * t + bx) * t + cx) * t, Y = t => ((ay * t + by) * t + cy) * t, dX = t => (3 * ax * t + 2 * bx) * t + cx;
    return x => { let t = x; for (let i = 0; i < 6; i++) { const d = dX(t); if (Math.abs(d) < 1e-6) break; t -= (X(t) - x) / d; } return Y(Math.min(1, Math.max(0, t))); };
  };
  const ease = bez(.7, 0, .1, 1);
  let lenis = null;
  if (window.Lenis && !reduced) {
    lenis = window.sdsLenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    const loop = t => { lenis.raf(t); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  let raf = 0;
  const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  window.sdsScrollTo = function (y) {
    stop();
    const from = scrollY, to = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight)), dist = to - from;
    if (reduced || Math.abs(dist) < 2) { scrollTo(0, to); return; }
    const dur = Math.min(1100, 520 + Math.abs(dist) * 0.1), t0 = performance.now();
    if (lenis) { lenis.scrollTo(to, { duration: dur / 1000, easing: ease }); return; }
    const step = now => {
      const k = Math.min(1, (now - t0) / dur);
      scrollTo(0, from + dist * ease(k));
      raf = k < 1 ? requestAnimationFrame(step) : 0;
    };
    raf = requestAnimationFrame(step);
  };
  ['wheel', 'touchstart', 'keydown'].forEach(t => addEventListener(t, stop, { passive: true }));
})();
