// Footer newsletter form + the small toast message. Shared by every page.
(function () {
  const el = document.getElementById('toast'); let t;
  // (window.toast can also mean the #toast element itself, so check it is a function)
  if (typeof window.toast !== 'function') window.toast = function (m) {
    if (!el) return; el.textContent = m; el.classList.add('is-on');
    clearTimeout(t); t = setTimeout(() => el.classList.remove('is-on'), 2200);
  };
  const form = document.getElementById('sub'); if (!form) return;
  const em = document.getElementById('email'), msg = document.getElementById('subMsg');
  form.addEventListener('submit', e => {
    e.preventDefault(); const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em.value.trim());
    em.setAttribute('aria-invalid', !ok); msg.className = 'sub__msg t-ui-small ' + (ok ? 'ok' : 'err');
    msg.textContent = ok ? '✓ You are in. Check your inbox to confirm.' : 'Enter a valid email, like you@iitr.ac.in';
    if (ok) em.value = '';
  });
  em.addEventListener('input', () => { em.removeAttribute('aria-invalid'); msg.textContent = ''; });
})();
