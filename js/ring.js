// Keep reading, the liquid ring (WebGL, three.js).
// Read off the reference clip frame by frame:
//  - side cards sit ~82% out at ~2/3 size and turn in a little; they never flip, so they stay readable;
//  - near the screen edge the outer half of a side card stretches like glass being pulled:
//    it flares taller towards the edge, smears off screen and splits into a thin rainbow at its rim;
//  - a move takes ~0.7s: a short slow start, a quick middle, a long soft landing.
// The normal card row (#shelf) stays as the real content and the fallback (no WebGL, reduced motion).
(function () {
  const more = document.querySelector('.more'), shelf = document.getElementById('shelf');
  const why = m => console.info('[Keep reading] showing the plain card row: ' + m);
  if (!more || !shelf) return;
  if (!window.THREE) return why('three.js did not load');
  // Reduced motion (e.g. Windows "Animation effects" off) keeps the ring but makes moves short and drops the lean.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const T = window.THREE;
  const test = document.createElement('canvas');
  if (!(test.getContext('webgl2') || test.getContext('webgl'))) return why('WebGL is not available in this browser');

  const cards = [...shelf.children], n = cards.length; if (n < 3) return;
  const links = cards.map(c => c.querySelector('.card__title a'));

  // ---------- stage ----------
  const stage = document.createElement('div'); stage.className = 'ring';
  stage.innerHTML = '<canvas aria-hidden="true"></canvas><a class="ring__link" href="#"></a>';
  shelf.after(stage);
  const canvas = stage.querySelector('canvas'), link = stage.querySelector('.ring__link');
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(35, 1, 0.1, 50);

  // ---------- card pictures: drawn from the real card's layout, colours and fonts ----------
  const css = getComputedStyle(document.documentElement);
  const v = name => css.getPropertyValue(name).trim();
  const TW = 768;                                     // texture width (px); height follows the card
  function wrap(ctx, text, maxW, maxLines) {
    const words = text.split(/\s+/), lines = []; let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; if (lines.length === maxLines) break; } else line = t;
    }
    if (lines.length < maxLines && line) lines.push(line);
    if (lines.length === maxLines && words.join(' ') !== lines.join(' ')) {
      let last = lines[maxLines - 1]; while (ctx.measureText(last + '…').width > maxW && last.length) last = last.slice(0, -1);
      lines[maxLines - 1] = last.trimEnd() + '…';
    }
    return lines;
  }
  const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  const font = el => { const s = getComputedStyle(el); return { f: `${s.fontWeight} ${parseFloat(s.fontSize)}px ${s.fontFamily}`, lh: parseFloat(s.lineHeight) || parseFloat(s.fontSize) * 1.3, c: s.color, ls: s.letterSpacing, tt: s.textTransform }; };
  function svgImage(svgEl, w, h) {
    let src = svgEl.outerHTML.replace(/var\((--[\w-]+)\)/g, (_, k) => v(k) || '#888');
    if (!/xmlns=/.test(src)) src = src.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    src = src.replace(/^<svg[^>]*>/, tag => tag.replace(/\s(width|height|preserveAspectRatio)="[^"]*"/g, '').replace('<svg', `<svg width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"`));
    return new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src); });
  }
  async function drawCard(card) {
    const face = card.querySelector('.card__in') || card, box = face.getBoundingClientRect(), k = TW / box.width, H = Math.round(box.height * k);
    const cv = document.createElement('canvas'); cv.width = TW; cv.height = H;
    const ctx = cv.getContext('2d'); ctx.scale(k, k);
    const at = el => { const r = el.getBoundingClientRect(); return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }; };
    const cs = getComputedStyle(face), rad = parseFloat(cs.borderTopLeftRadius) || 16;
    rr(ctx, .5, .5, box.width - 1, box.height - 1, rad); ctx.fillStyle = cs.backgroundColor; ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = cs.borderTopColor; ctx.stroke();
    // picture
    const artEl = card.querySelector('.card__art'), a = at(artEl), ar = parseFloat(getComputedStyle(artEl).borderTopLeftRadius) || 12;
    ctx.save(); rr(ctx, a.x, a.y, a.w, a.h, ar); ctx.clip(); const svgEl = artEl.querySelector('svg'), sbg = getComputedStyle(svgEl).backgroundColor; ctx.fillStyle = sbg && sbg !== 'rgba(0, 0, 0, 0)' && !artEl.classList.contains('has-scene') ? sbg : getComputedStyle(artEl).backgroundColor; ctx.fill();
    const scv = artEl.querySelector('.card__scene');
    if (scv && window.sdsScenes) { window.sdsScenes.renderOnce(artEl); ctx.drawImage(scv, a.x, a.y, a.w, a.h); }
    else { const im = await svgImage(artEl.querySelector('svg'), Math.round(a.w * k), Math.round(a.h * k)); if (im) ctx.drawImage(im, a.x, a.y, a.w, a.h); }
    ctx.restore();
    // text
    const put = (el, lines) => { const f = font(el), r = at(el); ctx.font = f.f; ctx.fillStyle = f.c; ctx.textBaseline = 'middle'; if ('letterSpacing' in ctx) ctx.letterSpacing = f.ls === 'normal' ? '0px' : f.ls;
      lines(ctx, f, r); };
    card.querySelectorAll('.meta .av').forEach(av => { const s = getComputedStyle(av), r = at(av); ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, 0, Math.PI * 2);
      ctx.fillStyle = s.borderTopColor; ctx.fill(); ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h / 2, r.w / 2 - 2, 0, Math.PI * 2); ctx.fillStyle = s.backgroundColor; ctx.fill();
      put(av, (c, f) => { c.textAlign = 'center'; c.fillText(av.textContent, r.x + r.w / 2, r.y + r.h / 2 + .5); c.textAlign = 'left'; }); });
    card.querySelectorAll('.who__name, .meta__read').forEach(sp => { const txt = sp.textContent.replace(/^By /, ''); put(sp, (c, f, r) => c.fillText(f.tt === 'uppercase' ? txt.toUpperCase() : txt, r.x, r.y + r.h / 2)); });
    { const r = at(card.querySelector('.meta i')); ctx.fillStyle = getComputedStyle(card.querySelector('.meta i')).backgroundColor; ctx.fillRect(r.x, r.y, r.w, 1); }
    const title = card.querySelector('.card__title'), sum = card.querySelector('.card__sum');
    put(title, (c, f, r) => wrap(c, title.textContent.trim(), r.w + 1, Math.max(1, Math.round(r.h / f.lh))).forEach((l, i) => c.fillText(l, r.x, r.y + f.lh * (i + .5))));
    put(sum, (c, f, r) => wrap(c, sum.textContent.trim(), r.w + 1, Math.max(1, Math.round(r.h / f.lh))).forEach((l, i) => c.fillText(l, r.x, r.y + f.lh * (i + .5))));
    card.querySelectorAll('.tag').forEach(tg => { const s = getComputedStyle(tg), r = at(tg); rr(ctx, r.x, r.y, r.w, r.h, parseFloat(s.borderTopLeftRadius) || 4); ctx.fillStyle = s.backgroundColor; ctx.fill();
      put(tg, (c, f) => { c.textAlign = 'center'; c.fillText(tg.textContent.toUpperCase(), r.x + r.w / 2, r.y + r.h / 2); c.textAlign = 'left'; }); });
    return cv;
  }

  // ---------- the bendy glass material ----------
  const vert = `
    uniform vec2 uCenter;   // card centre on screen (NDC)
    uniform float uHalfW;   // half the card's width on screen (NDC)
    uniform float uFlare;   // 0 in the middle, 1 at the side
    uniform float uVel;     // how fast the ring is moving (cards per second, signed)
    uniform float uTime;
    uniform float uAspect;
    varying vec2 vUv; varying float vPull;
    void main(){
      vUv = uv;
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vec2 ndc = clip.xy / clip.w;
      float s = uCenter.x < 0.0 ? -1.0 : 1.0;
      float local = clamp((ndc.x - uCenter.x) / max(uHalfW, 0.001), -1.0, 1.0);   // -1 left edge .. 1 right edge
      float t = clamp(s * local, 0.0, 1.0);                         // 0 at the middle .. 1 at the outer edge
      float speed = clamp(abs(uVel), 0.0, 3.0);
      float flare = clamp(uFlare + speed * 0.35 * smoothstep(0.15, 0.6, abs(uCenter.x)), 0.0, 1.3);
      // pulled glass: the outer half reaches past the screen edge and opens up like a bell
      float reach = max(0.0, 1.2 - (abs(uCenter.x) + uHalfW));
      ndc.x += s * flare * pow(t, 2.4) * reach * 1.6;
      float bell = flare * 0.95 * pow(t, 2.2);
      // liquid: a slow ripple runs through the pulled part, faster while moving
      float wave = sin(local * 5.0 - uTime * (2.0 + speed * 3.0)) * (0.012 + speed * 0.01) * pow(t, 1.5) * flare;
      ndc.y = uCenter.y + (ndc.y - uCenter.y) * (1.0 + bell) + wave;
      // moving: the middle leads and the edges trail, like a drop being dragged
      ndc.x -= sign(uVel) * min(speed, 2.5) * 0.035 * local * local;
      ndc.y = uCenter.y + (ndc.y - uCenter.y) * (1.0 - min(speed, 2.5) * 0.025 * (1.0 - local * local));
      vPull = clamp(flare * t * t + speed * 0.12 * t * t, 0.0, 1.3);           // colour split only where the glass is pulled
      gl_Position = vec4(ndc * clip.w, clip.z, clip.w);
    }`;
  const frag = `
    uniform sampler2D uMap; varying vec2 vUv; varying float vPull;
    void main(){
      vec2 off = vec2(0.004 * vPull, 0.014 * vPull);
      vec4 r = texture2D(uMap, vUv + off), g = texture2D(uMap, vUv), b = texture2D(uMap, vUv - off);
      vec3 col = vec3(r.r * r.a, g.g * g.a, b.b * b.a);
      float a = max(max(r.a, g.a), b.a);
      col += vec3(0.10) * vPull * a;                                // a faint sheen where the glass is pulled
      gl_FragColor = vec4(col, a);                                  // premultiplied
    }`;

  const W = 1; let H = 1.27;
  const meshes = [];
  const geo = () => new T.PlaneGeometry(W, H, 72, 36);
  cards.forEach(() => {
    const mat = new T.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, side: T.DoubleSide, depthWrite: false,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { uMap: { value: null }, uCenter: { value: new T.Vector2() }, uHalfW: { value: .2 }, uFlare: { value: 0 }, uVel: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 } } });
    const m = new T.Mesh(geo(), mat); m.visible = false; scene.add(m); meshes.push(m);
  });

  let ready = false;
  async function paintTextures() {
    more.classList.add('is-measure');
    const box = cards[0].getBoundingClientRect(); H = box.height / box.width;
    const pics = [];
    for (const c of cards) pics.push(await drawCard(c));
    more.classList.remove('is-measure');
    meshes.forEach((m, i) => {
      if (m.material.uniforms.uMap.value) m.material.uniforms.uMap.value.dispose();
      const tx = new T.CanvasTexture(pics[i]); tx.anisotropy = 4; tx.premultiplyAlpha = false; tx.generateMipmaps = true; tx.minFilter = T.LinearMipmapLinearFilter;
      m.material.uniforms.uMap.value = tx; m.geometry.dispose(); m.geometry = geo();
    });
    if (!ready) { ready = true; more.style.setProperty('--pin', ((n - 1) * PER * 100) + 'vh'); more.classList.add('is-gl'); }
    size();
  }

  // ---------- layout ----------
  let SW = 1, SH = 1, visW = 1, visH = 1;
  function size() {
    SW = stage.clientWidth; SH = stage.clientHeight;
    SIDE = SW < 640 ? 1.02 : 0.82;
    renderer.setSize(SW, SH, false); camera.aspect = SW / SH;
    // the middle card takes ~62% of the height, never more than ~64% of the width
    visH = H / 0.7; visW = visH * camera.aspect;
    const maxW = SW < 640 ? 0.74 : 0.6; if (W / visW > maxW) { visW = W / maxW; visH = visW / camera.aspect; }
    camera.position.z = (visH / 2) / Math.tan(T.MathUtils.degToRad(camera.fov / 2));
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(stage);

  // ---------- motion: one source of truth, the page scroll ----------
  // The section pins while you scroll; scrolling carries the cards through the middle one by one.
  // Drag, sideways swipes and the arrows just move the page. The ring follows with a soft glide
  // (no restarting eases, so nothing stops and starts).
  let pos = 0, tgt = 0;
  const PER = 0.6;                                      // viewport heights of scrolling per card
  const wrapD = d => { d = ((d % n) + n) % n; return d > n / 2 ? d - n : d; };
  const mid = () => ((Math.round(pos) % n) + n) % n;
  const pinLen = () => more.offsetHeight - innerHeight;           // how far the section stays pinned
  const pinTop = () => more.getBoundingClientRect().top + scrollY;
  const perCard = () => pinLen() / (n - 1);
  const curScroll = () => (window.sdsLenis ? window.sdsLenis.targetScroll : scrollY);
  // a gentle pull toward whole cards, so each one settles in the middle without a hard stop
  const magnet = x => { const f = x - Math.floor(x), k = 1.5; return Math.floor(x) + (f < .5 ? .5 * Math.pow(2 * f, k) : 1 - .5 * Math.pow(2 - 2 * f, k)); };
  function scrollToY(y, instant) {
    y = Math.max(pinTop(), Math.min(pinTop() + pinLen(), y));
    if (instant) window.sdsLenis ? window.sdsLenis.scrollTo(y, { immediate: true }) : scrollTo(0, y);
    else window.sdsScrollTo ? window.sdsScrollTo(y) : scrollTo({ top: y, behavior: 'smooth' });
  }
  const goCard = i => scrollToY(pinTop() + Math.max(0, Math.min(n - 1, i)) * perCard());
  let SIDE = 0.82;                                    // where a side card's centre sits (fraction of half-width); further out on phones
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  function place() {
    meshes.forEach((m, i) => {
      const d = wrapD(i - pos), a = Math.abs(d), sg = Math.sign(d) || 1;
      if (a > 2.2) { m.visible = false; return; }
      m.visible = ready;
      const xN = a <= 1 ? d * SIDE : sg * (SIDE + (a - 1) * 0.6);          // screen x of the centre (NDC)
      const sc = 1 - 0.34 * Math.min(a, 1);
      m.rotation.set(0, 0, 0);
      m.rotation.y = -sg * 0.32 * Math.min(1, Math.abs(xN) / SIDE);      // readable: never flips, only turns in a little
      const near = Math.max(0, 1 - a * 2);
      m.rotation.x += tilt.x * near; m.rotation.y += tilt.y * near;
      m.scale.setScalar(sc);
      m.position.set(xN * visW / 2, 0, 0);
      m.renderOrder = 10 - Math.round(a * 3);
      const u = m.material.uniforms;
      u.uCenter.value.set(xN, 0);
      u.uHalfW.value = (W * sc / 2) / (visW / 2);
      u.uFlare.value = Math.min(1, Math.max(0, (Math.abs(xN) - 0.5) / 0.32)) ** 1.5; u.uVel.value = vel; u.uTime.value = clock;
    });
  }

  // ---------- input ----------
  const prevB = document.getElementById('shelfPrev'), nextB = document.getElementById('shelfNext');
  const step = dir => goCard(Math.round(tgt) + dir);
  prevB.addEventListener('click', e => { if (!ready) return; e.stopImmediatePropagation(); step(-1); }, true);
  nextB.addEventListener('click', e => { if (!ready) return; e.stopImmediatePropagation(); step(1); }, true);
  const unitPx = () => SIDE * SW / 2;                 // pointer px that move one card
  let drag = null;
  stage.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, s: curScroll(), moved: false, lx: e.clientX, lt: performance.now(), vx: 0, id: e.pointerId };
  });
  addEventListener('pointermove', e => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - drag.y)) { drag.moved = true; stage.classList.add('is-drag'); try { stage.setPointerCapture(e.pointerId); } catch (er) {} }
      if (drag.moved) {
        const now = performance.now(); drag.vx = (e.clientX - drag.lx) / Math.max(1, now - drag.lt); drag.lx = e.clientX; drag.lt = now;
        scrollToY(drag.s - dx / unitPx() * perCard(), true);
      }
    }
    // the middle card leans toward the pointer
    const r = stage.getBoundingClientRect(), cw = (W / visW) * SW, ch = (H / visH) * SH;
    const lx = (e.clientX - (r.left + SW / 2)) / cw, ly = (e.clientY - (r.top + SH / 2)) / ch;
    const on = !calm && !drag && Math.abs(lx) < .5 && Math.abs(ly) < .5 && e.pointerType === 'mouse';
    tilt.ty = on ? lx * 0.22 : 0; tilt.tx = on ? ly * 0.16 : 0;
    stage.classList.toggle('is-over', on);
  });
  const release = e => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const d = drag; drag = null; stage.classList.remove('is-drag');
    if (d.moved) { goCard(Math.round(tgt - d.vx * 0.3 * 1000 / unitPx())); stage._justDragged = true; setTimeout(() => stage._justDragged = false, 50); }
  };
  addEventListener('pointerup', release); addEventListener('pointercancel', release);
  stage.addEventListener('pointerleave', () => { tilt.tx = tilt.ty = 0; stage.classList.remove('is-over'); });
  // a click: middle card opens; left/right of it moves the ring
  link.addEventListener('click', e => {
    if (stage._justDragged) { e.preventDefault(); return; }
    const r = stage.getBoundingClientRect(), x = e.clientX - (r.left + SW / 2), cw = (W / visW) * SW / 2;
    if (e.detail && Math.abs(x) > cw) { e.preventDefault(); step(x < 0 ? -1 : 1); }
  });
  // sideways trackpad swipes scroll the page by the same amount a drag would
  stage.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const y = curScroll() + e.deltaX / unitPx() * perCard();
    window.sdsLenis ? window.sdsLenis.scrollTo(Math.max(pinTop(), Math.min(pinTop() + pinLen(), y))) : scrollBy(0, e.deltaX / unitPx() * perCard());
  }, { passive: false });
  link.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); step(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); } });

  // ---------- loop (only while on screen) ----------
  let live = false, raf = 0, lastMid = -1, vel = 0, clock = 0, lastPos = 0, lastT = 0;
  function frame(now) {
    const dt = Math.min(0.05, lastT ? (now - lastT) / 1000 : 0.016); lastT = now; clock += dt;
    const raw = Math.max(0, Math.min(n - 1, (scrollY - pinTop()) / Math.max(1, perCard())));
    tgt = calm ? Math.round(raw) : magnet(raw);
    pos += (tgt - pos) * (1 - Math.exp(-dt * (calm ? 30 : 9)));            // frame-rate independent glide
    if (Math.abs(tgt - pos) < 0.0005) pos = tgt;
    vel += (((pos - lastPos) / Math.max(dt, 0.001)) - vel) * 0.2; lastPos = pos;
    tilt.x += (tilt.tx - tilt.x) * 0.1; tilt.y += (tilt.ty - tilt.y) * 0.1;
    place(); renderer.render(scene, camera);
    const m = mid();
    if (m !== lastMid) { const first = lastMid === -1; lastMid = m; link.href = links[m].href; link.setAttribute('aria-label', 'Read: ' + links[m].textContent); }
    raf = live ? requestAnimationFrame(frame) : 0;
  }
  new IntersectionObserver(([en]) => { live = en.isIntersecting; if (live && !raf) { lastT = 0; raf = requestAnimationFrame(frame); } }, { rootMargin: '100px' }).observe(more);

  // ---------- go ----------
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(paintTextures);
  let themeT = 0;   // wait for colour transitions to finish before repainting
  new MutationObserver(() => { clearTimeout(themeT); themeT = setTimeout(paintTextures, 450); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
})();
