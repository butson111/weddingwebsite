(() => {
  const wall = document.getElementById("photoWall");
  const toggle = document.querySelector(".wall-toggle");
  if (!wall || !toggle) return;

  const photos = Array.from(wall.querySelectorAll("img"));
  if (photos.length < 2) return;

  const mobile = window.matchMedia("(max-width: 700px)");
  const rows = [];
  let lastWidth = 0;

  function fitRows() {
    const width = wall.clientWidth;
    if (!width || width === lastWidth) return;
    const distances = rows.map(({ group }) => group.getBoundingClientRect().width);
    if (distances.some(distance => !distance)) return;
    lastWidth = width;

    rows.forEach(({ track, group }, i) => {
      // Each group includes one final gap so crossing the seam is invisible.
      const distance = distances[i];
      const copies = 1 + Math.ceil(width / distance);
      while (track.childElementCount < copies) {
        const copy = group.cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        track.append(copy);
      }
      while (track.childElementCount > copies) track.lastElementChild.remove();

      // Preserve the previous mobile speed in pixels per second on all screens.
      const referenceWidth = 9 * (175.5 * (1 - .22 / 3) + 4);
      const speed = referenceWidth / (65 + i * 9);
      track.style.setProperty("--distance", -distance + "px");
      track.style.setProperty("--duration", distance / speed + "s");
    });
  }

  function render() {
    const count = Math.min(mobile.matches ? 2 : 3, Math.max(1, Math.floor(photos.length / 3)));
    const fragment = document.createDocumentFragment();
    rows.length = 0;
    lastWidth = 0;
    for (let i = 0; i < count; i++) {
      const row = document.createElement("div");
      const track = document.createElement("div");
      const group = document.createElement("div");
      row.className = "wall-row";
      track.className = "wall-track";
      group.className = "wall-group";
      // Each original belongs to exactly one row, including after rotation.
      const start = Math.floor(i * photos.length / count);
      const end = Math.floor((i + 1) * photos.length / count);
      group.append(...photos.slice(start, end));
      track.append(group);
      row.append(track);
      fragment.append(row);
      rows.push({ track, group });
    }
    wall.replaceChildren(fragment);
    fitRows();
  }

  toggle.hidden = false;
  toggle.addEventListener("click", () => {
    const paused = wall.classList.toggle("is-paused");
    toggle.setAttribute("aria-pressed", String(paused));
    toggle.textContent = paused ? "Play photos" : "Pause photos";
  });

  wall.classList.add("is-looping");
  if ("IntersectionObserver" in window) {
    wall.classList.add("is-offscreen");
    let warmed = false;
    const visibility = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !warmed) {
        // Fetch the far ends of both scrolling directions before they slide in.
        wall.querySelectorAll("img").forEach(img => { img.loading = "eager"; });
        warmed = true;
      }
      wall.classList.toggle("is-offscreen", !entry.isIntersecting);
    }, { rootMargin: "300px 0px" });
    visibility.observe(wall);
  } else {
    photos.forEach(img => { img.loading = "eager"; });
  }

  render();
  // A mobile toolbar height change must never rebuild the tracks or reset their progress.
  if (mobile.addEventListener) mobile.addEventListener("change", render);
  else mobile.addListener(render);
  if ("ResizeObserver" in window) new ResizeObserver(fitRows).observe(wall);
  else window.addEventListener("resize", fitRows, { passive: true });
})();
