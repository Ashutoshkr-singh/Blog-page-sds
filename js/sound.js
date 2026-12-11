// UI sounds + haptics, synthesised in the browser (no audio files).
// Modelled on a mouse-wheel ratchet: each step is a quick roll of tiny detent clicks
// (a bright tick, a short plastic ring and a soft low knock), with small random variation so it never sounds robotic.
(function () {
  let ctx = null, noise = null, bus = null, on = true;
  try { on = localStorage.getItem('sds-sound') !== 'off'; } catch (e) {}

  function ensure() {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    if (!ctx) {
      ctx = new A();
      noise = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // master bus: gentle compression keeps every click the same loudness, a high-pass removes rumble
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -8; comp.ratio.value = 4; comp.attack.value = 0.001; comp.release.value = 0.05;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 90;
      bus = ctx.createGain(); bus.gain.value = 0.9;
      bus.connect(hp).connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // browsers only allow audio after a click/key press, so warm up on the first one
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, ensure, { passive: true }));

  const jit = (v, amt) => v * (1 + (Math.random() * 2 - 1) * amt);

  // one burst of filtered noise
  function burst(t, { type = 'bandpass', freq, q = 1, gain, dur }) {
    const s = ctx.createBufferSource(); s.buffer = noise; s.playbackRate.value = jit(1, 0.08);
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.0008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 0.2); s.stop(t + dur + 0.01);
  }
  // a short decaying tone (the "body" of the plastic part)
  function ring(t, { freq, gain, dur, drop = 0.85 }) {
    const o = ctx.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * drop, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.01);
  }
  // a single detent click: tick + plastic ring + soft knock
  function detent(t, k = 1, pitch = 1) {
    burst(t, { freq: jit(7600, 0.05) * pitch, q: 3.5, gain: 0.16 * k, dur: 0.006 });       // bright tick
    burst(t, { freq: jit(3100, 0.05) * pitch, q: 9, gain: 0.09 * k, dur: 0.018 });          // plastic resonance
    ring(t, { freq: jit(1050, 0.04) * pitch, gain: 0.035 * k, dur: 0.022 });                // body
    burst(t + 0.001, { type: 'lowpass', freq: 420, q: 0.7, gain: 0.12 * k, dur: 0.02 });    // low knock (felt more than heard)
  }

  const ok = () => on && ensure() && ctx.state === 'running';
  // phones only allow vibration after the first tap, so skip it until then (avoids console errors)
  const buzz = p => { if (on && navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) { try { navigator.vibrate(p); } catch (e) {} } };

  function label() {
    document.querySelectorAll('[data-sound-label]').forEach(el => el.textContent = on ? 'On' : 'Off');
    document.querySelectorAll('#sound').forEach(b => b.setAttribute('aria-pressed', on));
  }

  window.sdsSound = {
    // one dial step = the wheel rolls over two teeth, then seats into the detent (slightly louder, lower)
    tick(i = 0) {
      if (ok()) {
        const t = ctx.currentTime + 0.005, p = 1 + i * 0.012;
        detent(t, 0.45, p * 1.04);
        detent(t + jit(0.024, 0.15), 0.6, p * 1.02);
        detent(t + jit(0.05, 0.1), 1, p);
      }
      buzz([4, 18, 6]);
    },
    // trying to go past the end: a dull, damped stop
    edge() {
      if (ok()) {
        const t = ctx.currentTime + 0.005;
        burst(t, { type: 'lowpass', freq: 700, q: 1.2, gain: 0.3, dur: 0.05 });
        ring(t, { freq: 190, gain: 0.12, dur: 0.07, drop: 0.7 });
        detent(t + 0.004, 0.35, 0.7);
      }
      buzz([10, 30, 10]);
    },
    // open a page: like pressing and releasing a mouse button
    open() {
      if (ok()) {
        const t = ctx.currentTime + 0.005;
        detent(t, 1.1, 0.78);
        detent(t + 0.075, 0.7, 1.1);
      }
      buzz(14);
    },
    // reading ruler, kept very quiet so it never gets in the way of reading:
    // level 0 = each 0.01 (a faint high tick, no vibration), 1 = each 0.10, 2 = a new section
    // speed (px/ms): reading drifts at ~0.1–0.4, a flick or skim runs at 2–6. Quiet while reading,
    // clearly audible (about 4x) when skimming, so people notice the ruler is there.
    tiny(level = 0, speed = 0) {
      const now = performance.now();
      // 0 while reading (under ~0.6 px/ms), 1 when skimming (2.5+ px/ms; a fast wheel measures ~3)
      const fast = Math.max(0, Math.min(1, (speed - 0.6) / 1.9));
      // spaced out when fast, so it reads as a ratchet, not a hiss
      if (now - (this._lt || 0) < 16 + fast * 30) return;
      this._lt = now;
      if (ok()) {
        const loud = 1 + fast * 5;                       // up to 6x (about +15 dB) when skimming
        const t = ctx.currentTime + 0.003, k = ([0.12, 0.22, 0.32][level] || 0.12) * loud;
        burst(t, { freq: jit(6800, 0.05), q: 4, gain: 0.16 * k, dur: 0.005 });                         // faint tick only
        if (level || fast > 0.25) burst(t, { freq: jit(2800, 0.05), q: 8, gain: 0.08 * k, dur: 0.014 });               // a little body on 0.10 / sections
      }
      if (level) buzz(level === 2 ? 10 : 5);            // phones: a light tap on 0.10 and on a new section only
    },
    toggle() { on = !on; try { localStorage.setItem('sds-sound', on ? 'on' : 'off'); } catch (e) {} label(); if (on) this.open(); }
  };
  document.addEventListener('click', e => { if (e.target.closest('#sound')) window.sdsSound.toggle(); });
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', label) : label();
})();
