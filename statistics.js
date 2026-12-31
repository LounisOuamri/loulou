"use strict";

// Les sélections partent des mêmes fiches que les chiffres et les graphiques.
function statSelection(title, items) {
  const ordered = [...items].sort(sorts.rating);
  const selection = document.createElement("article");
  selection.className = "stat-selection";
  selection.innerHTML = `<p class="selection-count">${filmCount(ordered.length)}</p>
    <h2 id="dialog-title">${escapeText(title)}</h2>
    <div class="selection-grid">${ordered.map((film) => card(film, false, true, 160)).join("")}</div>`;
  selection.onclick = (event) => {
    const btn = event.target.closest("[data-id]");
    if (!btn) return;
    const y = dialog.scrollTop;
    // Réutiliser la grille et ses affiches au retour, même pour plusieurs centaines de films.
    detail(
      byId.get(btn.dataset.id),
      () => {
        openDialog(selection);
        btn.focus({ preventScroll: true });
        dialog.scrollTop = y;
      },
      ordered,
    );
    dialog.querySelector("form button").focus({ preventScroll: true });
  };
  openDialog(selection);
}
function filmCount(n) {
  return n + (n === 1 ? " film" : " films");
}

function renderRanking(title, symbol, rows, select, description, all = false) {
  const lines = (all ? rows : rows.slice(0, 6)).map(
    ([label, n], i) => `<button class="stat-line" data-row="${i}">
    <small>${String(i + 1).padStart(2, "0")}</small>
    <span>${escapeText(label)}</span><b>${n}</b>${icon("chevron-right")}
    <i style="--portion:${(n / rows[0][1]) * 100}%"></i>
    </button>`,
  );
  const panel = document.createElement("section");
  panel.className = "stat-panel ranking";
  panel.innerHTML = `<h3>${icon(symbol)}${title}</h3><p>${description}</p>
    ${lines.slice(0, 6).join("")}
    ${all && lines.length > 6 ? `<details><summary>${tr("Voir tous les pays", "Show all countries")} (${lines.length})</summary>${lines.slice(6).join("")}</details>` : ""}`;
  panel.onclick = (e) => {
    const row = e.target.closest("button[data-row]");
    if (!row) return;
    const [name] = rows[Number(row.dataset.row)];
    statSelection(
      name,
      moviesOnly.filter((f) => select(f).includes(name)),
    );
  };
  return panel;
}

function renderChart(mode) {
  const eras = mode === "decades";
  const bins = eras
    ? [...new Set(moviesOnly.filter((f) => f.year).map(decade))].sort(
        (a, b) => a - b,
      )
    : Array.from({ length: 10 }, (_, n) => n);
  const group = (key) =>
    moviesOnly.filter((f) =>
      eras
        ? f.year && decade(f) === key
        : f.rating != null && Math.min(9, Math.floor(f.rating)) === key,
    );
  const sets = bins.map(group);
  const peak = Math.max(1, ...sets.map((set) => set.length));
  const total = sets.reduce((sum, set) => sum + set.length, 0);
  const label = (n) =>
    eras
      ? tr("Années " + n, n + "s")
      : n + " – " + (n === 9 ? "10" : n + tr(",9", ".9")) + " / 10";
  const chart = $("distribution");
  chart
    .querySelectorAll("[data-mode]")
    .forEach((btn) =>
      btn.setAttribute("aria-pressed", btn.dataset.mode === mode),
    );
  const bars = chart.querySelector(".bars");
  bars.style.setProperty("--bin-count", bins.length);
  bars.replaceChildren(
    ...bins.map((key, i) => {
      const n = sets[i].length;
      const btn = document.createElement("button");
      const pct = (n / (total || 1)).toLocaleString(language, {
        style: "percent",
        maximumFractionDigits: 1,
      });
      const short = eras
        ? "’" + String(key).slice(-2)
        : key === 9
          ? "9–10"
          : key;
      btn.dataset.summary = label(key) + " · " + filmCount(n) + " · " + pct;
      btn.innerHTML = `<b>${n}</b><span style="height:${(n / peak) * 72}%"></span><small>${short}</small><em class="read-extra"> · ${btn.dataset.summary}</em>`;
      return btn;
    }),
  );
  let pinned = sets.findIndex((set) => set.length === peak);
  function show(i) {
    const active = bars.children[i];
    $("rangeSummary").textContent = active?.dataset.summary || "";
    for (const btn of bars.children)
      btn.classList.toggle("lit-bar", btn === active);
    $("showRange").disabled = !sets[i]?.length;
    $("showRange").onclick = () =>
      statSelection(
        eras ? label(bins[i]) : tr("Notes", "Ratings") + " · " + label(bins[i]),
        sets[i],
      );
  }
  function pin(i) {
    pinned = i;
    Array.from(bars.children).forEach((btn, j) =>
      btn.setAttribute("aria-pressed", i === j),
    );
    show(i);
  }
  Array.from(bars.children).forEach((btn, i) => {
    btn.onpointerenter = () => show(i);
    btn.onfocus = () => show(i);
    btn.onblur = () => show(pinned);
    btn.onclick = () => pin(i);
  });
  bars.onpointerleave = () => show(pinned);
  pin(pinned);
}

let renderedStatsLanguage;
function stats() {
  // Les données restent identiques jusqu’au prochain chargement de la page.
  if (
    renderedStatsLanguage === language &&
    $("atlasCanvas")?.querySelector("[data-origin]")
  )
    return;
  const movies = moviesOnly;
  const timed = movies.filter((f) => f.minutes);
  const rated = movies.filter((f) => f.rating != null);
  const minutes = timed.reduce((sum, f) => sum + f.minutes, 0);
  const average = rated.length
    ? rating({
        rating: rated.reduce((sum, f) => sum + f.rating, 0) / rated.length,
      })
    : "—";
  const indicators = [
    ["film", tr("Films vus", "Films watched"), movies.length],
    ["clock", tr("Durée cumulée", "Total runtime"), duration(minutes)],
    ["star", tr("Note moyenne", "Average rating"), average, " / 10"],
  ];
  $("metrics").innerHTML = indicators
    .map(
      ([symbol, label, n, unit]) =>
        `<div>${icon(symbol)}<span>${label}</span><strong>${n}${unit ? `<small>${unit}</small>` : ""}</strong></div>`,
    )
    .join("");

  // Une affiche par saga dans le montage. Les titres restent lisibles hors ligne.
  const covers = [];
  for (const f of topFifty) {
    if (f.saga && covers.some((g) => g.saga === f.saga)) continue;
    covers.push(f);
    if (covers.length === 5) break;
  }
  $("replay-covers").innerHTML = [3, 1, 0, 2, 4]
    .map((i) => (covers[i] ? poster(covers[i]) : ""))
    .join("");
  $("recap").onclick = () => openRecap();

  const year = tally(
    movies.filter((f) => f.year),
    (f) => [String(f.year)],
  )[0];
  const high = rated.filter((f) => f.rating >= 8);
  const longest = timed.reduce(
    (a, b) => (!a || a.minutes < b.minutes ? b : a),
    null,
  );
  const highlights = [
    [
      tr("Durée moyenne", "Average runtime"),
      timed.length ? duration(Math.round(minutes / timed.length)) : "—",
      tr("Sur ", "Across ") + filmCount(timed.length),
    ],
    [
      tr("Films à 8/10 ou plus", "Rated 8 or higher"),
      high.length,
      rated.length
        ? Math.round((high.length * 100) / rated.length) +
          tr(" % des films notés", "% of rated films")
        : "—",
    ],
    [
      tr("Année la plus vue", "Top release year"),
      year?.[0] || "—",
      filmCount(year?.[1] || 0),
    ],
    [
      tr("Film le plus long", "Longest film"),
      longest ? duration(longest.minutes) : "—",
      longest ? filmTitle(longest) : "—",
    ],
  ];
  $("highlights").innerHTML = highlights
    .map(
      ([label, value, info]) =>
        `<div><span>${label}</span><strong>${value}</strong><small>${escapeText(info)}</small></div>`,
    )
    .join("");

  const buttons = $("distribution").querySelectorAll("[data-mode]");
  for (const button of buttons)
    button.onclick = () => renderChart(button.dataset.mode);
  renderChart(
    $("distribution").querySelector('[aria-pressed="true"][data-mode]')?.dataset
      .mode || "ratings",
  );
  const genresRanked = tally(movies, (f) => f.genres || []);
  $("genres").innerHTML = genresRanked
    .slice(0, 6)
    .map(
      ([g, n]) =>
        `<a href="#${categoryLink(g)}">
      <span>${escapeText(genreName(g))}</span>
      <i aria-hidden="true"><i style="width:${(100 * n) / genresRanked[0][1]}%"></i></i>
      <b>${n}</b>${icon("chevron-right")}
    </a>`,
    )
    .join("");

  const people = (f) => namesOf(f.cast),
    makers = (f) => namesOf(f.director);
  renderAtlas();
  const coverage = movies.filter((f) => countries(f).length).length;
  $("insights").replaceChildren(
    renderRanking(
      tr("Acteurs les plus vus", "Most watched actors"),
      "users",
      tally(movies, people),
      people,
      tr("D’après les rôles principaux.", "Based on the main cast."),
    ),
    renderRanking(
      tr("Cinéastes les plus vus", "Most watched directors"),
      "clapperboard",
      tally(movies, makers),
      makers,
      tr(
        "Un crédit par film et par cinéaste.",
        "One credit per film and director.",
      ),
    ),
    renderRanking(
      tr("Pays de production", "Production countries"),
      "globe",
      tally(movies, countries),
      countries,
      tr(
        coverage + " films, coproductions incluses.",
        coverage + " films, including co-productions.",
      ),
      true,
    ),
  );
  $("stats")
    .querySelectorAll("h3")
    .forEach((title) => title.setAttribute("aria-level", "2"));
  renderedStatsLanguage = language;
}
