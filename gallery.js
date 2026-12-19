(() => {
  const wall = document.querySelector(".photo-wall");
  const toggle = document.querySelector(".wall-toggle");
  if (!wall || !toggle) return;

  // A single portrait can stay in its original frame without clones or controls.
  const portraits = Array.from(wall.querySelectorAll("img"));
  if (portraits.length < 2) return;
  toggle.hidden = false;
  const mobile = matchMedia("(max-width: 700px)");
  const rows = [];
  let lastWidth = 0;

  function makeRow(offset) {
    const row = document.createElement("div");
    const track = document.createElement("div");
    const group = document.createElement("div");
    row.className = "wall-row";
    track.className = "wall-track";
    group.className = "wall-group";
    // Announce each portrait once, even though the wall loops.
    if (offset) row.setAttribute("aria-hidden", "true");
    for (let i = 0; i < portraits.length; i++) {
      const tile = document.createElement("div");
      tile.className = "wall-tile";
      const img = portraits[(i + offset) % portraits.length].cloneNode(true);
      img.loading = "eager";
      tile.append(img);
      group.append(tile);
    }
    track.append(group);
    row.append(track);
    wall.append(row);
    rows.push({ track, group });
  }

  function fitRows() {
    const width = wall.clientWidth;
    if (!width || width === lastWidth) return;
    const loopWidth = rows[0].group.getBoundingClientRect().width;
    if (!loopWidth) return;
    lastWidth = width;
    // One full set scrolls past, with enough extra sets to cover the viewport.
    const copies = 1 + Math.ceil(width / loopWidth);
    rows.forEach(({ track, group }, r) => {
      while (track.childElementCount < copies) {
        const copy = group.cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        track.append(copy);
      }
      while (track.childElementCount > copies) track.lastElementChild.remove();
      // Retain the original 390px mobile pace on both desktop and mobile.
      const referenceWidth = 9 * (175.5 * (1 - .22 / 3) + 4);
      const speed = referenceWidth / (65 + r * 9);
      track.style.setProperty("--distance", -loopWidth + "px");
      track.style.setProperty("--duration", loopWidth / speed + "s");
    });
  }

  function render() {
    wall.replaceChildren();
    rows.length = 0;
    lastWidth = 0;
    makeRow(0);
    if (portraits.length >= 4) makeRow(Math.floor(portraits.length / 2));
    if (!mobile.matches && portraits.length >= 6) makeRow(Math.ceil(portraits.length * .75));
    fitRows();
  }

  toggle.addEventListener("click", () => {
    const paused = wall.classList.toggle("is-paused");
    toggle.setAttribute("aria-pressed", String(paused));
    toggle.textContent = paused ? "Play photos" : "Pause photos";
  });
  // Ignore mobile browser toolbar changes. Only a layout breakpoint rebuilds the rows.
  if (mobile.addEventListener) mobile.addEventListener("change", render);
  else mobile.addListener(render);
  render();
  if ("IntersectionObserver" in window) {
    const visibility = new IntersectionObserver(([entry]) => {
      wall.classList.toggle("is-offscreen", !entry.isIntersecting);
    }, { rootMargin: "160px 0px" });
    visibility.observe(wall);
  }
  if ("ResizeObserver" in window) new ResizeObserver(fitRows).observe(wall);
  else window.addEventListener("resize", fitRows, { passive: true });
})();
