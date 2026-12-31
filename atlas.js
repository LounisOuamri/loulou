"use strict";

// Charger les contours locaux à la première ouverture des statistiques.
let worldLoading;
function worldOutlines() {
  if (!worldLoading)
    worldLoading = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "data/world.js?v=atlas";
      script.onload = () => resolve(window.vaultWorld);
      script.onerror = () => {
        worldLoading = null;
        reject(new Error("world"));
      };
      document.head.append(script);
    });
  return worldLoading;
}

let selectedOrigin = "";
function renderAtlas() {
  const groups = new Map();
  for (const film of moviesOnly) {
    for (const country of new Set(productionOrigins(film))) {
      if (!groups.has(country)) groups.set(country, []);
      groups.get(country).push(film);
    }
  }
  const panel = $("atlas");
  panel.hidden = !groups.size;
  if (!groups.size) return;
  const label = (key) =>
    tr(Object.hasOwn(countryLabels, key) ? countryLabels[key] : key, key);
  const keys = [...groups.keys()].sort((a, b) =>
    label(a).localeCompare(label(b), language),
  );
  if (!groups.has(selectedOrigin))
    selectedOrigin = keys.reduce((a, b) =>
      groups.get(b).length > groups.get(a).length ? b : a,
    );
  const title = tr("Le cinéma autour du monde", "Cinema around the world");
  panel.innerHTML = `<div class="atlas-heading"><h3 id="atlas-title">${icon("globe")}${title}</h3>
    <span>${keys.length} ${tr("pays et territoires", "countries and territories")}</span></div>
    <div class="atlas-body">
      <div class="atlas-frame">
        <div id="atlasCanvas"></div>
        <div class="atlas-legend"><span>1</span><i></i><span>50+ films</span></div>
        <div class="atlas-controls">
          <button id="zoomOut" aria-label="${tr("Zoom arrière", "Zoom out")}" disabled>−</button>
          <button id="zoomReset" aria-label="${tr("Recentrer la carte", "Reset map")}" disabled>1×</button>
          <button id="zoomIn" aria-label="${tr("Zoom avant", "Zoom in")}">+</button>
        </div>
        <span id="atlasHint" hidden></span>
      </div>
      <div class="atlas-info">
        <label for="originPicker">${tr("Pays de production", "Production country")}</label>
        <select id="originPicker">${keys.map((k) => `<option value="${escapeText(k)}">${escapeText(label(k))}</option>`).join("")}</select>
        <div id="originPreview" aria-live="polite"></div>
        <button class="pill primary" id="originFilms"></button>
      </div>
    </div>
    <p>${tr("Chaque coproduction compte pour chacun de ses pays.", "Co-productions count once for each country involved.")}</p>`;
  const host = $("atlasCanvas"),
    picker = $("originPicker"),
    hint = $("atlasHint");
  const zooms = [1, 2, 4, 8];
  let svg,
    zoom = 0,
    x = 720,
    y = 300,
    active;
  const shapes = new Map();
  function focusPoint() {
    const b = active.getBBox();
    // Les territoires éloignés décalent le centre de certaines emprises.
    return (
      new Map([
        ["United States", [353, 196]],
        ["France", [728, 164]],
        ["Russia", [1033, 109]],
        ["Norway", [753, 107]],
        ["New Zealand", [1352, 518]],
        ["Fiji", [1427, 418]],
      ]).get(selectedOrigin) || [b.x + b.width / 2, b.y + b.height / 2]
    );
  }
  function locator() {
    const marker = svg.querySelector(".atlas-locator");
    marker.setAttribute("visibility", "hidden");
    if (!active) return;
    const [cx, cy] = focusPoint();
    const bounds = active.getBoundingClientRect();
    if (
      Math.min(bounds.width, bounds.height) > 32 &&
      selectedOrigin !== "France"
    )
      return;
    marker.setAttribute("cx", cx);
    marker.setAttribute("cy", cy);
    marker.setAttribute(
      "r",
      Math.min(48, (13 * 1440) / Math.max(svg.clientWidth, 1)) / zooms[zoom],
    );
    marker.setAttribute("visibility", "visible");
  }
  function position() {
    const scale = zooms[zoom],
      w = 1440 / scale,
      h = 600 / scale;
    x = Math.max(w / 2, Math.min(1440 - w / 2, x));
    y = Math.max(h / 2, Math.min(600 - h / 2, y));
    svg.setAttribute("viewBox", `${x - w / 2} ${y - h / 2} ${w} ${h}`);
    svg.classList.toggle("zoomed", zoom > 0);
    $("zoomReset").textContent = scale + "×";
    $("zoomOut").disabled = $("zoomReset").disabled = zoom === 0;
    $("zoomIn").disabled = zoom === zooms.length - 1;
  }
  function changeZoom(i, center = false) {
    zoom = i;
    if (center && active) [x, y] = focusPoint();
    position();
    locator();
  }
  function choose(key, recenter = false) {
    selectedOrigin = key;
    picker.value = key;
    const batch = groups.get(key).sort(sorts.rating);
    const rated = batch.filter((f) => f.rating != null);
    const average = rated.length
      ? rating({
          rating: rated.reduce((n, f) => n + f.rating, 0) / rated.length,
        })
      : "—";
    const best = batch[0];
    $("originPreview").innerHTML =
      `<div><strong>${filmCount(batch.length)}</strong><span>${tr("Moy.", "Avg.")} ★ ${average} / 10</span></div>
      <button data-id="${best.id}">${poster(best)}<span><small>${rated.length ? tr("Le mieux noté", "Top rated") : tr("À découvrir", "Discover")}</small>
      <b>${escapeText(filmTitle(best))}</b><small>${[best.year, best.rating != null ? "★ " + rating(best) : ""].filter(Boolean).join(" · ")}</small></span>${icon("chevron-right")}</button>`;
    $("originPreview").querySelector("button").onclick = () =>
      detail(best, null, batch);
    $("originFilms").textContent = tr(
      batch.length === 1 ? "Voir le film" : "Voir les films",
      batch.length === 1 ? "View movie" : "View movies",
    );
    $("originFilms").onclick = () => statSelection(label(key), batch);
    active?.classList.remove("chosen");
    active = shapes.get(key);
    active?.classList.add("chosen");
    if (svg) {
      if (recenter) changeZoom(zoom, true);
      else locator();
    }
  }
  picker.onchange = () => choose(picker.value, true);
  choose(selectedOrigin);
  worldOutlines()
    .then((world) => {
      if (!host.isConnected) return;
      const color = (n) =>
        n >= 50 ? 5 : n >= 15 ? 4 : n >= 6 ? 3 : n >= 2 ? 2 : 1;
      const entry = (key) =>
        groups.has(key)
          ? `data-origin="${escapeText(key)}" class="land-${color(groups.get(key).length)}"`
          : "";
      // Points pour les territoires absents de ce niveau de détail et l’ancienne RFA.
      const points = {
        "Hong Kong": [1168, 261],
        Malta: [775, 206],
        Monaco: [747, 175],
        "West Germany": [746, 147],
      };
      host.innerHTML = `<svg aria-hidden="true" viewBox="0 0 1440 600">
      ${Object.entries(world)
        .map(([key, d]) => `<path ${entry(key)} d="${d}"/>`)
        .join("")}
      ${Object.entries(points)
        .filter(([key]) => groups.has(key))
        .map(
          ([key, [cx, cy]]) =>
            `<circle ${entry(key)} cx="${cx}" cy="${cy}" r="5"/>`,
        )
        .join("")}
      <circle class="atlas-locator" pointer-events="none" visibility="hidden"/>
    </svg>`;
      svg = host.firstElementChild;
      for (const node of svg.querySelectorAll("[data-origin]"))
        shapes.set(node.dataset.origin, node);
      active = shapes.get(selectedOrigin);
      active?.classList.add("chosen");
      locator();
      $("zoomIn").onclick = () => changeZoom(zoom + 1, !zoom);
      $("zoomOut").onclick = () => changeZoom(zoom - 1);
      $("zoomReset").onclick = () => changeZoom(0);
      let drag,
        moved = false;
      svg.onpointerdown = (e) => {
        moved = false;
        if (!zoom || !e.isPrimary) return;
        drag = {
          id: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          x,
          y,
          ratio: 1440 / svg.clientWidth / zooms[zoom],
        };
      };
      svg.onpointermove = (e) => {
        if (drag && drag.id === e.pointerId) {
          const dx = e.clientX - drag.startX,
            dy = e.clientY - drag.startY;
          if (!moved && Math.hypot(dx, dy) < 5) return;
          moved = true;
          hint.hidden = true;
          svg.setPointerCapture(e.pointerId);
          x = drag.x - dx * drag.ratio;
          y = drag.y - dy * drag.ratio;
          position();
          return;
        }
        const key = e.target.dataset.origin;
        hint.hidden = !key || e.pointerType === "touch";
        if (hint.hidden) return;
        hint.textContent =
          label(key) + " · " + filmCount(groups.get(key).length);
        const rect = host.getBoundingClientRect();
        hint.style.left =
          Math.max(
            4,
            Math.min(
              rect.width - hint.offsetWidth - 4,
              e.clientX - rect.left + 12,
            ),
          ) + "px";
        hint.style.top = Math.max(4, e.clientY - rect.top - 42) + "px";
      };
      svg.onpointerleave = () => (hint.hidden = true);
      svg.onpointercancel = svg.onpointerup = () => (drag = null);
      svg.onclick = (e) => {
        const key = e.target.dataset.origin;
        if (!moved && key) choose(key);
      };
    })
    .catch(() => {
      if (!host.isConnected) return;
      host.textContent = tr(
        "Carte indisponible. Choisis un pays dans la liste.",
        "Map unavailable. Select a country from the list.",
      );
      panel.querySelector(".atlas-controls").hidden = true;
    });
}
