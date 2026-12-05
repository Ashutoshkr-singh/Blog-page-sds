// Generative card illustrations. Colours are role tokens only (var(--…)), picked per topic.
(function () {
  const SCHEMES = {
    'Engineering':      { bg: 'var(--note-light)',    a: 'var(--note)',    b: 'var(--brand)',   c: 'var(--bg-box)' },
    'Backend':          { bg: 'var(--note-light)',    a: 'var(--note)',    b: 'var(--chart)',   c: 'var(--bg-box)' },
    'DevOps':           { bg: 'var(--topic-bg)',      a: 'var(--chart)',   b: 'var(--note)',    c: 'var(--bg-box)' },
    'Design':           { bg: 'var(--brand-light)',   a: 'var(--brand)',   b: 'var(--careful)', c: 'var(--bg-box)' },
    'Machine learning': { bg: 'var(--good-light)',    a: 'var(--good)',    b: 'var(--note)',    c: 'var(--bg-box)' },
    'Events':           { bg: 'var(--careful-light)', a: 'var(--careful)', b: 'var(--brand)',   c: 'var(--bg-box)' },
    'Open source':      { bg: 'var(--topic-bg)',      a: 'var(--topic-text)', b: 'var(--brand)', c: 'var(--bg-box)' }
  };
  const GLYPHS = ['{ }', '</>', '#', ';', '>_', '=>', '&&', '//', '[ ]', '@'];
  function rng(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }

  window.cardArt = function (post) {
    const sc = SCHEMES[post.topics[0]] || SCHEMES.Engineering;
    const r = rng(post.id * 7 + 3), W = 320, H = 200;
    let s = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Illustration for ${post.title.replace(/"/g, '')}" style="background:${sc.bg}">`;
    // dot grid
    for (let y = 14; y < H; y += 18) for (let x = 14; x < W; x += 18) s += `<circle cx="${x}" cy="${y}" r="1.1" fill="${sc.a}" opacity=".22"/>`;
    const kind = post.id % 4;
    if (kind === 0) { // orbit
      const cx = 90 + r() * 140, cy = 70 + r() * 60;
      for (let i = 0; i < 4; i++) s += `<circle cx="${cx}" cy="${cy}" r="${22 + i * 22}" fill="none" stroke="${sc.a}" stroke-width="1.5" opacity="${.9 - i * .2}"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="16" fill="${sc.b}"/><circle cx="${cx + 66}" cy="${cy - 8}" r="7" fill="${sc.a}"/>`;
    } else if (kind === 1) { // stacked blocks
      let x = 40 + r() * 30;
      for (let i = 0; i < 5; i++) { const h = 40 + r() * 100, w = 34; s += `<rect x="${x}" y="${H - 24 - h}" width="${w}" height="${h}" rx="8" fill="${i % 2 ? sc.a : sc.c}" stroke="${sc.a}" stroke-width="1.5"/>`; x += w + 12; }
      s += `<circle cx="${x + 30}" cy="60" r="22" fill="${sc.b}"/>`;
    } else if (kind === 2) { // waves
      for (let i = 0; i < 6; i++) { const y = 50 + i * 22, amp = 10 + r() * 14; s += `<path d="M0 ${y} Q ${W * .25} ${y - amp} ${W * .5} ${y} T ${W} ${y}" fill="none" stroke="${i === 2 ? sc.b : sc.a}" stroke-width="${i === 2 ? 3 : 1.5}" opacity="${i === 2 ? 1 : .55}"/>`; }
    } else { // node graph
      const pts = Array.from({ length: 7 }, () => [30 + r() * (W - 60), 30 + r() * (H - 60)]);
      pts.forEach((p, i) => { const q = pts[(i + 2) % pts.length]; s += `<line x1="${p[0]}" y1="${p[1]}" x2="${q[0]}" y2="${q[1]}" stroke="${sc.a}" stroke-width="1.3" opacity=".6"/>`; });
      pts.forEach((p, i) => { s += `<circle cx="${p[0]}" cy="${p[1]}" r="${i === 0 ? 12 : 6}" fill="${i === 0 ? sc.b : sc.c}" stroke="${sc.a}" stroke-width="1.5"/>`; });
    }
    // keycap with a code glyph
    const g = GLYPHS[post.id % GLYPHS.length], kx = W - 92 - r() * 40, ky = H - 70 - r() * 30;
    s += `<g transform="rotate(${-10 + r() * 20} ${kx + 34} ${ky + 22})"><rect x="${kx}" y="${ky + 4}" width="68" height="44" rx="10" fill="${sc.a}" opacity=".35"/><rect x="${kx}" y="${ky}" width="68" height="44" rx="10" fill="${sc.c}" stroke="${sc.a}" stroke-width="1.5"/>`
       + `<text x="${kx + 34}" y="${ky + 28}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="17" font-weight="500" fill="${sc.a}">${g.replace('<', '&lt;').replace('>', '&gt;')}</text></g>`;
    return s + '</svg>';
  };
})();
