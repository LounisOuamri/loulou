"use strict";

// Du plus récent au plus ancien, sans attribuer de dates inconnues.
const recentIds = [
  "tt33764258", // The Odyssey
  "tt12042730", // Project Hail Mary
  "tt0477348", // No Country for Old Men
  "tt0892769", // Dragons
  "tt35420252", // L’amour, c’est surcoté
  "tt12299608", // Mickey 17
  "tt9619824", // Final Destination: Bloodlines
];
const moviesOnly = films.filter((f) => !f.type);
const topFifty = moviesOnly
  .filter((f) => f.rating != null)
  .sort((a, b) => b.rating - a.rating)
  .slice(0, 50);
const dated = moviesOnly
  .filter((f) => f.watched)
  .sort(
    (a, b) =>
      b.watched.localeCompare(a.watched) ||
      (b.addedAt || "").localeCompare(a.addedAt || ""),
  );
const recentWatches = dated.concat(
  recentIds
    .map((id) => moviesOnly.find((f) => f.id === id))
    .filter((film) => film && !film.watched),
);
const sagas = new Map();
for (const f of moviesOnly) {
  if (!f.saga) continue;
  if (!sagas.has(f.saga)) sagas.set(f.saga, []);
  sagas.get(f.saga).push(f);
}
for (const members of sagas.values()) members.sort((a, b) => a.year - b.year);
let activeSaga = "";
let activeGenre;
function shelf() {
  switch (page) {
    case "accueil":
      return shuffledHome();
    case "category":
      return journal.filter((f) => f.genres?.includes(activeGenre));
    case "top50":
      return topFifty;
    case "recents":
      return recentWatches;
    case "saga":
      return sagas.get(activeSaga) || [];
    case "sagas":
      return journal.filter((f) => !f.type && f.saga);
    default:
      return journal;
  }
}
function shelfSetup() {
  const group = page === "sagas";
  document.querySelector(".controls").hidden = page === "categories";
  $("category-order").hidden = page !== "categories";
  $("genre").closest("label").hidden = page === "category";
  $("sort").options[0].textContent =
    page === "accueil"
      ? tr("Aléatoire", "Random order")
      : tr("Par saga (ordre de la collection)", "Grouped by series");
  $("sort").closest("label").hidden = [
    "top50",
    "recents",
    "sagas",
    "saga",
  ].includes(page);
  document.querySelector(".switch").hidden = group;
  const tab =
    page === "category"
      ? "categories"
      : page === "saga"
        ? "sagas"
        : page === "accueil"
          ? "collection"
          : page;
  document.querySelectorAll(".shelves a").forEach((el) => {
    if (el.hash === "#" + tab) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  const help = $("context");
  help.textContent =
    {
      top50: tr(
        "Les 50 films les mieux notés de la collection. À note égale, l’ordre du catalogue départage les films.",
        "The 50 highest-rated films in the collection. Ties follow catalog order.",
      ),
      recents: tr(
        "Mes derniers films, du plus récent au plus ancien.",
        "My latest watches, most recent first.",
      ),
      sagas: tr(
        "Choisis une saga pour voir les films de la collection par ordre de sortie.",
        "Choose a saga to see films from the collection in release order.",
      ),
      saga: tr("Par ordre de sortie", "In release order"),
    }[page] || "";
  if (page === "saga")
    help.innerHTML =
      '<a href="#sagas">← ' +
      tr("Toutes les sagas", "All sagas") +
      "</a> · " +
      help.textContent;
  if (page === "category")
    help.innerHTML =
      '<a href="#categories">← ' +
      tr("Toutes les catégories", "All categories") +
      "</a>";
  help.hidden = !help.textContent;
}
function categoryLink(genre) {
  return "categories/" + encodeURIComponent(genre);
}

// Réserver d'abord un visuel aux genres qui ont le moins de titres.
function renderCategories() {
  const used = new Set();
  const categories = genres
    .map((genre) => ({
      genre,
      titles: films.filter((f) => f.genres?.includes(genre)).sort(sorts.rating),
    }))
    .sort((a, b) => a.titles.length - b.titles.length);
  for (const group of categories) {
    const cover = group.titles.find((f) => !used.has(f.id)) || group.titles[0];
    group.cover = cover.id;
    used.add(cover.id);
  }
  const bySize = $("category-sort").value === "size";
  categories.sort(
    (a, b) =>
      (bySize && b.titles.length - a.titles.length) ||
      genreName(a.genre).localeCompare(genreName(b.genre), language),
  );
  $("count").textContent = categories.length + " genres";
  $("results").innerHTML = categories
    .map(({ genre, titles, cover }) => {
      const n = titles.length;
      const label = tr(
        n === 1 ? "titre" : "titres",
        n === 1 ? "title" : "titles",
      );
      return `<a class="category-card" href="#${categoryLink(genre)}">
      <img alt="" loading="lazy" decoding="async" src="https://images.metahub.space/background/medium/${encodeURIComponent(cover)}/img">
      <strong>${escapeText(genreName(genre))}</strong>
      <span>${n} ${label}</span>${icon("chevron-right")}
    </a>`;
    })
    .join("");
}
function sagaCard(name) {
  const group = sagas.get(name);
  const first = group[0],
    last = group.at(-1);
  return (
    '<a class="card saga-card" href="#saga/' +
    first.id +
    '">' +
    poster(first) +
    '<span class="saga-count">' +
    group.length +
    " " +
    (group.length > 1 ? "films" : "film") +
    '</span><span class="caption"><strong>' +
    escapeText(name) +
    "</strong><small>" +
    first.year +
    (first.year === last.year ? "" : " – " + last.year) +
    "</small></span></a>"
  );
}
const dateLabel = (f) =>
  new Date(f.watched + "T12:00:00").toLocaleDateString(
    language === "fr" ? "fr-FR" : "en-GB",
    { dateStyle: "medium" },
  );
const namesOf = (value) =>
  (value || "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => v && !/^(Jr\.|Sr\.|II|III|IV)$/.test(v));
const countryLabels = {
  Belgium: "Belgique",
  Mexico: "Mexique",
  Kuwait: "Koweït",
  "Czech Republic": "Tchéquie",
  Cambodia: "Cambodge",
  Norway: "Norvège",
  Iraq: "Irak",
  Japan: "Japon",
  Poland: "Pologne",
  "United Arab Emirates": "Émirats arabes unis",
  Hungary: "Hongrie",
  Iceland: "Islande",
  Australia: "Australie",
  Brazil: "Brésil",
  Turkey: "Turquie",
  Argentina: "Argentine",
  Malta: "Malte",
  Sweden: "Suède",
  Thailand: "Thaïlande",
  "United Kingdom": "Royaume-Uni",
  India: "Inde",
  Italy: "Italie",
  Spain: "Espagne",
  "New Zealand": "Nouvelle-Zélande",
  Morocco: "Maroc",
  "United States": "États-Unis",
  Finland: "Finlande",
  Lebanon: "Liban",
  China: "Chine",
  Colombia: "Colombie",
  Libya: "Libye",
  Taiwan: "Taïwan",
  Russia: "Russie",
  "West Germany": "Allemagne de l’Ouest",
  "South Korea": "Corée du Sud",
  Tunisia: "Tunisie",
  Mauritania: "Mauritanie",
  Jordan: "Jordanie",
  Bulgaria: "Bulgarie",
  Algeria: "Algérie",
  "South Africa": "Afrique du Sud",
  Ireland: "Irlande",
  Austria: "Autriche",
  Netherlands: "Pays-Bas",
  Switzerland: "Suisse",
  Germany: "Allemagne",
};
function countries(f) {
  const value = f.country || (typeof origins !== "undefined" && origins[f.id]);
  return namesOf(value).map((c) =>
    tr(Object.hasOwn(countryLabels, c) ? countryLabels[c] : c, c),
  );
}
function suggestFilms(f) {
  const actors = namesOf(f.cast),
    directors = namesOf(f.director);
  return moviesOnly
    .filter((m) => m.id !== f.id)
    .map((m) => {
      const score =
        (m.saga && m.saga === f.saga ? 10 : 0) +
        namesOf(m.director).filter((n) => directors.includes(n)).length * 4 +
        namesOf(m.cast).filter((n) => actors.includes(n)).length * 2 +
        (m.genres || []).filter((g) => f.genres?.includes(g)).length;
      return { m, score };
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score || b.m.rating - a.m.rating)
    .slice(0, 4)
    .map((x) => x.m);
}
function suggestions(f) {
  const others = suggestFilms(f);
  if (!others.length) return "";
  return (
    '<section class="similar"><h3>' +
    tr("Dans le même esprit", "You may also like") +
    "</h3><div>" +
    others
      .map(
        (m) =>
          '<button data-suggestion="' +
          m.id +
          '">' +
          poster(m) +
          "<strong>" +
          escapeText(filmTitle(m)) +
          "</strong></button>",
      )
      .join("") +
    "</div></section>"
  );
}
function tally(list, values) {
  const counts = new Map();
  for (const film of list)
    for (const key of new Set(values(film)))
      counts.set(key, (counts.get(key) || 0) + 1);
  return [...counts].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], language),
  );
}
function ranking(title, rows, description, all = false) {
  const lines = rows.map(
    ([label, n]) =>
      '<div class="stat-line"><span>' +
      escapeText(label) +
      '</span><meter min="0" max="' +
      rows[0][1] +
      '" value="' +
      n +
      '" aria-label="' +
      escapeText(label) +
      '"></meter><b>' +
      n +
      "</b></div>",
  );
  return (
    '<section class="stat-panel"><h3>' +
    title +
    "</h3><p>" +
    description +
    "</p>" +
    lines.slice(0, 6).join("") +
    (all && lines.length > 6
      ? "<details><summary>" +
        tr("Voir tous les pays", "Show all countries") +
        " (" +
        lines.length +
        ")</summary>" +
        lines.slice(6).join("") +
        "</details>"
      : "") +
    "</section>"
  );
}
function distribution(list) {
  const bins = Array(10).fill(0);
  for (const f of list)
    if (f.rating != null) bins[Math.min(9, Math.floor(f.rating))]++;
  const peak = Math.max(1, ...bins);

  const total = bins.reduce((sum, n) => sum + n, 0);
  const bars = bins.map((n, i) => {
    const percent = (n / (total || 1)).toLocaleString(language, {
      style: "percent",
      maximumFractionDigits: 1,
    });
    const text =
      i +
      " – " +
      (i + 1) +
      " / 10 · " +
      n +
      (n === 1 ? " film" : " films") +
      " · " +
      percent;
    return `<button type="button" aria-label="${text}" aria-pressed="false"><b>${n}</b><span style="height:${(n / peak) * 72}%"></span><small>${i === 9 ? "9–10" : i}</small></button>`;
  });
  return `<section class="stat-panel"><h3>${tr("Répartition des notes", "Rating distribution")}</h3>
  <p id="rangeSummary">${tr("Notes sur 10 par tranche d’un point. La dernière inclut 10.", "Ratings out of 10 in one-point intervals. The last includes 10.")}</p>
  <div class="bars">${bars.join("")}</div></section>`;
}
function setupDistribution() {
  const summary = $("rangeSummary"),
    defaultText = summary.textContent;
  const buttons = document.querySelectorAll(".bars button");
  let pinned;
  const show = (button) => {
    summary.textContent = button?.getAttribute("aria-label") || defaultText;
  };
  for (const button of buttons) {
    button.onpointerenter = button.onfocus = () => show(button);
    button.onpointerleave = button.onblur = () => show(pinned);
    button.onclick = () => {
      pinned = pinned === button ? null : button;
      buttons.forEach((b) => b.setAttribute("aria-pressed", b === pinned));
      show(pinned);
    };
  }
}
function insights(movies) {
  const actors = tally(movies, (f) => namesOf(f.cast)),
    directors = tally(movies, (f) => namesOf(f.director)),
    places = tally(movies, countries);
  const coverage = movies.filter((f) => countries(f).length).length;
  $("insights").innerHTML =
    distribution(movies) +
    ranking(
      tr("Pays de production", "Production countries"),
      places,
      tr(
        coverage +
          " films renseignés. Une coproduction compte dans chaque pays.",
        coverage +
          " films with country data. Co-productions count for each country.",
      ),
      true,
    ) +
    ranking(
      tr("Acteurs les plus vus", "Most watched actors"),
      actors,
      tr(
        "D’après les têtes d’affiche indiquées sur chaque fiche.",
        "Based on the main cast listed for each film.",
      ),
    ) +
    ranking(
      tr("Cinéastes les plus vus", "Most watched directors"),
      directors,
      tr(
        "Chaque réalisateur est compté une fois par film.",
        "Each director counts once per film.",
      ),
    );
  setupDistribution();
  $("recap").onclick = () => openRecap();
}
function backdrop(f) {
  return f.type === "collection"
    ? ""
    : '<img class="panorama" alt="" decoding="async" src="https://images.metahub.space/background/medium/' +
        f.id +
        '/img">';
}

function setupInstall() {
  const button = $("install");
  let request;
  button.hidden =
    matchMedia("(display-mode: standalone)").matches || !!navigator.standalone;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    request = event;
  });
  window.addEventListener("appinstalled", () => {
    button.hidden = true;
    request = null;
  });
  button.onclick = async () => {
    if (request) {
      const current = request;
      request = null;
      try {
        await current.prompt();
        await current.userChoice;
        return;
      } catch {}
    }
    openDialog(
      '<article><h2 id="dialog-title">' +
        tr("Installer Film Vault", "Install Film Vault") +
        "</h2><p><b>iPhone & iPad</b><br>" +
        tr(
          "Dans Safari, touche Partager, puis Sur l’écran d’accueil et Ajouter.",
          "Open in Safari and tap Share, Add to Home Screen, then Add.",
        ) +
        "</p><p><b>Android</b><br>" +
        tr(
          "Dans Chrome, ouvre le menu ⋮ et choisis Ajouter à l’écran d’accueil, puis Installer.",
          "Open the ⋮ menu in Chrome, select Add to Home screen, then Install.",
        ) +
        "</p><p>" +
        tr(
          "Le catalogue est consultable hors connexion après une première visite. Les affiches, les bandes-annonces et la publication nécessitent Internet.",
          "After the first online visit, the catalog is available offline. Posters, trailers and publishing need an internet connection.",
        ) +
        "</p></article>",
    );
  };
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .catch(() => {});
  }
}

// Chaque titre est tiré individuellement et une seule fois.
const batchSize = 36;
function tooClose(i, j) {
  return (
    Math.floor(i / batchSize) === Math.floor(j / batchSize) ||
    Math.abs(i - j) < 12
  );
}
function shuffledTitles(catalog, previous, freshCount) {
  const items = catalog.slice();
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  const n = Math.min(freshCount, Math.floor(items.length / 2));
  for (let i = 0; i < n; i++) {
    if (!previous.includes(items[i].id)) continue;
    const j = items.findIndex((f, k) => k >= n && !previous.includes(f.id));
    if (j >= 0) [items[i], items[j]] = [items[j], items[i]];
  }

  // Si deux volets sont trop proches, échanger le second avec un titre
  // indépendant. Garder les premières places hors du tirage précédent.
  const positions = new Map();
  items.forEach(({ saga }, i) => {
    if (!saga) return;
    if (!positions.has(saga)) positions.set(saga, []);
    positions.get(saga).push(i);
  });
  for (const indices of positions.values()) {
    for (const [k, i] of indices.entries()) {
      if (!indices.slice(0, k).some((j) => tooClose(i, j))) continue;
      const start = Math.floor(Math.random() * items.length);
      for (let step = 0; step < items.length; step++) {
        const j = (start + step) % items.length;
        if (
          items[j].saga ||
          (j < n && previous.includes(items[i].id)) ||
          (i < n && previous.includes(items[j].id))
        )
          continue;
        if (indices.some((other, l) => l !== k && tooClose(j, other))) continue;
        [items[i], items[j]] = [items[j], items[i]];
        indices[k] = j;
        break;
      }
    }
  }
  return items;
}

// L'ordre reste stable pendant la recherche et quand on affiche la suite.
let discovery;
function shuffledHome() {
  if (discovery) return discovery;
  let previous = [];
  try {
    const ids = JSON.parse(sessionStorage.getItem("lfv.recentHome") || "[]");
    if (Array.isArray(ids)) previous = ids.slice(0, 12);
  } catch {}
  discovery = shuffledTitles(films, previous, 12);
  try {
    sessionStorage.setItem(
      "lfv.recentHome",
      JSON.stringify(discovery.slice(0, 12).map((f) => f.id)),
    );
  } catch {}
  return discovery;
}

function extraStats(movies, timed, rated) {
  const counts = tally(
    movies.filter((f) => f.year),
    (f) => [String(f.year)],
  );
  const high = rated.filter((f) => f.rating >= 8);
  const longest = timed.reduce(
    (a, b) => (!a || a.minutes < b.minutes ? b : a),
    null,
  );
  const average = timed.length
    ? Math.round(timed.reduce((sum, f) => sum + f.minutes, 0) / timed.length)
    : 0;
  const cards = [
    [
      average ? duration(average) : "—",
      tr("Durée moyenne", "Average runtime"),
      tr("Sur", "Based on") + " " + timed.length + " films",
    ],
    [
      high.length,
      tr("Films notés 8 ou plus", "Rated 8 or higher"),
      rated.length
        ? Math.round((high.length * 100) / rated.length) +
          tr(" % des films notés", "% of rated films")
        : "—",
    ],
    [
      counts[0]?.[0] || "—",
      tr("Année de sortie nº 1", "Top release year"),
      (counts[0]?.[1] || 0) + " films",
    ],
    [
      longest ? duration(longest.minutes) : "—",
      tr("Film le plus long", "Longest film"),
      longest ? filmTitle(longest) : "—",
    ],
  ];
  $("highlights").innerHTML = cards
    .map(
      ([value, label, hint]) =>
        `<div><span>${label}</span><strong>${escapeText(value)}</strong><small>${escapeText(hint)}</small></div>`,
    )
    .join("");
}
