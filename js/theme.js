// Light / dark theme that follows the sun where the reader is.
// Light by day, dark by night. The reader's time zone (from the browser, no location prompt) gives a
// rough place, e.g. America/Los_Angeles -> Los Angeles; sunrise and sunset are worked out for that place
// and today's date. If the browser gives no time zone, it falls back to Roorkee (IST), home of SDSLabs.
// The toggle sets light or dark by hand. A hand choice lasts until the next sunrise or sunset
// (or until "Follow the sun" in the footer), then the page goes back to following the sun.
// Loaded in <head> so the first paint already has the right colours.
(function () {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- where is the reader, roughly ---------- */
  const PLACES = {   // [latitude, longitude] for common time zones
    'Asia/Kolkata': [29.87, 77.89], 'Asia/Calcutta': [29.87, 77.89], 'Asia/Kathmandu': [27.7, 85.3], 'Asia/Dhaka': [23.8, 90.4],
    'Asia/Karachi': [24.9, 67], 'Asia/Dubai': [25.2, 55.3], 'Asia/Singapore': [1.35, 103.8], 'Asia/Shanghai': [31.2, 121.5],
    'Asia/Hong_Kong': [22.3, 114.2], 'Asia/Tokyo': [35.7, 139.7], 'Asia/Seoul': [37.6, 127], 'Asia/Jakarta': [-6.2, 106.8],
    'Asia/Bangkok': [13.8, 100.5], 'Asia/Manila': [14.6, 121], 'Asia/Riyadh': [24.7, 46.7], 'Asia/Jerusalem': [31.8, 35.2],
    'Europe/London': [51.5, -0.1], 'Europe/Dublin': [53.3, -6.3], 'Europe/Paris': [48.9, 2.35], 'Europe/Berlin': [52.5, 13.4],
    'Europe/Madrid': [40.4, -3.7], 'Europe/Rome': [41.9, 12.5], 'Europe/Amsterdam': [52.4, 4.9], 'Europe/Stockholm': [59.3, 18.1],
    'Europe/Zurich': [47.4, 8.5], 'Europe/Warsaw': [52.2, 21], 'Europe/Istanbul': [41, 29], 'Europe/Moscow': [55.8, 37.6],
    'America/New_York': [40.7, -74], 'America/Toronto': [43.7, -79.4], 'America/Chicago': [41.9, -87.6], 'America/Denver': [39.7, -105],
    'America/Phoenix': [33.4, -112], 'America/Los_Angeles': [34.05, -118.2], 'America/Vancouver': [49.3, -123.1], 'America/Mexico_City': [19.4, -99.1],
    'America/Sao_Paulo': [-23.5, -46.6], 'America/Argentina/Buenos_Aires': [-34.6, -58.4], 'America/Santiago': [-33.4, -70.7], 'America/Bogota': [4.7, -74.1],
    'Africa/Cairo': [30, 31.2], 'Africa/Lagos': [6.5, 3.4], 'Africa/Nairobi': [-1.3, 36.8], 'Africa/Johannesburg': [-26.2, 28],
    'Australia/Sydney': [-33.9, 151.2], 'Australia/Melbourne': [-37.8, 145], 'Australia/Brisbane': [-27.5, 153], 'Australia/Perth': [-31.95, 115.9],
    'Australia/Adelaide': [-34.9, 138.6], 'Pacific/Auckland': [-36.85, 174.8], 'Pacific/Honolulu': [21.3, -157.9]
  };
  const SOUTH = /^(Australia|Antarctica)\/|Pacific\/(Auckland|Fiji)|America\/(Argentina|Sao_Paulo|Santiago|Montevideo|Asuncion|Lima|La_Paz)|Africa\/(Johannesburg|Maputo|Harare|Windhoek)/;
  function place() {
    let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
    if (!tz) return { lat: 29.87, lon: 77.89, name: 'Roorkee' };
    const name = /Kolkata|Calcutta/.test(tz) ? 'India' : tz.split('/').pop().replace(/_/g, ' ');
    if (PLACES[tz]) return { lat: PLACES[tz][0], lon: PLACES[tz][1], name };
    // unknown zone: the clock offset gives the longitude well enough; latitude: a typical 35° on the right side
    const std = -Math.max(new Date(2026, 0, 1).getTimezoneOffset(), new Date(2026, 6, 1).getTimezoneOffset()) / 60;
    return { lat: SOUTH.test(tz) ? -35 : 35, lon: std * 15, name };
  }
  const WHERE = place();

  // sunrise and sunset for a place and date, as moments in time (NOAA's simple formula, good to a few minutes)
  function sunTimes(d, lat0, lon) {
    const day0 = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()), n = Math.round((day0 - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
    const g = 2 * Math.PI / 365 * (n - 1);
    const eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
    const lat = lat0 * Math.PI / 180, x = Math.cos(90.833 * Math.PI / 180) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl);
    const noon = day0 + (720 - 4 * lon - eq) * 6e4;     // solar noon (UTC ms)
    if (x <= -1) return { rise: noon - 12 * 36e5, set: noon + 12 * 36e5 };   // midnight sun
    if (x >= 1) return { rise: noon, set: noon };                             // polar night
    const ha = Math.acos(x) * 180 / Math.PI * 4 * 6e4;
    return { rise: noon - ha, set: noon + ha };
  }
  // shift so "today" means the reader's local day (solar noon near local noon)
  const localDay = (d, k) => { const x = new Date(d); x.setDate(x.getDate() + k); return x; };
  const hrs = t => { const x = new Date(t); return x.getHours() + x.getMinutes() / 60; };
  function sky(d = new Date()) {
    const now = d.getTime(), P = WHERE;
    const y = sunTimes(localDay(d, -1), P.lat, P.lon), t = sunTimes(d, P.lat, P.lon), m = sunTimes(localDay(d, 1), P.lat, P.lon);
    const day = now >= t.rise && now < t.set;
    // the current stretch (day or night): start and end as moments; a hand choice lasts until its end
    const start = day ? t.rise : (now < t.rise ? y.set : t.set), end = day ? t.set : (now < t.rise ? t.rise : m.rise);
    const p = Math.max(0, Math.min(1, (now - start) / Math.max(1, end - start)));
    return { day, rise: hrs(day || now < t.rise ? t.rise : m.rise), set: hrs(t.set), end: new Date(end), p, place: P.name };
  }
  window.sdsSky = sky;

  const read = () => { try { return JSON.parse(localStorage.getItem('sds-theme-hand') || 'null'); } catch (e) { return null; } };
  function wanted() {
    const hand = read();
    if (hand && hand.until > Date.now()) return { theme: hand.theme, hand: true };
    return { theme: sky().day ? 'light' : 'dark', hand: false };
  }
  let state = wanted();

  function apply(t, hand) {
    state = { theme: t, hand };
    root.dataset.theme = t; root.dataset.themeMode = hand ? 'hand' : 'sun';
    paintLabels();
    dispatchEvent(new Event('themechange'));
  }
  function paintLabels() {
    const t = state.theme;
    document.querySelectorAll('[data-theme-label]').forEach(el => el.textContent = (t === 'dark' ? 'Dark' : 'Light'));
    document.querySelectorAll('.theme-toggle').forEach(b => b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'));
    dispatchEvent(new Event('skychange'));
  }
  window.sdsThemeState = () => state;

  // the circle reveal from the button (where the browser can), or a plain swap
  function swap(next, hand, origin) {
    if (!document.startViewTransition || reduced) { apply(next, hand); return; }
    const x = origin ? origin.x : innerWidth / 2, y = origin ? origin.y : innerHeight;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => apply(next, hand));
    vt.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: origin ? 700 : 1400, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  }
  window.toggleTheme = function (e) {
    const next = state.theme === 'dark' ? 'light' : 'dark', auto = sky().day ? 'light' : 'dark';
    // choosing what the sun would pick anyway simply goes back to following the sun
    if (next === auto) { try { localStorage.removeItem('sds-theme-hand'); } catch (err) {} }
    else { try { localStorage.setItem('sds-theme-hand', JSON.stringify({ theme: next, until: sky().end.getTime() })); } catch (err) {} }
    const r = e && e.currentTarget ? e.currentTarget.getBoundingClientRect() : null;
    swap(next, next !== auto, r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null);
  };
  window.followSun = function (e) {
    try { localStorage.removeItem('sds-theme-hand'); } catch (err) {}
    const t = sky().day ? 'light' : 'dark', r = e && e.currentTarget ? e.currentTarget.getBoundingClientRect() : null;
    if (t !== state.theme) swap(t, false, r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null); else apply(t, false);
  };

  apply(state.theme, state.hand);
  // the page stays open across sunset: check once a minute, and change with a slow reveal from the bottom
  setInterval(() => { const w = wanted(); if (w.theme !== state.theme || w.hand !== state.hand) swap(w.theme, w.hand, null); else dispatchEvent(new Event('skychange')); }, 60000);
  document.addEventListener('DOMContentLoaded', paintLabels);
  document.addEventListener('click', e => {
    const b = e.target.closest('.theme-toggle, #theme'); if (b) window.toggleTheme({ currentTarget: b });
    const f = e.target.closest('[data-follow-sun]'); if (f) window.followSun({ currentTarget: f });
  });
})();

// shows the not-found page, with its game, when the network is gone (see sw.js)
if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

/* ---------- Loading screen: only when a page is actually slow ----------
   From a reference loader (shaah1d), measured frame by frame:
   - a solid block ping-pongs across a bar of sparse dots, sine-eased: slow into each end, fast in the middle
   - one crossing takes ~1.3s, then it rests ~0.25s against the end
   - at full speed the block stretches to ~1.6x its width, and a denser dither trails behind it,
     longer the faster it goes (two steps: packed dots next to the block, then half-packed) */
(function () {
  const CROSS = 1300, REST = 250, CELL = 4, BLOCK = 0.075;   // block = 7.5% of the bar, as in the reference
  const wrap = document.createElement('div'); wrap.className = 'loader'; wrap.setAttribute('role', 'status'); wrap.setAttribute('aria-label', 'Loading');
  const cv = document.createElement('canvas'); wrap.appendChild(cv);
  document.documentElement.appendChild(wrap);
  const g = cv.getContext('2d');
  let raf = 0, shownAt = 0, timer = null;
  const FLAG = 'sds-loading';
  // continuity across pages: if the last page was showing the loader when it left, this one starts with it
  // already up, at the same point of its motion (time is read from the clock, not from when this page started),
  // so the hand-over looks like one loader that never stopped
  let carried = false;
  try { carried = Date.now() - (+sessionStorage.getItem(FLAG) || 0) < 15000; sessionStorage.removeItem(FLAG); } catch (e) {}

  function frame(now) {
    const dpr = Math.min(devicePixelRatio || 1, 2), W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#e5484d';
    // where we are in the back-and-forth
    const per = CROSS + REST, k = Date.now() % (per * 2), leg = Math.floor(k / per), u = Math.min(1, (k % per) / CROSS);
    const e = (1 - Math.cos(Math.PI * u)) / 2, speed = Math.sin(Math.PI * u);           // eased position, and how fast we are (0 at the ends, 1 mid-way)
    const dir = leg === 0 ? 1 : -1, bw = W * BLOCK * (1 + 0.6 * speed);
    const x = (leg === 0 ? e : 1 - e) * (W - bw);
    const trail = bw * (0.4 + 1.2 * speed);                                              // dither length behind the block
    const cols = Math.floor(W / CELL), rows = Math.floor(H / CELL);
    for (let c = 0; c < cols; c++) {
      const cx = c * CELL + CELL / 2;
      if (cx >= x && cx <= x + bw) continue;                                             // the block draws itself
      const behind = dir > 0 ? x - cx : cx - (x + bw);                                    // distance behind the block, in px
      for (let r = 0; r < rows; r++) {
        let on;
        if (behind > 0 && behind < trail * 0.5) on = true;                               // packed
        else if (behind > 0 && behind < trail) on = (c + r) % 2 === 0;                   // half-packed
        else on = (r % 2 === 0) && ((c + (r >> 1)) % 2 === 0);                           // the resting pattern: sparse, staggered
        if (on) g.fillRect(c * CELL + 0.75, r * CELL + 0.75, CELL - 1.5, CELL - 1.5);
      }
    }
    g.fillRect(x, 0, bw, rows * CELL);
    raf = requestAnimationFrame(frame);
  }
  function show(instant) {
    if (wrap.classList.contains('is-on')) return;
    shownAt = performance.now();
    if (instant) { wrap.classList.add('is-instant'); requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.remove('is-instant'))); }
    wrap.classList.add('is-on'); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  function hide() {
    clearTimeout(timer); if (!wrap.classList.contains('is-on')) return;
    // once shown, stay for at least one crossing so it never just flickers
    const left = Math.max(0, 500 - (performance.now() - shownAt));
    // wait for two frames after load so the page underneath has painted, then lift the loader off it
    setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => {
      wrap.classList.add('is-leaving'); wrap.classList.remove('is-on');
      setTimeout(() => { wrap.classList.remove('is-leaving'); if (!wrap.classList.contains('is-on')) cancelAnimationFrame(raf); }, 460);
    })), left);
  }
  // this page: still loading after 0.3s → show it until everything has arrived
  if (document.readyState !== 'complete') {
    if (carried) show(true); else timer = setTimeout(show, 300);
    addEventListener('load', hide);
  }
  // leaving: a link to another page of this site that hasn't opened after 0.3s
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank' || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || (u.pathname === location.pathname && u.search === location.search)) return;
    clearTimeout(timer); timer = setTimeout(show, 300);
  });
  // leaving while it's up: tell the next page to pick it up without a gap
  addEventListener('pagehide', () => { if (wrap.classList.contains('is-on')) try { sessionStorage.setItem(FLAG, Date.now()); } catch (e) {} });
  addEventListener('pageshow', e => { if (e.persisted) { clearTimeout(timer); wrap.classList.remove('is-on'); cancelAnimationFrame(raf); } });
  window.sdsLoader = { show, hide };
})();

/* ---------- Phone browser bar matches the page colour, light or dark ---------- */
(function () {
  const m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m);
  const paint = () => { const c = getComputedStyle(document.documentElement).getPropertyValue('--bg-page').trim(); if (c) m.content = c; };
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  paint(); addEventListener('DOMContentLoaded', paint);
})();

