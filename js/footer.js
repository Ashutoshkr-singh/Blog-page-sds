// Footer: dotted "sdslabs" wordmark. Dots run from the cursor, turn brand red, then spring home.
(function () {
  const wrap = document.querySelector('.wordmark'); const c = document.getElementById('dots');
  if (!wrap || !c) return;
  const x = c.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = n => getComputedStyle(wrap).getPropertyValue(n).trim();
  let dots = [], dpr = 1, W = 0, H = 0, mouse = { x: -9999, y: -9999 }, visible = false, colors = {};
  const readColors = () => { colors = { dot: css('--line-dark'), hot: css('--brand') }; };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(wrap);

  function build() {
    readColors();
    dpr = Math.min(devicePixelRatio || 1, 2); W = wrap.clientWidth; H = wrap.clientHeight;
    c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const off = document.createElement('canvas'), o = off.getContext('2d');
    off.width = W; off.height = H;
    const gapPx = Math.max(8, Math.round(W / 150));
    let fs = H * 0.98; o.font = `700 ${fs}px "Instrument Sans", sans-serif`;
    const word = 'sdslabs', block = fs * 0.2;
    let tw = o.measureText(word).width + block * 1.4;
    if (tw > W * 0.96) { fs *= (W * 0.96) / tw; o.font = `700 ${fs}px "Instrument Sans", sans-serif`; tw = o.measureText(word).width + fs * 0.28; }
    const x0 = (W - tw) / 2, base = H * 0.78;
    o.fillStyle = '#000'; o.textBaseline = 'alphabetic'; o.fillText(word, x0, base);
    const bw = fs * 0.2, bx = x0 + o.measureText(word).width + fs * 0.06;
    o.fillRect(bx, base - fs * 0.62, bw, fs * 0.62);                        // the logo block
    const img = o.getImageData(0, 0, W, H).data;
    dots = [];
    for (let yy = gapPx / 2; yy < H; yy += gapPx) for (let xx = gapPx / 2; xx < W; xx += gapPx) {
      if (img[(Math.floor(yy) * W + Math.floor(xx)) * 4 + 3] > 128) dots.push({ hx: xx, hy: yy, x: xx, y: yy, vx: 0, vy: 0, heat: 0, block: xx >= bx - 1 });
    }
    dots.r = gapPx * 0.36;
  }
  function frame() {
    if (visible) {
      x.clearRect(0, 0, W, H);
      const R = 110, r = dots.r;
      for (const d of dots) {
        const dx = d.x - mouse.x, dy = d.y - mouse.y, dist = Math.hypot(dx, dy);
        if (dist < R && !reduced) { const f = (1 - dist / R) * 2.4; d.vx += dx / (dist || 1) * f; d.vy += dy / (dist || 1) * f; d.heat = 1; }
        d.vx += (d.hx - d.x) * 0.055; d.vy += (d.hy - d.y) * 0.055;  // spring home
        d.vx *= 0.82; d.vy *= 0.82; d.x += d.vx; d.y += d.vy;
        d.heat *= 0.965;
        x.fillStyle = d.block || d.heat > 0.25 ? colors.hot : colors.dot;
        x.globalAlpha = d.block ? 1 : 0.55 + d.heat * 0.45;
        x.beginPath(); x.arc(d.x, d.y, r * (1 + d.heat * 0.25), 0, Math.PI * 2); x.fill();
      }
      x.globalAlpha = 1;
    }
    requestAnimationFrame(frame);
  }
  wrap.addEventListener('pointermove', e => { const b = c.getBoundingClientRect(); mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; });
  wrap.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  addEventListener('resize', build);
  addEventListener('themechange', readColors);
  document.fonts.ready.then(() => { build(); requestAnimationFrame(frame); });
})();
