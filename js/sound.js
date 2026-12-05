// Small UI sounds + haptics, made in the browser (no audio files).
// Tick = a very short filtered click with a tiny tone under it. Vibration only works on phones that support it.
(function () {
  let ctx = null, on = true;
  try { on = localStorage.getItem('sds-sound') !== 'off'; } catch (e) {}

  function ensure() {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    if (!ctx) ctx = new A();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // browsers only allow sound after a click or key press, so warm up on the first one
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, ensure, { passive: true }));

  function click({ freq = 2600, q = 6, gain = 0.1, tone = 520, toneGain = 0.03, len = 0.028 } = {}) {
    if (!on) return;
    const c = ensure(); if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 6);
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(bp).connect(g).connect(c.destination); src.start(t);
    const o = c.createOscillator(), og = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * 0.72, t + 0.045);
    og.gain.setValueAtTime(toneGain, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
    o.connect(og).connect(c.destination); o.start(t); o.stop(t + 0.06);
  }
  const buzz = p => { if (on && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } };

  function label() {
    document.querySelectorAll('[data-sound-label]').forEach(el => el.textContent = on ? 'On' : 'Off');
    document.querySelectorAll('#sound').forEach(b => b.setAttribute('aria-pressed', on));
  }
  window.sdsSound = {
    tick(i = 0) { click({ freq: 2500 + i * 90, tone: 500 + i * 18 }); buzz(5); },       // one step
    edge() { click({ freq: 900, q: 2, gain: 0.18, tone: 170, toneGain: 0.07, len: 0.04 }); buzz([8, 24, 8]); }, // hit the end
    open() { click({ freq: 1800, gain: 0.12, tone: 380, toneGain: 0.05 }); buzz(14); },   // confirm
    toggle() { on = !on; try { localStorage.setItem('sds-sound', on ? 'on' : 'off'); } catch (e) {} label(); if (on) this.open(); }
  };
  document.addEventListener('click', e => { if (e.target.closest('#sound')) window.sdsSound.toggle(); });
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', label) : label();
})();
