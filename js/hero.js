// Hero: ASCII waves (canvas) + falling, pushable code keycaps (Matter.js). Colours read from role tokens.
(function () {
  const hero = document.getElementById('hero');
  if (!hero) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = n => getComputedStyle(hero).getPropertyValue(n).trim();
  let colors = {};
  const readColors = () => { colors = { faint: css('--text-faint'), main: css('--text-main'), brand: css('--brand'), bg: css('--bg-page'), line: css('--line-dark'), link: css('--link'), onBtn: css('--text-on-button'), shadow: css('--bg-dim') }; };
  readColors();
  const mouse = { x: -9999, y: -9999, inside: false };
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(hero);

  /* ---------- ASCII waves ---------- */
  const ac = document.getElementById('ascii'), ax = ac.getContext('2d');
  const CHARS = ' .·:-=+*#%@';
  const CELL = 14;
  let cols = 0, rows = 0, dpr = 1;
  function sizeAscii() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    ac.width = hero.clientWidth * dpr; ac.height = hero.clientHeight * dpr;
    cols = Math.ceil(hero.clientWidth / CELL); rows = Math.ceil(hero.clientHeight / CELL);
    ax.setTransform(dpr, 0, 0, dpr, 0, 0);
    ax.font = '500 11px "JetBrains Mono", monospace'; ax.textAlign = 'center'; ax.textBaseline = 'middle';
  }
  function drawAscii(t) {
    ax.clearRect(0, 0, ac.width, ac.height);
    for (let j = 0; j < rows; j++) {
      const y = j * CELL + CELL / 2, fy = j / rows;
      for (let i = 0; i < cols; i++) {
        const x = i * CELL + CELL / 2;
        let v = Math.sin(i * 0.11 + t * 0.7 + Math.sin(j * 0.07 + t * 0.3) * 2.2) * 0.5
              + Math.sin((i + j) * 0.045 - t * 0.5) * 0.35
              + Math.cos(j * 0.16 - t * 0.9 + i * 0.02) * 0.25;
        v = (v + 1.1) / 2.2;
        v *= 0.35 + fy * 0.75;                       // denser towards the bottom
        const dx = x - mouse.x, dy = y - mouse.y, d = Math.hypot(dx, dy);
        let hot = 0;
        if (d < 180) { hot = (1 - d / 180); v += hot * 0.55 * (0.6 + 0.4 * Math.sin(d * 0.08 - t * 5)); }
        if (v < 0.18) continue;
        const ch = CHARS[Math.min(CHARS.length - 1, Math.floor(v * CHARS.length))];
        ax.globalAlpha = Math.min(0.85, 0.12 + v * 0.45 + hot * 0.4);
        ax.fillStyle = hot > 0.45 ? colors.brand : colors.faint;
        ax.fillText(ch, x, y);
      }
    }
    ax.globalAlpha = 1;
  }

  /* ---------- Physics keycaps ---------- */
  const pc = document.getElementById('physics'), px = pc.getContext('2d');
  const M = window.Matter;
  const GLYPHS = ['{ }', '</>', '#', ';', '@', '>_', '*', '( )', '[ ]', '=>', '//', '&&', '~', '$', '!=', '++', '01'];
  let engine, walls = [], keys = [], mc = null, made = 0;
  const MAX = 46;
  function keyStyle(k) {
    const pal = [[colors.brand, colors.onBtn], [colors.main, colors.bg], [colors.line, colors.main], [colors.link, colors.bg]];
    return pal[k % pal.length];
  }
  function sizePhysics() {
    pc.width = hero.clientWidth * dpr; pc.height = hero.clientHeight * dpr;
    px.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!engine) return;
    walls.forEach(w => M.Composite.remove(engine.world, w));
    const W = hero.clientWidth, t = 200, H = hero.clientHeight - 6;          // the floor is the real bottom of the hero
    walls = [M.Bodies.rectangle(W / 2, H + t / 2, W * 3, t, { isStatic: true }),
             M.Bodies.rectangle(-t / 2, H / 2, t, H * 4, { isStatic: true }),
             M.Bodies.rectangle(W + t / 2, H / 2, t, H * 4, { isStatic: true })];
    M.Composite.add(engine.world, walls);
  }
  function addKey(x, y) {
    const g = GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    const s = 0.8 + Math.random() * 0.55;
    const h = 52 * s, w = Math.max(52, g.length * 20 + 26) * s;
    const round = g.length === 1 && Math.random() < 0.5;
    const body = round ? M.Bodies.circle(x, y, h / 2 + 2, { restitution: 0.35, friction: 0.3, frictionAir: 0.012, density: 0.002 })
                       : M.Bodies.rectangle(x, y, w, h, { chamfer: { radius: 12 * s }, restitution: 0.3, friction: 0.35, frictionAir: 0.012, density: 0.002 });
    M.Body.setAngle(body, (Math.random() - 0.5) * 1.2);
    M.Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.12);
    body.plugin = { g, w: round ? h + 4 : w, h: round ? h + 4 : h, round, k: made++, s };
    keys.push(body); M.Composite.add(engine.world, body);
    if (keys.length > MAX) { const old = keys.shift(); M.Composite.remove(engine.world, old); }
  }
  function drawKeys() {
    px.clearRect(0, 0, pc.width, pc.height);
    for (const b of keys) {
      const { g, w, h, round, k, s } = b.plugin, [fill, ink] = keyStyle(k);
      px.save(); px.translate(b.position.x, b.position.y); px.rotate(b.angle);
      // depth (keycap side)
      px.globalAlpha = 0.28; px.fillStyle = colors.shadow; roundRect(-w / 2, -h / 2 + 5, w, h, round ? h / 2 : 12 * s); px.fill(); px.globalAlpha = 1;
      px.fillStyle = fill; roundRect(-w / 2, -h / 2, w, h, round ? h / 2 : 12 * s); px.fill();
      px.fillStyle = ink; px.font = `500 ${Math.round(20 * s)}px "JetBrains Mono", monospace`; px.textAlign = 'center'; px.textBaseline = 'middle';
      px.fillText(g, 0, 1);
      px.restore();
    }
  }
  /* The post cards that overlap the hero are solid: keys land on them. As you scroll and the cards drop
     below the hero, their tops move away and the keys fall on down to the floor, under plain gravity. */
  let blocks = [];
  function syncCards() {
    const hr = hero.getBoundingClientRect(), cards = [...document.querySelectorAll('#grid > .card')]
      .map(c => c.getBoundingClientRect()).filter(r => r.top < hr.bottom && r.width > 0);
    if (cards.length !== blocks.length) {
      blocks.forEach(b => M.Composite.remove(engine.world, b));
      blocks = cards.map(r => M.Bodies.rectangle(0, 0, r.width, r.height, { isStatic: true, friction: 0.5, chamfer: { radius: 16 } }));
      blocks.forEach(b => { b.plugin = { w: 0, h: 0 }; }); M.Composite.add(engine.world, blocks);
    }
    cards.forEach((r, i) => {
      const b = blocks[i];
      if (Math.abs(b.plugin.w - r.width) > 1 || Math.abs(b.plugin.h - r.height) > 1) {     // size changed (resize): rebuild this one
        M.Composite.remove(engine.world, b);
        blocks[i] = M.Bodies.rectangle(0, 0, r.width, r.height, { isStatic: true, friction: 0.5, chamfer: { radius: 16 } });
        blocks[i].plugin = { w: r.width, h: r.height }; M.Composite.add(engine.world, blocks[i]);
      }
      const x = r.left - hr.left + r.width / 2, y = r.top - hr.top + r.height / 2, p = blocks[i].position;
      if (Math.abs(p.x - x) > 0.5 || Math.abs(p.y - y) > 3) M.Body.setPosition(blocks[i], { x, y });
    });
  }
  function roundRect(x, y, w, h, r) { px.beginPath(); px.moveTo(x + r, y); px.arcTo(x + w, y, x + w, y + h, r); px.arcTo(x + w, y + h, x, y + h, r); px.arcTo(x, y + h, x, y, r); px.arcTo(x, y, x + w, y, r); px.closePath(); }
  function repel() {
    if (!mouse.inside) return;
    for (const b of keys) {
      const dx = b.position.x - mouse.x, dy = b.position.y - mouse.y, d = Math.hypot(dx, dy);
      if (d < 150 && d > 1) { const f = 0.0035 * b.mass * (1 - d / 150); M.Body.applyForce(b, b.position, { x: dx / d * f, y: dy / d * f - f * 0.4 }); }
    }
  }

  function setup() {
    sizeAscii();
    if (M && !reduced) {
      engine = M.Engine.create({ gravity: { y: 1 } });
      sizePhysics();
      const W = hero.clientWidth;
      for (let i = 0; i < 30; i++) setTimeout(() => addKey(60 + Math.random() * (W - 120), -80 - Math.random() * 200), 300 + i * 140);
      const mm = M.Mouse.create(pc); mm.pixelRatio = dpr;
      mm.element.removeEventListener('wheel', mm.mousewheel); mm.element.removeEventListener('mousewheel', mm.mousewheel); mm.element.removeEventListener('DOMMouseScroll', mm.mousewheel);
      mm.element.removeEventListener('touchstart', mm.mousedown); mm.element.removeEventListener('touchmove', mm.mousemove); mm.element.removeEventListener('touchend', mm.mouseup);
      mc = M.MouseConstraint.create(engine, { mouse: mm, constraint: { stiffness: 0.18, render: { visible: false } } });
      M.Composite.add(engine.world, mc);
      pc.addEventListener('click', e => { if (mc.body) return; const r = pc.getBoundingClientRect(); for (let i = 0; i < 3; i++) addKey(e.clientX - r.left + (i - 1) * 30, e.clientY - r.top - 20); });
    }
  }
  hero.addEventListener('pointermove', e => { const r = hero.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.inside = true; });
  hero.addEventListener('pointerleave', () => { mouse.inside = false; mouse.x = mouse.y = -9999; pc.classList.remove('is-grab'); });
  pc.addEventListener('pointermove', () => { if (!engine) return; const over = M.Query.point(keys, { x: mouse.x, y: mouse.y }).length > 0; pc.classList.toggle('is-grab', over && !(mc && mc.body)); pc.classList.toggle('is-grabbing', !!(mc && mc.body)); });
  addEventListener('resize', () => { sizeAscii(); sizePhysics(); });
  addEventListener('themechange', readColors);

  let last = performance.now(), acc = 0;
  function loop(now) {
    const dt = Math.min(32, now - last); last = now;
    if (visible) {
      acc += dt;
      if (acc > 33) { drawAscii(now / 1000); acc = 0; }             // waves at ~30fps
      if (engine) { syncCards(); repel(); M.Engine.update(engine, dt); drawKeys(); }
    }
    requestAnimationFrame(loop);
  }
  document.fonts.ready.then(() => { setup(); if (reduced) drawAscii(0); else requestAnimationFrame(loop); });
})();
