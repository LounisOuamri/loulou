"use strict";

// Les deux vues restent dans la boîte de dialogue. Une fiche peut donc
// restituer la sélection, la position et le focus sans recharger le catalogue.
function inspectFilm(button) {
  const panel = $("content").firstElementChild;
  const y = dialog.scrollTop;
  detail(byId.get(button.dataset.id), () => {
    openDialog(panel);
    dialog.scrollTop = y;
    button.focus({ preventScroll: true });
  });
  dialog.querySelector(".selection-back").focus({ preventScroll: true });
}

function openTimeline() {
  const groups = new Map();
  for (const f of moviesOnly) {
    if (!f.year) continue;
    if (!groups.has(f.year)) groups.set(f.year, []);
    groups.get(f.year).push(f);
  }
  const years = [...groups.keys()].sort((a, b) => a - b);
  if (!years.length) return;
  const peak = Math.max(...years.map((y) => groups.get(y).length));
  const count = (n) => n + (n === 1 ? " film" : " films");
  const label = tr("Année de sortie", "Release year");
  openDialog(`<section class="vault-panel" id="timeline">
    <small>${label}</small>
    <h2 id="dialog-title">${tr("Chronologie", "Timeline")}</h2>
    <div class="year-picker">
      <button class="round glass" id="yearBack" aria-label="${tr("Année précédente", "Previous year")}">${icon("chevron-left")}</button>
      <label><select id="releaseYear" aria-label="${label}">${years.map((y) => `<option>${y}</option>`).join("")}</select>${icon("chevron-down")}</label>
      <button class="round glass" id="yearNext" aria-label="${tr("Année suivante", "Next year")}">${icon("chevron-right")}</button>
    </div>
    <div class="year-strip">${years.map((y) => `<button data-year="${y}" aria-label="${y} · ${count(groups.get(y).length)}" aria-pressed="false"><i style="height:${6 + Math.round((41 * groups.get(y).length) / peak)}px"></i>${y}</button>`).join("")}</div>
    <p id="yearSummary" role="status"></p>
    <div class="year-films"></div>
  </section>`);
  const picker = $("releaseYear"),
    strip = $("timeline").querySelector(".year-strip");
  const buttons = [...strip.children];
  function show(i, animate = true) {
    if (!years[i]) return;
    const year = years[i];
    picker.selectedIndex = i;
    $("yearBack").disabled = i === 0;
    $("yearNext").disabled = i === years.length - 1;
    buttons.forEach((button, j) =>
      button.setAttribute("aria-pressed", i === j),
    );
    const target = buttons[i];
    strip.scrollTo({
      left: target.offsetLeft + (target.offsetWidth - strip.clientWidth) / 2,
      behavior: animate && !motion.matches ? "smooth" : "instant",
    });
    const list = groups.get(year).sort(sorts.rating);
    $("yearSummary").textContent =
      tr("Sorties de ", "Releases in ") + year + " · " + count(list.length);
    $("timeline").querySelector(".year-films").innerHTML = list
      .map(
        (f) =>
          `<button data-id="${f.id}">${poster(f)}<strong>${escapeText(filmTitle(f))}</strong><small>${f.rating == null ? "" : "★ " + rating(f)}</small></button>`,
      )
      .join("");
  }
  $("yearBack").onclick = () => show(picker.selectedIndex - 1);
  $("yearNext").onclick = () => show(picker.selectedIndex + 1);
  picker.onchange = () => show(picker.selectedIndex);
  $("timeline").onclick = (e) => {
    const button = e.target.closest("button");
    if (button?.dataset.id) inspectFilm(button);
    if (button?.dataset.year) show(buttons.indexOf(button));
  };
  show(years.length - 1, false);
}

function openCompare(first, back) {
  const library = [...moviesOnly].sort((a, b) =>
    filmTitle(a).localeCompare(filmTitle(b), language),
  );
  if (library.length < 2) return;
  first = first || byId.get("tt0816692") || library[0];
  const second = [
    byId.get("tt1375666"),
    byId.get("tt0816692"),
    ...library,
  ].find((f) => f && f !== first);
  const pair = [first, second];
  const esc = escapeText;
  const change = tr("Changer", "Change");
  const search = tr("Rechercher un film", "Search movies");
  openDialog(`<section class="vault-panel" id="compare">
    <small>${tr("Face à face", "Side by side")}</small>
    <h2 id="dialog-title">${tr("Comparer deux films", "Compare movies")}</h2>
    <div id="comparison"></div>
    <div id="filmPicker" hidden>
      <div class="find-title">${icon("search")}<input id="compareSearch" type="search" placeholder="${search}" aria-label="${search}" autocomplete="off">
      <button id="cancelPick">${tr("Annuler", "Cancel")}</button></div>
      <div id="compareList"></div><button class="pill glass" id="morePicks">${tr("Voir plus de films", "Show more movies")}</button>
    </div>
    ${back ? `<button id="compareBack" class="pill glass">${icon("chevron-left")} ${tr("Retour à la fiche", "Back to details")}</button>` : ""}
  </section>`);
  const view = $("comparison"),
    picker = $("filmPicker"),
    input = $("compareSearch"),
    list = $("compareList");
  let side = 0;
  function render() {
    const [a, b] = pair;
    const rows = [
      [
        tr("Note du catalogue", "Catalog rating"),
        (f) => (f.rating == null ? "—" : "★ " + rating(f) + " / 10"),
      ],
      [tr("Année de sortie", "Release year"), (f) => f.year],
      [tr("Durée", "Runtime"), (f) => duration(f.minutes)],
      [tr("Réalisation", "Director"), (f) => f.director],
      ["Genres", (f) => f.genres?.map(genreName).join(" · ")],
      [
        tr("Distribution", "Cast"),
        (f) => namesOf(f.cast).slice(0, 3).join(" · "),
      ],
      [
        tr("Pays de production", "Production countries"),
        (f) => countries(f).join(" · "),
      ],
    ];
    const gap = a.minutes && b.minutes ? Math.abs(a.minutes - b.minutes) : 0;
    view.innerHTML = `<div class="duo">${pair.map((f) => `<button data-id="${f.id}">${poster(f, true)}<strong>${esc(filmTitle(f))}</strong></button>`).join("")}
      ${pair.map((f, i) => `<button class="pill glass" data-change="${i}" aria-label="${change} · ${esc(filmTitle(f))}">${icon("search")}${change}</button>`).join("")}
      </div>
      <dl>${rows.map(([title, value], i) => `<div><dt>${title}${i === 2 && gap ? ` · ${gap} min ${tr("d’écart", "apart")}` : ""}</dt>${pair.map((f) => `<dd>${esc(value(f) || "—")}</dd>`).join("")}</div>`).join("")}</dl>`;
  }
  function filter() {
    const query = normalize(input.value);
    const matches = library.filter(
      (f) =>
        f !== pair[1 - side] &&
        f !== pair[side] &&
        searchable.get(f.id).includes(query),
    );
    if (query)
      matches.sort(
        (a, b) =>
          Number(normalize(filmTitle(b)).startsWith(query)) -
          Number(normalize(filmTitle(a)).startsWith(query)),
      );
    // Limiter le nombre de lignes créées à chaque frappe, tout en gardant tout le catalogue accessible.
    const more = $("morePicks");
    list.replaceChildren();
    let offset = 0;
    function append() {
      const batch = matches.slice(offset, offset + 32);
      const firstNew = list.children.length;
      list.insertAdjacentHTML(
        "beforeend",
        batch
          .map(
            (f) =>
              `<button data-pick="${f.id}"><strong>${esc(filmTitle(f))}</strong><small>${f.year}</small>${icon("chevron-right")}</button>`,
          )
          .join(""),
      );
      offset += batch.length;
      more.hidden = offset >= matches.length;
      if (firstNew) list.children[firstNew].focus();
    }
    more.onclick = append;
    append();
    if (!matches.length)
      list.innerHTML = `<p>${tr("Aucun autre film trouvé.", "No other movies found.")}</p>`;
    dialog.scrollTop = 0;
  }
  function closePicker() {
    view.hidden = false;
    picker.hidden = true;
    list.replaceChildren();
    view
      .querySelector(`[data-change="${side}"]`)
      .focus({ preventScroll: true });
  }
  input.oninput = filter;
  input.onkeydown = (e) => {
    if (e.key === "Enter") list.querySelector("button")?.click();
    if (e.key === "Escape") {
      e.preventDefault();
      closePicker();
    }
  };
  $("cancelPick").onclick = () => {
    closePicker();
    dialog.scrollTop = 0;
  };
  view.onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.dataset.id) return inspectFilm(button);
    side = Number(button.dataset.change);
    picker.hidden = false;
    view.hidden = true;
    input.value = "";
    filter();
    input.focus({ preventScroll: true });
  };
  list.onclick = (e) => {
    const button = e.target.closest("[data-pick]");
    if (!button) return;
    pair[side] = byId.get(button.dataset.pick);
    render();
    closePicker();
    dialog.scrollTop = 0;
  };
  if (back) $("compareBack").onclick = back;
  render();
}
