(() => {
  const gallery = document.querySelector('.polaroid-gallery');
  if (!gallery) return;
  const originals = Array.from(gallery.querySelectorAll('.polaroid'));
  if (!originals.length) return;
  const mobile = matchMedia('(max-width: 700px)');
  const rand = (a,b) => a + Math.random() * (b-a);
  const shuffle = a => { for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a; };
  function scatter() {
    const small = mobile.matches;
    const count = small ? 18 : 24;
    // Random continuous coordinates; spread points using best-candidate sampling
    // to avoid an accidental pile in just one corner. No grid or fixed slots.
    const points = [];
    const ratio = small ? .57 : 1.47;
    for(let i=0;i<count;i++) {
      let best, score=-1;
      for(let j=0;j<9;j++) {
        const p={x:rand(1,99),y:rand(1,99)};
        const d=points.length ? Math.min(...points.map(q=>Math.hypot((p.x-q.x)*ratio,p.y-q.y))) : 1;
        if(d>score){best=p;score=d;}
      }
      points.push(best);
    }
    const photos=shuffle(Array.from({length:count},(_,i)=>i%originals.length));
    const layers=shuffle(Array.from({length:count},(_,i)=>i+1));
    const fragment=document.createDocumentFragment();
    points.forEach((p,i)=>{
      const frame=originals[photos[i]].cloneNode(true);
      frame.className='polaroid';
      frame.style.setProperty('--x',p.x+'%');
      frame.style.setProperty('--y',p.y+'%');
      frame.style.setProperty('--w',rand(small?37:19,small?57:30)+'%');
      frame.style.setProperty('--angle',rand(-29,29)+'deg');
      frame.style.setProperty('--layer',layers[i]);
      if(photos.indexOf(photos[i])!==i) frame.setAttribute('aria-hidden','true');
      fragment.append(frame);
    });
    gallery.classList.add('is-random');
    gallery.replaceChildren(fragment);
  }
  scatter();
  mobile.addEventListener('change',scatter);
})();
