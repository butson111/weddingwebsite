(() => {
  const wall = document.querySelector('.photo-wall');
  if (!wall) return;
  const mobile = matchMedia('(max-width: 700px)');
  const toggle = document.querySelector('.wall-toggle');
  let paused = false;
  function sync() { wall.classList.toggle('is-paused', paused); toggle.setAttribute('aria-pressed', String(paused)); toggle.textContent = paused ? 'Play photos' : 'Pause photos'; }
  function render() {
    const rows = mobile.matches ? 2 : 3;
    const perRow = 18 / rows;
    wall.replaceChildren();
    for (let r=0; r<rows; r++) {
      const row = document.createElement('div'); row.className = 'wall-row';
      const track = document.createElement('div'); track.className = 'wall-track'; track.style.setProperty('--duration', `${(mobile.matches ? 65 : 55) + r*9}s`);
      const group = document.createElement('div'); group.className = 'wall-group';
      const repeats = Math.max(1, Math.ceil((Math.max(window.innerWidth, mobile.matches ? 700 : 2560) + 350) / (perRow * (mobile.matches ? 120 : 185))));
      for(let k=0;k<perRow*repeats;k++) {
        const n = r*perRow + k%perRow + 1;
        const tile = document.createElement('div'); tile.className='wall-tile';
        const img = document.createElement('img'); img.src=`./images/our-photo-${String(n).padStart(2,'0')}.webp`; img.alt=`Wedding photo ${n}`; img.decoding='async';
        tile.append(img); group.append(tile);
        if(k>=perRow) {tile.setAttribute('aria-hidden','true');}
      }
      const duplicate=group.cloneNode(true); duplicate.setAttribute('aria-hidden','true');
      track.append(group,duplicate); row.append(track); wall.append(row);
    }
  }
  toggle.addEventListener('click',()=>{paused=!paused;sync();});
  // Rebuild only when the actual responsive layout changes, not when
  // mobile browser toolbars change the viewport height.
  if (mobile.addEventListener) mobile.addEventListener('change', render);
  else mobile.addListener(render);
  render(); sync();
})();
