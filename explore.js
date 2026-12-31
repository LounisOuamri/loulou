"use strict";

// Les deux vues restent dans la boîte de dialogue. Une fiche peut donc
// restituer la sélection, la position et le focus sans recharger le catalogue.
function inspectFilm(button) {
  const panel = $("content").firstElementChild;
  const y = dialog.scrollTop;
  detail(
    byId.get(button.dataset.id),
    () => {
      openDialog(panel);
      dialog.scrollTop = y;
      button.focus({ preventScroll: true });
    },
    Array.from(panel.querySelectorAll("[data-id]"), (b) =>
      byId.get(b.dataset.id),
    ),
  );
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
  let differences = false;
  function render() {
    const [a, b] = pair;
    const common = new Set();
    const facts = [
      [tr("Réalisation", "Director"), (f) => namesOf(f.director)],
      ["Genres", (f) => (f.genres || []).map(genreName)],
      [tr("Distribution", "Cast"), (f) => namesOf(f.cast)],
      [tr("Pays de production", "Production countries"), countries],
    ];
    if (a.saga || b.saga)
      facts.push([tr("Saga", "Series"), (f) => (f.saga ? [f.saga] : [])]);
    const rows = facts.map(([title, get]) => {
      const values = pair.map((f) => [...new Set(get(f))]);
      const matches = values[0].filter((v) => values[1].includes(v));
      for (const value of matches) common.add(value);
      return { title, values, matches };
    });
    const numeric = [
      [
        "rating",
        tr("Note du catalogue", "Catalog rating"),
        (f) => "★ " + rating(f) + " / 10",
        (d) => rating({ rating: d }) + " pt",
      ],
      [
        "year",
        tr("Année de sortie", "Release year"),
        (f) => f.year,
        (d) => d + (d === 1 ? tr(" an", " year") : tr(" ans", " years")),
      ],
      [
        "minutes",
        tr("Durée", "Runtime"),
        (f) => duration(f.minutes),
        (d) => d + " min",
      ],
    ];
    const figures = numeric
      .map(([key, title, format, unit]) => {
        const known = a[key] != null && b[key] != null;
        const gap = known ? Math.abs(a[key] - b[key]) : null;
        if (gap === 0) common.add(title + " · " + format(a));
        const cells = pair.map(
          (f) =>
            `<dd>${f[key] == null ? "—" : format(f)}${gap > 0 && f[key] > Math.min(a[key], b[key]) ? `<span class="delta">+${unit(gap)}</span>` : ""}</dd>`,
        );
        return `<div class="numeric ${key === "rating" ? "score" : ""}"><dt>${title}</dt>${cells.join("")}</div>`;
      })
      .join("");
    function renderDetails() {
      return rows
        .map(({ title, values, matches }) => {
          const visible = values.map((list) =>
            list.filter((v) => !differences || !matches.includes(v)),
          );
          if (differences && !visible.flat().length) return "";
          const cells = visible
            .map(
              (items, i) =>
                `<dd>${items.map((v) => (matches.includes(v) ? `<mark>${esc(v)}</mark>` : esc(v))).join(" · ") || (values[i].length ? "—" : tr("Non renseigné", "Unknown"))}</dd>`,
            )
            .join("");
          return `<div><dt>${title}</dt>${cells}</div>`;
        })
        .join("");
    }
    function updateRows() {
      const table = view.querySelector("dl");
      table.innerHTML = figures + renderDetails();
      numeric.forEach(
        ([key], i) =>
          (table.children[i].hidden = differences && a[key] === b[key]),
      );
      $("sharedFacts").hidden = differences;
      $("differenceMode").setAttribute("aria-pressed", differences);
      $("noGap").hidden = !!table.querySelector("div:not([hidden])");
    }
    view.innerHTML = `<div class="duo">${pair.map((f) => `<button data-id="${f.id}">${poster(f, true)}<strong>${esc(filmTitle(f))}</strong></button>`).join("")}
      ${pair.map((f, i) => `<button class="pill glass" data-change="${i}" aria-label="${change} · ${esc(filmTitle(f))}">${icon("search")}${change}</button>`).join("")}
      </div>
      <section id="sharedFacts"><h3>${tr("En commun", "In common")}</h3>${common.size ? `<ul>${[...common].map((v) => `<li>${esc(v)}</li>`).join("")}</ul>` : `<p>${tr("Aucun point commun dans les données disponibles.", "No matches in the available details.")}</p>`}</section>
      <button id="differenceMode">${tr("Différences uniquement", "Differences only")}</button>
      <dl></dl><p id="noGap" hidden>${tr("Aucune différence dans les données disponibles.", "No differences in the available details.")}</p>`;
    $("differenceMode").onclick = () => {
      differences = !differences;
      updateRows();
    };
    updateRows();
  }
  function filter() {
    const query = normalize(input.value);
    const pool = library.filter((f) => !pair.includes(f));
    let matches = pool.filter((f) => searchable.get(f.id).includes(query));
    if (query && !matches.length)
      matches = similarSearch(pool, query.split(" "));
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
              `<button data-pick="${f.id}"><strong>${esc(filmTitle(f))}</strong><small>${f.year || "—"}</small>${icon("chevron-right")}</button>`,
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
    if (!button.hasAttribute("data-change")) return;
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
