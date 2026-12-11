// Footer sun dial: a small arc with the sun (by day) or the moon (by night) where it is right now,
// what the page is following, and a way back to the sun after choosing light or dark by hand.
(function () {
  const box = document.getElementById('sky'); if (!box || !window.sdsSky) return;
  const body = box.querySelector('.sky__body'), text = box.querySelector('.sky__text'), follow = box.querySelector('[data-follow-sun]');
  const fmt = h => { h = ((h % 24) + 24) % 24; const m = Math.round(h * 60); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  let first = true;
  function paint() {
    const s = window.sdsSky(), st = window.sdsThemeState();
    const a = Math.PI * s.p, x = 32 - 26 * Math.cos(a), y = 26 - 18 * Math.sin(a);
    box.classList.toggle('is-night', !s.day);
    body.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
    if (first) { first = false; body.style.transition = 'none'; body.style.transform = `translate(6px, 26px)`; body.getBoundingClientRect(); body.style.transition = ''; requestAnimationFrame(() => body.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`); }
    const next = s.day ? `sunset ${fmt(s.set)}` : `sunrise ${fmt(s.rise)}`;
    text.textContent = st.hand ? `${st.theme === 'dark' ? 'Dark' : 'Light'} by hand until ${next}` : `${s.day ? 'Light' : 'Dark'} until ${next}`;
    follow.hidden = !st.hand;
    box.title = `Follows the sun where you are: sunrise ${fmt(s.rise)}, sunset ${fmt(s.set)}, your time`;
  }
  addEventListener('skychange', paint); paint();
})();
