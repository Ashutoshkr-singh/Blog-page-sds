// Card width tuner. Open the home page with ?tune at the end of the address to show it.
// Drag the sliders to try card widths and gaps live; "Copy" puts the two values on the clipboard.
(function () {
  if (!/[?&]tune\b/.test(location.search)) return;
  const list = document.getElementById('posts'); if (!list) return;
  const saved = JSON.parse(localStorage.getItem('sds-tune') || 'null') || { w: 372, g: 40 };
  const box = document.createElement('div'); box.className = 'tune t-ui-small';
  box.innerHTML = `
    <label><span>Card width <b id="tw"></b></span><input type="range" min="340" max="460" step="4" id="tuneW"></label>
    <label><span>Gap between cards <b id="tg"></b></span><input type="range" min="16" max="72" step="4" id="tuneG"></label>
    <div class="tune__row"><button type="button" id="tuneReset">Reset</button><button type="button" id="tuneCopy">Copy</button></div>`;
  document.body.appendChild(box);
  const w = box.querySelector('#tuneW'), g = box.querySelector('#tuneG');
  function apply() {
    list.style.setProperty('--card-w', w.value + 'px'); list.style.setProperty('--card-gap', g.value + 'px');
    // show what the card really measures (the screen can be too narrow for the width asked for)
    requestAnimationFrame(() => { const c = document.querySelector('#grid .card'), r = c ? c.offsetWidth : +w.value; box.querySelector('#tw').textContent = r + 'px' + (r < +w.value - 1 ? ' (most that fits)' : ''); });
    box.querySelector('#tg').textContent = g.value + 'px';
    localStorage.setItem('sds-tune', JSON.stringify({ w: +w.value, g: +g.value }));
  }
  w.value = saved.w; g.value = saved.g; apply();
  w.addEventListener('input', apply); g.addEventListener('input', apply);
  box.querySelector('#tuneReset').addEventListener('click', () => { w.value = 372; g.value = 40; apply(); });
  box.querySelector('#tuneCopy').addEventListener('click', async e => {
    const c = document.querySelector('#grid .card'), text = `card width ${c ? c.offsetWidth : w.value}px, gap ${g.value}px, screen ${innerWidth}px`;
    try { await navigator.clipboard.writeText(text); e.target.textContent = 'Copied'; } catch (err) { e.target.textContent = text; }
    setTimeout(() => { e.target.textContent = 'Copy'; }, 1600);
  });
})();
