// 3D pictures for the post cards: a small looping scene that shows the idea of the post.
// Today each topic has a hand-made scene; later the content tool can give a post its own scene
// (post.scene = one of the names below, or a generated model once that exists).
//
// One WebGL renderer draws every card in turn and copies the frame into that card's own canvas,
// so the page never holds more than one WebGL context. Only cards on screen are drawn.
// Colours are read from the design tokens (light and dark), so the scenes follow the theme.
(function () {
  const T = window.THREE;
  if (!T) return;
  let R;
  try {
    R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    if (!R.getContext()) throw 0;
  } catch (e) { return; }                       // no WebGL: cards keep their flat illustration
  R.setClearColor(0x000000, 0);
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(devicePixelRatio || 1, 1.5);

  /* ---------- colours from the tokens ---------- */
  const probe = document.createElement('i'); probe.style.display = 'none'; document.body.appendChild(probe);
  const tok = v => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
  const TOPIC = {                               // accent pair per topic (same roles as the flat art)
    'Engineering': ['--note', '--brand'], 'Backend': ['--note', '--chart'], 'DevOps': ['--chart', '--note'],
    'Design': ['--brand', '--careful'], 'Machine learning': ['--good', '--note'], 'Events': ['--careful', '--brand'],
    'Open source': ['--topic-text', '--brand']
  };
  const SCENE_OF = { 'Engineering': 'pipeline', 'DevOps': 'pipeline', 'Backend': 'tree', 'Design': 'scale',
    'Machine learning': 'points', 'Events': 'servers', 'Open source': 'graph' };
  function palette(post) {
    const [a, b] = TOPIC[post.topics[0]] || TOPIC.Engineering;
    const dark = document.documentElement.dataset.theme === 'dark';   // dark: lift the objects one step so they read against the stage
    return { face: tok(dark ? '--bg-hover' : '--bg-box'), base: tok(dark ? '--line' : '--bg-hover'), line: tok('--line'), ink: tok('--text-faint'), a: tok(a), b: tok(b) };
  }

  /* ---------- small helpers ---------- */
  const rng = seed => { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };
  const clamp = v => Math.max(0, Math.min(1, v));
  const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const easeOut = v => 1 - Math.pow(1 - clamp(v), 3);
  // a box with soft rounded edges (like the reference renders)
  const geoCache = new Map();
  function rbox(w, h, d, r) {
    const key = [w, h, d, r].join(); if (geoCache.has(key)) return geoCache.get(key);
    r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
    const s = new T.Shape(), x = -(w / 2 - r), y = -(d / 2 - r), W = w - 2 * r, D = d - 2 * r, c = Math.min(r, W / 2, D / 2) * 0.6;
    s.moveTo(x + c, y); s.lineTo(x + W - c, y); s.quadraticCurveTo(x + W, y, x + W, y + c); s.lineTo(x + W, y + D - c);
    s.quadraticCurveTo(x + W, y + D, x + W - c, y + D); s.lineTo(x + c, y + D); s.quadraticCurveTo(x, y + D, x, y + D - c);
    s.lineTo(x, y + c); s.quadraticCurveTo(x, y, x + c, y);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(0.001, h - 2 * r), bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelSegments: 3, curveSegments: 4 });
    g.rotateX(-Math.PI / 2); g.center(); geoCache.set(key, g); return g;
  }
  const sphere = new T.SphereGeometry(1, 20, 14), stick = new T.CylinderGeometry(1, 1, 1, 8);
  const mat = col => new T.MeshStandardMaterial({ color: new T.Color(col), roughness: 0.55, metalness: 0.04 });
  function mesh(geo, m, shadow = true) { const o = new T.Mesh(geo, m); o.castShadow = shadow; o.receiveShadow = true; return o; }
  // a thin rod between two points
  function rod(o, a, b, r) {
    const d = new T.Vector3().subVectors(b, a), len = d.length();
    o.position.copy(a).addScaledVector(d, 0.5); o.scale.set(r, len, r);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  }

  /* ---------- the scenes ----------
     Each returns a group and update(t, k): t = seconds, k = 0..1 through the loop. */
  const SCENES = {
    // CI pipeline: jobs ride three lanes through a cache gate, and come out the other side faster
    pipeline(C, r) {
      const g = new T.Group(), jobs = [], M = { face: mat(C.face), base: mat(C.base), a: mat(C.a), b: mat(C.b) };
      [-1.15, 0, 1.15].forEach(z => { const lane = mesh(rbox(7.6, 0.14, 0.86, 0.06), M.base, false); lane.position.set(0, 0.07, z); g.add(lane); });
      const postGeo = rbox(0.22, 1.5, 0.22, 0.08);
      [-1.75, 1.75].forEach(z => { const p = mesh(postGeo, M.a); p.position.set(0.2, 0.75, z); g.add(p); });
      const bar = mesh(rbox(0.3, 0.22, 3.8, 0.08), M.a); bar.position.set(0.2, 1.55, 0); g.add(bar);
      for (let l = 0; l < 3; l++) for (let j = 0; j < 3; j++) {
        const m = mesh(rbox(0.62, 0.46, 0.58, 0.1), (l + j) % 3 === 0 ? M.b : M.face);
        g.add(m); jobs.push({ m, lane: l, off: j / 3 + r() * 0.12, speed: 0.9 + r() * 0.25 });
      }
      return { group: g, update(t) {
        jobs.forEach(o => {
          const u = ((t * 0.11 * o.speed + o.off) % 1 + 1) % 1;
          // slow before the gate, quick after it (the cache did its job)
          const x = -3.6 + 7.2 * (u < 0.55 ? u / 0.55 * 0.5 : 0.5 + (u - 0.55) / 0.45 * 0.5);
          const pop = smooth(u / 0.08) * smooth((1 - u) / 0.08), hop = Math.exp(-Math.pow((x - 0.2) * 2.2, 2)) * 0.35;
          o.m.position.set(x, 0.14 + 0.23 * pop + hop, -1.15 + o.lane * 1.15);
          o.m.scale.setScalar(Math.max(0.001, pop)); o.m.rotation.z = -hop * 0.6;
        });
      } };
    },
    // embeddings: scattered words drift into clusters of meaning, then loosen again
    points(C, r) {
      const g = new T.Group(), dots = [], cols = [mat(C.a), mat(C.b), mat(C.ink)];
      const centers = [new T.Vector3(-1.4, 1.1, -0.4), new T.Vector3(1.3, 0.8, -0.9), new T.Vector3(0.1, 1.5, 1.1)];
      const axis = mat(C.line);
      [[new T.Vector3(-2.6, 0.02, 0), new T.Vector3(2.6, 0.02, 0)], [new T.Vector3(0, 0.02, -2), new T.Vector3(0, 0.02, 2)], [new T.Vector3(0, 0, 0), new T.Vector3(0, 2.8, 0)]]
        .forEach(([a, b]) => { const s = mesh(stick, axis, false); rod(s, a, b, 0.025); g.add(s); });
      for (let i = 0; i < 48; i++) {
        const c = i % 3, m = mesh(sphere, cols[c]); m.scale.setScalar(0.11 + r() * 0.05);
        const from = new T.Vector3((r() - 0.5) * 4.6, 0.3 + r() * 2.2, (r() - 0.5) * 3.4);
        const to = centers[c].clone().add(new T.Vector3((r() - 0.5) * 0.9, (r() - 0.5) * 0.7, (r() - 0.5) * 0.9));
        g.add(m); dots.push({ m, from, to, lag: r() * 0.15 });
      }
      return { group: g, update(t, k) {
        g.rotation.y = Math.sin(t * 0.25) * 0.5;
        dots.forEach(d => {
          const s = smooth((k - 0.1 - d.lag) / 0.3) * (1 - smooth((k - 0.75 - d.lag * 0.5) / 0.2));
          d.m.position.lerpVectors(d.from, d.to, s); d.m.position.y += Math.sin(t * 1.3 + d.lag * 40) * 0.04;
        });
      } };
    },
    // type scale: a staircase of sizes; each step lifts in turn, like reading down the scale
    scale(C, r) {
      const g = new T.Group(), steps = [], M = { face: mat(C.face), a: mat(C.a), base: mat(C.base) };
      const plate = mesh(rbox(6.4, 0.12, 2.6, 0.06), M.base, false); plate.position.y = 0.06; g.add(plate);
      let x = -2.7;
      for (let i = 0; i < 6; i++) {
        const w = 0.42 * Math.pow(1.25, i), h = 0.3 + 0.24 * i, m = mesh(rbox(w, h, 1.2, 0.08), M.face);
        m.position.set(x + w / 2, 0.12 + h / 2, 0); x += w + 0.14; g.add(m); steps.push({ m, h, i });
      }
      return { group: g, update(t, k) {
        steps.forEach(s => {
          const lift = Math.sin(clamp((k * 7.5 - s.i * 0.9) / 1.6) * Math.PI);
          s.m.position.y = 0.12 + s.h / 2 + lift * 0.35; s.m.material = lift > 0.5 ? M.a : M.face;
        });
      } };
    },
    // event infrastructure: a rack under load; the bars breathe, one server runs hot and recovers
    servers(C, r) {
      const g = new T.Group(), bars = [], units = [], M = { face: mat(C.face), base: mat(C.base), a: mat(C.a), b: mat(C.b) };
      for (let i = 0; i < 4; i++) {
        const u = mesh(rbox(3.2, 0.5, 1.6, 0.1), M.face); u.position.set(0, 0.3 + i * 0.6, 0); g.add(u); units.push(u);
        const bar = mesh(rbox(1, 0.14, 0.08, 0.03), M.a, false); bar.position.set(-0.7, 0.3 + i * 0.6, 0.82); g.add(bar);
        const led = mesh(sphere, M.base, false); led.scale.setScalar(0.07); led.position.set(1.25, 0.3 + i * 0.6, 0.82); g.add(led);
        bars.push({ bar, led, ph: r() * 6, i });
      }
      return { group: g, update(t, k) {
        const hot = Math.floor(k * 4) % 4, heat = Math.sin(clamp((k * 4) % 1) * Math.PI);
        bars.forEach(o => {
          const load = 0.35 + 0.3 * Math.sin(t * 1.7 + o.ph) * 0.5 + 0.3 + (o.i === hot ? heat * 0.4 : 0);
          o.bar.scale.x = Math.max(0.05, Math.min(1.25, load)); o.bar.position.x = -1.2 + 0.5 * o.bar.scale.x;
          o.bar.material = o.i === hot && heat > 0.6 ? M.b : M.a;
          o.led.material = o.i === hot && heat > 0.6 ? M.b : M.base;
        });
      } };
    },
    // open source: contributors orbit a project; a new one drops in and links up
    graph(C, r) {
      const g = new T.Group(), nodes = [], links = [], M = { face: mat(C.face), a: mat(C.a), b: mat(C.b), line: mat(C.line) };
      const hub = mesh(sphere, M.a); hub.scale.setScalar(0.42); hub.position.set(0, 1.2, 0); g.add(hub);
      for (let i = 0; i < 7; i++) {
        const m = mesh(sphere, i === 6 ? M.b : M.face); m.scale.setScalar(0.2 + r() * 0.08); g.add(m);
        const l = mesh(stick, M.line, false); g.add(l);
        nodes.push({ m, ang: (i / 7) * Math.PI * 2, rad: 1.7 + r() * 0.5, y: 0.6 + r() * 1.3, isNew: i === 6 }); links.push(l);
      }
      return { group: g, update(t, k) {
        nodes.forEach((n, i) => {
          const a = n.ang + t * 0.18;
          const p = new T.Vector3(Math.cos(a) * n.rad, n.y + Math.sin(t * 1.1 + i) * 0.08, Math.sin(a) * n.rad * 0.7);
          let show = 1;
          if (n.isNew) { const d = easeOut((k - 0.2) / 0.25); p.y += (1 - d) * 3; show = k < 0.2 || k > 0.92 ? 0 : 1; }
          n.m.position.copy(p); n.m.visible = !!show;
          const link = n.isNew ? smooth((k - 0.45) / 0.12) * (1 - smooth((k - 0.88) / 0.04)) : 1;
          links[i].visible = link > 0.02;
          if (link > 0.02) rod(links[i], hub.position, hub.position.clone().lerp(p, link), 0.03);
        });
      } };
    },
    // search index: a tree of blocks; a query walks from the root down to the right leaf
    tree(C, r) {
      const g = new T.Group(), M = { face: mat(C.face), a: mat(C.a), line: mat(C.line) };
      const lv = [[0], [-1.4, 1.4], [-2.1, -0.7, 0.7, 2.1]], blocks = [];
      lv.forEach((xs, d) => xs.forEach((x, i) => { const b = mesh(rbox(d === 2 ? 0.95 : 1.2, 0.36, 0.7, 0.08), M.face); b.position.set(x, 2.2 - d * 0.95, -0.4 + d * 0.35); g.add(b); blocks.push({ b, d, i }); }));
      const at = (d, i) => blocks.find(o => o.d === d && o.i === i).b;
      [[0, 0, 1, 0], [0, 0, 1, 1], [1, 0, 2, 0], [1, 0, 2, 1], [1, 1, 2, 2], [1, 1, 2, 3]].forEach(([d1, i1, d2, i2]) => {
        const s = mesh(stick, M.line, false); rod(s, at(d1, i1).position, at(d2, i2).position, 0.03); g.add(s);
      });
      const token = mesh(sphere, M.a); token.scale.setScalar(0.16); g.add(token);
      let path = null, cycle = -1;
      return { group: g, update(t, k) {
        const c = Math.floor(t / 6); if (c !== cycle) { cycle = c; const leaf = Math.floor(r() * 4); path = [at(0, 0), at(1, leaf >> 1), at(2, leaf)]; }
        const s = clamp(k * 1.25) * 2, seg = Math.min(1, Math.floor(s)), f = smooth(s - seg);
        const a = path[seg].position, b = path[Math.min(2, seg + 1)].position;
        token.position.lerpVectors(a, b, f); token.position.y += 0.34 + Math.sin(f * Math.PI) * 0.35;
        blocks.forEach(o => { o.b.material = path.indexOf(o.b) !== -1 && path.indexOf(o.b) <= seg + (f > 0.95 ? 1 : 0) ? M.a : M.face; });
      } };
    }
  };

  /* ---------- one card ---------- */
  const live = new Set();
  function build(inst) {
    const C = palette(inst.post), r = rng(inst.post.id * 13 + 7);
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xffffff, new T.Color(C.base), 0.5));
    const sun = new T.DirectionalLight(0xffffff, 0.95); sun.position.set(-3, 9, 4); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5; Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 20 });
    scene.add(sun);
    const floor = new T.Mesh(new T.PlaneGeometry(30, 30), new T.ShadowMaterial({ opacity: 0.16 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const kind = inst.post.scene && SCENES[inst.post.scene] ? inst.post.scene : SCENE_OF[inst.post.topics[0]] || 'pipeline';
    const s = SCENES[kind](C, r); scene.add(s.group);
    const cam = new T.PerspectiveCamera(27, 1.6, 0.1, 100);
    Object.assign(inst, { scene, cam, s, sun, period: kind === 'pipeline' ? 9 : 8, phase: r() * 8 });
  }
  function dispose(inst) {
    if (inst.sun) inst.sun.dispose();                 // its shadow map
    // shared shapes (spheres, rods, rounded boxes) stay cached; only this card's own materials and floor go
    inst.scene.traverse(o => { if (o.material && o.material.dispose) o.material.dispose(); if (o.geometry && o.geometry.type === 'PlaneGeometry') o.geometry.dispose(); });
  }
  let curW = 0, curH = 0;
  function draw(inst, now) {
    const w = inst.el.clientWidth, h = inst.el.clientHeight; if (!w || !h) return;
    const cw = Math.round(w * DPR), ch = Math.round(h * DPR);
    if (inst.cv.width !== cw || inst.cv.height !== ch) { inst.cv.width = cw; inst.cv.height = ch; }
    if (curW !== cw || curH !== ch) { R.setSize(cw, ch, false); curW = cw; curH = ch; }
    const t = reduced ? 2.4 : now / 1000 + inst.phase, k = (t % inst.period) / inst.period;
    inst.s.update(t, k);
    // camera: a calm three-quarter view; the card's tilt swings it a little for depth
    inst.tx += (inst.ttx - inst.tx) * 0.15; inst.ty += (inst.tty - inst.ty) * 0.15;
    inst.cam.aspect = w / h; inst.cam.position.set(5.4 + inst.ty * 1.4, 5.4 - inst.tx * 0.8, 7.4 - inst.ty * 0.6); inst.cam.lookAt(0, 0.8, 0); inst.cam.updateProjectionMatrix();
    R.render(inst.scene, inst.cam);
    inst.ctx.clearRect(0, 0, cw, ch); inst.ctx.drawImage(R.domElement, 0, 0, cw, ch);
  }

  const io = new IntersectionObserver(es => es.forEach(e => { const inst = e.target._scene; if (inst) inst.on = e.isIntersecting; }), { rootMargin: '120px' });
  window.sdsScenes = {
    mount(el, post) {
      if (el._scene) { if (el._scene.post.id === post.id) return; this.unmount(el); }
      const cv = document.createElement('canvas'); cv.className = 'card__scene'; cv.setAttribute('role', 'img');
      cv.setAttribute('aria-label', el.querySelector('svg')?.getAttribute('aria-label') || post.title);
      const inst = { el, post, cv, ctx: cv.getContext('2d'), on: false, tx: 0, ty: 0, ttx: 0, tty: 0 };
      build(inst); el._scene = inst; el.appendChild(cv); el.classList.add('has-scene');
      live.add(inst); io.observe(el); draw(inst, performance.now());
    },
    unmount(el) { const inst = el._scene; if (!inst) return; io.unobserve(el); live.delete(inst); dispose(inst); inst.cv.remove(); el.classList.remove('has-scene'); el._scene = null; },
    tilt(el, x, y) { const inst = el._scene; if (inst) { inst.ttx = x; inst.tty = y; } },
    renderOnce(el) { const inst = el._scene; if (inst) draw(inst, performance.now()); }
  };
  (function loop(now) {
    live.forEach(inst => { if (!inst.el.isConnected) { live.delete(inst); io.unobserve(inst.el); dispose(inst); return; } if (inst.on && !document.hidden && !reduced) draw(inst, now); });
    requestAnimationFrame(loop);
  })(performance.now());
  // theme switch: rebuild with the new colours once the page has finished changing
  addEventListener('themechange', () => setTimeout(() => live.forEach(inst => { dispose(inst); build(inst); draw(inst, performance.now()); }), 450));
})();
