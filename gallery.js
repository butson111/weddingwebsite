(() => {
  const wall = document.querySelector('.photo-wall');
  if (!wall) return;
  const mobile = matchMedia('(max-width: 700px)');
  const toggle = document.querySelector('.wall-toggle');
  const dialog = document.querySelector('.wall-lightbox');
  const enlarged = dialog.querySelector('img');
  let paused = false;
  function sync() { wall.classList.toggle('is-paused', paused || dialog.open); toggle.setAttribute('aria-pressed', String(paused)); toggle.textContent = paused ? 'Play photos' : 'Pause photos'; }
  function render() {
    const rows = mobile.matches ? 2 : 3;
    const perRow = 18 / rows;
    wall.replaceChildren();
    for (let r=0; r<rows; r++) {
      const row = document.createElement('div'); row.className = 'wall-row';
      const track = document.createElement('div'); track.className = 'wall-track'; track.style.setProperty('--duration', `${(mobile.matches ? 65 : 55) + r*9}s`);
      const group = document.createElement('div'); group.className = 'wall-group';
      const repeats = Math.max(1, Math.ceil((window.innerWidth + 350) / (perRow * (mobile.matches ? 120 : 185))));
      for(let k=0;k<perRow*repeats;k++) {
        const n = r*perRow + k%perRow + 1;
        const tile = document.createElement('button'); tile.type='button'; tile.className='wall-tile'; tile.setAttribute('aria-label', `View photo ${n}`);
        const img = document.createElement('img'); img.src=`./images/our-photo-${String(n).padStart(2,'0')}.webp`; img.alt=`Wedding photo ${n}`; img.decoding='async';
        tile.append(img); group.append(tile);
        if(k>=perRow) {tile.tabIndex=-1; tile.setAttribute('aria-hidden','true');}
      }
      const duplicate=group.cloneNode(true); duplicate.setAttribute('aria-hidden','true'); duplicate.querySelectorAll('button').forEach(b=>b.tabIndex=-1);
      track.append(group,duplicate); row.append(track); wall.append(row);
    }
  }
  wall.addEventListener('click', e=>{const tile=e.target.closest('.wall-tile'); if(!tile)return; const img=tile.querySelector('img'); enlarged.src=img.src; enlarged.alt=img.alt; dialog.showModal(); sync();});
  dialog.querySelector('button').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',sync);
  toggle.addEventListener('click',()=>{paused=!paused;sync();});
  let timer; window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(render,180);});
  render(); sync();
})();
