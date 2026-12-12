(() => {
  const wall = document.querySelector('#photos .photo-wall');
  if (!wall) return;
  const tiles = [...wall.querySelectorAll('.wall-tile')];
  const dialog = document.querySelector('.wall-lightbox');
  const enlarged = dialog.querySelector('img');
  wall.addEventListener('click', e => {
    const tile = e.target.closest('.wall-tile'); if (!tile) return;
    const img = tile.querySelector('img'); enlarged.src = img.src; enlarged.alt = img.alt;
    dialog.showModal();
  });
  dialog.querySelector('button').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  tiles.forEach((tile, i) => {
    const angle = (i * 2.399963 + Math.random() * .65) % (Math.PI * 2);
    const distance = 55 + Math.random() * 65;
    tile.style.setProperty('--x', `${Math.cos(angle) * distance}px`);
    tile.style.setProperty('--y', `${Math.sin(angle) * distance}px`);
    tile.style.setProperty('--r', `${Math.random() * 20 - 10}deg`);
  });
  let frame = 0;
  let nextStart = 0;
  function reveal() {
    frame = 0;
    const columns = getComputedStyle(wall).gridTemplateColumns.split(/\s+/).length;
    const rows = Math.ceil(tiles.length / columns);
    const now = performance.now();
    let delay = Math.max(0, nextStart - now);
    for (let r = 0; r < rows; r++) {
      const row = tiles.slice(r * columns, (r + 1) * columns);
      if (row[0].getBoundingClientRect().top > innerHeight * .92) break;
      const pending = row.filter(tile => !tile.classList.contains('is-in'));
      if (!pending.length) continue;
      pending.forEach((tile, i) => {
        tile.style.setProperty('--delay', `${delay + i * 110}ms`);
        tile.classList.add('is-in');
      });
      delay += 350 + (pending.length - 1) * 110;
      nextStart = now + delay;
    }
    if (tiles.every(tile => tile.classList.contains('is-in'))) {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    }
  }
  function schedule() { if (!frame) frame = requestAnimationFrame(reveal); }
  wall.classList.add('is-armed');
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  schedule();
})();
