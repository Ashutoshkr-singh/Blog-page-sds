/* Not-found / offline page: noughts and crosses you are not allowed to win.
   You play the cross, SDSLabs plays 0 and searches the whole game (see "the brain"). When your move would win,
   or would fill the board, one of your crosses breaks into a 0 that completes a real line of ours, a pen strikes it,
   and SDSLabs scores.
   Your score twitches to 1 and drops back to 0. Then a last word is typed out under the board. */
(function () {
  const $ = s => document.querySelector(s);
  const grid = $('#ttt'), status = $('#status'), pen = $('#pen'), quip = $('#quip'), quipText = $('#quipText');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KEY = 'sds-404-score', BKEY = 'sds-404-brags';
  const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const NAMES = ['top left','top middle','top right','middle left','centre','middle right','bottom left','bottom middle','bottom right'];
  const pick = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- what it says ---------- */
  const PROMPT = ['Your move.', "Go on. We'll wait.", 'Any square. Take your time.'];
  const REPLY = ['Noted.', 'Cute.', 'Bold choice.', 'Saw that coming.'];
  const STEAL = ["Force-pushed. That square's ours now.", 'That one was always ours.', 'Nope. Rebased.'];
    const BRAGS = [
    "The scoreboard isn't a bug. It's a feature.",
    'You lost a page and a game. Big day.',
    'Undefeated since the first commit.',
    'Rematch? Same ending.',
    "That wasn't a game. That was a demo.",
    "Tests pass. You don't.",
    'We read your move before you made it.',
    'git blame says: you.',
    "We've never lost. Not starting today.",
    'Somewhere a linter is judging your moves.'
  ];

  /* ---------- why we're here: a missing page, a missing post, or no network ---------- */
  const why = new URLSearchParams(location.search).get('why') || document.body.dataset.why || (navigator.onLine === false ? 'offline' : '');
  const COPY = {
    offline: ["You're offline.", "Bet you can't beat us while you wait."],
    post: ["That post doesn't exist.", "Bet you can't beat us at this."]
  };
  if (COPY[why]) { $('[data-copy="l1"]').textContent = COPY[why][0]; $('[data-copy="l2"]').textContent = COPY[why][1]; document.title = COPY[why][0].replace(/\.$/, '') + ' — SDSLabs Blog'; }
  addEventListener('online', () => { if (why === 'offline') say('Back online.'); });

  /* ---------- score: only ours ever goes up ---------- */
  let ours = 0;
  try { ours = (JSON.parse(localStorage.getItem(KEY)) || {}).s || 0; } catch (e) {}
  const paintScore = () => { $('#sScore').textContent = ours; };
  paintScore();

  /* ---------- board ---------- */
  // both marks are pen strokes (pathLength 1 so CSS can draw them in); the 0 is one loop that overshoots its start, like a hand would
  const X = '<svg class="ttt__x" viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="M31 29 Q50 49 70 71"/><path pathLength="1" d="M69 30 Q49 51 30 70"/></svg>';
  const O = '<svg class="ttt__o" viewBox="0 0 100 100" aria-hidden="true"><path pathLength="1" d="M52 23 C64 23 69 36 69 50 C69 64 63 77 50 77 C37 77 31 64 31 50 C31 36 37 24 49 23 L55 25"/></svg>';
  const cells = NAMES.map((n, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'ttt__cell'; b.addEventListener('click', () => play(i));
    grid.appendChild(b); return b;
  });
  let board, over, busy, timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, reduce ? Math.min(ms, 60) : ms));

  function reset() {
    timers.forEach(clearTimeout); timers = []; quip.hidden = true; pen.parentNode.classList.remove('is-drawn'); pen.removeAttribute('d');
    board = Array(9).fill(''); over = false; busy = false;
    cells.forEach((c, i) => paint(i));
    grid.classList.remove('is-over');
    say(pick(PROMPT));
  }
  function say(t) { status.textContent = t; }
  function paint(i) {
    const c = cells[i], v = board[i];
    c.innerHTML = v === 'x' ? X : v === 'o' ? O : '';
    c.disabled = !!v || over; c.classList.remove('is-win');
    c.setAttribute('aria-label', NAMES[i] + (v === 'x' ? ', cross' : v === 'o' ? ', SDSLabs' : ', empty'));
  }
  const lineOf = (b, who) => LINES.find(l => l.every(k => b[k] === who));

  /* ---------- the brain ----------
     Ordinary noughts and crosses is solved: with best play it's a draw (minimax over every position proves it).
     Ours adds one house rule: when your move would win, or fills the board, we may turn ONE of your crosses
     into a 0 — but only a cross that (a) sits in every line you just made, so your win is undone, and
     (b) completes three of our 0s in a row, so our win is a real one. No line, no steal.
     The search plays the whole game out under that rule. Scores for a finished game:
       13  you "won" and we stole it      (the funniest ending, so we steer towards it)
       11  the board filled and we stole it
       10  we made three in a row the honest way
        0  a draw we couldn't steal       (never reached: the search always avoids it)
     -100  you won and no steal fits       (never reached either)
     Checked offline over 20,000 games against random moves: every game ended in a fair steal. */
  const lines = (b, who) => LINES.filter(l => l.every(k => b[k] === who));
  // the crosses we may turn: in all of your lines, and each one finishing a line of ours
  function steals(b) {
    const yours = lines(b, 'x'), out = [];
    for (let c = 0; c < 9; c++) {
      if (b[c] !== 'x' || !yours.every(l => l.includes(c))) continue;
      b[c] = 'o'; if (lines(b, 'o').length) out.push(c); b[c] = 'x';
    }
    return out;
  }
  const memo = new Map();
  function value(b, turn) {
    const key = b.map(v => v || '.').join('') + turn;
    if (memo.has(key)) return memo.get(key);
    let v = turn === 'o' ? -Infinity : Infinity;
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = turn;
      let r;
      if (turn === 'o') r = lines(b, 'o').length ? 10 : value(b, 'x');
      else {
        const won = lines(b, 'x').length, full = b.every(Boolean);
        if (won || full) r = steals(b).length ? (won ? 13 : 11) : (won ? -100 : 0);
        else r = value(b, 'o');
      }
      b[i] = '';
      v = turn === 'o' ? Math.max(v, r) : Math.min(v, r);   // you are assumed to play your very best
    }
    memo.set(key, v); return v;
  }
  // our move: the best by the search; equal moves are chosen at random so games don't repeat
  function move(b) {
    let best = -Infinity, picks = [];
    for (let i = 0; i < 9; i++) {
      if (b[i]) continue;
      b[i] = 'o'; const v = lines(b, 'o').length ? 10 : value(b, 'x'); b[i] = '';
      if (v > best) { best = v; picks = [i]; } else if (v === best) picks.push(i);
    }
    return pick(picks);
  }

  function play(i) {
    if (over || busy || board[i]) return;
    board[i] = 'x'; paint(i); later(() => flecks(cells[i], 7, 0.7), 260);
    busy = true; cells.forEach(c => c.disabled = true);
    // you just won, or filled the board: that last square was never yours
    if (lineOf(board, 'x') || board.every(Boolean)) {
      const ok = steals(board);
      if (ok.length) return later(() => flip(ok.includes(i) ? i : pick(ok), !!lineOf(board, 'x')), 520);   // your last cross if it qualifies
      // the search never lets it get here; if it ever does, the game ends honestly
      busy = false; over = true; grid.classList.add('is-over');
      return say(lineOf(board, 'x') ? 'Fine. You win this one.' : 'Draw.');
    }
    later(() => {
      const m = move(board); board[m] = 'o'; paint(m); busy = false;
      if (lineOf(board, 'o')) return win(lineOf(board, 'o'));
      say(pick(REPLY)); cells.forEach((c, j) => c.disabled = !!board[j]);
    }, 460);
  }

  // your cross breaks apart: its two strokes snap into pieces that fly off, then we draw our 0 in the gap
  function flip(k, robbed) {
    say(pick(STEAL));
    const c = cells[k];
    const after = () => {
      board[k] = 'o'; paint(k);
      win(lines(board, 'o').find(l => l.includes(k)), robbed, true);   // always a real line of ours: steals() made sure
    };
    if (reduce) return after();
    shatter(c);
    later(after, 380);
  }

  /* ---------- graphite: little pieces thrown off by the pencil ---------- */
  const layer = document.createElement('div'); layer.className = 'lost__flecks'; layer.setAttribute('aria-hidden', 'true'); document.body.appendChild(layer);
  function bit(x, y, w, h, vx, vy, spin, life, cls) {
    const el = document.createElement('i'); el.className = 'lost__fleck' + (cls ? ' ' + cls : '');
    el.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
    layer.appendChild(el);
    const g = 900;                                                    // px/s², pulls everything down
    const at = t => `translate(${vx * t}px,${vy * t + 0.5 * g * t * t}px) rotate(${spin * t}deg)`;
    el.animate([0, .25, .5, .75, 1].map(f => ({ transform: at(f * life / 1000), opacity: f < .6 ? 1 : 1 - (f - .6) / .4 })),
      { duration: life, easing: 'linear' }).onfinish = () => el.remove();
  }
  // a few specks from where the pencil lifted
  function flecks(cell, n, power) {
    if (reduce || !cell) return;
    const r = cell.getBoundingClientRect(), s = r.width / 100;
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + (Math.random() - .5) * 2.4, v = (90 + Math.random() * 170) * power;
      bit(r.left + 30 * s + Math.random() * 40 * s, r.top + 66 * s + Math.random() * 6 * s, 2 + Math.random() * 2, 2 + Math.random() * 2,
        Math.cos(a) * v, Math.sin(a) * v, (Math.random() - .5) * 720, 600 + Math.random() * 400);
    }
  }
  // the cross snaps: each stroke breaks into 3 shards that tumble away, plus a puff of specks
  function shatter(cell) {
    const r = cell.getBoundingClientRect(), s = r.width / 100, cx = r.left + 50 * s, cy = r.top + 50 * s;
    cell.querySelector('.ttt__x')?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 90, fill: 'forwards' });
    [[45, 1], [-45, -1]].forEach(([deg, side]) => {
      for (let p = -1; p <= 1; p++) {
        const along = p * 14 * s, rad = deg * Math.PI / 180;
        const x = cx + Math.cos(rad) * along, y = cy + Math.sin(rad) * along;
        const out = Math.atan2(y - cy + (Math.random() - .5) * 8, x - cx + side * 4 + (Math.random() - .5) * 8), v = 260 + Math.random() * 240;
        const el = { w: 15 * s, h: 6.5 * s };
        bit(x - el.w / 2, y - el.h / 2, el.w, el.h, Math.cos(out) * v, Math.sin(out) * v - 220, deg * 0 + (Math.random() - .5) * 900, 900 + Math.random() * 300, 'is-shard');
        layer.lastChild.style.rotate = deg + 'deg';
      }
    });
    flecks(cell, 12, 1.4);
  }

  function win(line, robbed, stolen) {
    if (!stolen) say("That's three. Ours.");
    over = true; busy = false; grid.classList.add('is-over');
    cells.forEach((c, i) => { c.disabled = true; c.classList.toggle('is-win', line.includes(i)); });
    later(() => strike(line), 480);                       // after our 0 has finished drawing
    later(() => {
      ours++; bump('#sScore', ours);
      try { localStorage.setItem(KEY, JSON.stringify({ s: ours })); } catch (e) {}
      if (robbed) tease();
      later(() => type(nextBrag()), 700);
    }, 980);
  }

  // a pen stroke through the three squares
  function strike(l) {
    const c = k => [50 + (k % 3) * 100, 50 + Math.floor(k / 3) * 100];
    const [a, z] = [c(l[0]), c(l[2])], dx = Math.sign(z[0] - a[0]) * 30, dy = Math.sign(z[1] - a[1]) * 30;
    const w = () => (Math.random() * 6 - 3).toFixed(1);   // a little hand wobble in the middle
    const mx = (a[0] + z[0]) / 2, my = (a[1] + z[1]) / 2;
    pen.setAttribute('d', `M${a[0] - dx} ${a[1] - dy}Q${mx + +w()} ${my + +w()} ${z[0] + dx} ${z[1] + dy}`);
    pen.parentNode.classList.remove('is-drawn'); void pen.getBoundingClientRect();
    pen.parentNode.classList.add('is-drawn');
    // specks thrown off along the stroke as it goes
    later(() => { const ks = [l[0], l[1], l[2]]; ks.forEach((k, n) => later(() => flecks(cells[k], 5, 1), n * 110)); }, 40);
  }

  // the number rolls up
  function bump(sel, n) {
    const el = $(sel); el.textContent = n;
    if (!reduce) el.animate([{ transform: 'translateY(60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }
  // you almost scored: your 0 flicks to 1 for a moment, then drops back
  function tease() {
    const el = $('#yScore');
    el.textContent = '1'; el.classList.add('is-tease');
    later(() => { el.textContent = '0'; el.classList.remove('is-tease'); if (!reduce) el.animate([{ transform: 'translateY(-60%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' }); }, 650);
  }

  /* ---------- the last word: typed out after the status, with the logo's cursor block ---------- */
  function nextBrag() {
    let s = null; try { s = JSON.parse(localStorage.getItem(BKEY)); } catch (e) {}
    if (!s || !Array.isArray(s.order) || s.order.length !== BRAGS.length || s.at >= BRAGS.length) {
      const order = BRAGS.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      s = { order, at: 0 };
    }
    const t = BRAGS[s.order[s.at]]; s.at++;
    try { localStorage.setItem(BKEY, JSON.stringify(s)); } catch (e) {}
    return t;
  }
  function type(text) {
    quip.hidden = false; quipText.textContent = '';
    if (reduce) { quipText.textContent = text; return; }
    let n = 0;
    const step = () => { quipText.textContent = text.slice(0, ++n); if (n < text.length) later(step, 28 + Math.random() * 30); };
    step();
  }

  $('#again').addEventListener('click', reset);
  reset();
})();
