// Light / dark theme. Switches the Roles tokens by setting data-theme on <html>.
// Uses a circular "reveal" from the button (View Transitions API) where the browser supports it.
(function () {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let theme = 'light';
  try { theme = localStorage.getItem('sds-theme') || 'light'; } catch (e) {}

  function apply(t) {
    theme = t; root.dataset.theme = t;
    document.querySelectorAll('[data-theme-label]').forEach(el => el.textContent = t === 'dark' ? 'Dark' : 'Light');
    document.querySelectorAll('.theme-toggle').forEach(b => b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'));
    try { localStorage.setItem('sds-theme', t); } catch (e) {}
    dispatchEvent(new Event('themechange'));
  }

  window.toggleTheme = function (e) {
    const next = theme === 'dark' ? 'light' : 'dark';
    if (!document.startViewTransition || reduced) { apply(next); return; }
    const r = e && e.currentTarget ? e.currentTarget.getBoundingClientRect() : null;
    const x = r ? r.left + r.width / 2 : innerWidth - 40, y = r ? r.top + r.height / 2 : 40;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => apply(next));
    vt.ready.then(() => {
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::view-transition-new(root)' });
    });
  };
  apply(theme);
  document.addEventListener('click', e => { const b = e.target.closest('.theme-toggle, #theme'); if (b) window.toggleTheme({ currentTarget: b }); });
})();
