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
const releaseYears = [
  ...new Set(moviesOnly.filter((f) => f.year).map((f) => String(f.year))),
]
  .sort()
  .reverse();
const recentWatches = moviesOnly
  .filter((f) => f.recentOrder > 0)
  .sort((a, b) => b.recentOrder - a.recentOrder)
  .concat(
    recentIds
      .map((id) => moviesOnly.find((f) => f.id === id))
      .filter((f) => f && !f.recentOrder),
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
      <img alt="" loading="lazy" decoding="async" data-src="${landscapeURL(cover, true)}">
      <strong>${escapeText(genreName(genre))}</strong>
      <span>${n} ${label}</span>${icon("chevron-right")}
    </a>`;
    })
    .join("");
  observePosters();
}
function sagaCard(name) {
  const group = sagas.get(name);
  const first = group[0],
    last = group.at(-1);
  return (
    '<a class="card saga-card" href="#saga/' +
    first.id +
    '">' +
    poster(first, false, true) +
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
const namesOf = (value) =>
  (value || "")
    .split(/,(?!\s*(?:Jr\.|Sr\.|III?|IV)(?:,|$))/)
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
function productionOrigins(f) {
  const value = f.country || (typeof origins !== "undefined" && origins[f.id]);
  return namesOf(value);
}
function countries(f) {
  return productionOrigins(f).map((c) =>
    tr(Object.hasOwn(countryLabels, c) ? countryLabels[c] : c, c),
  );
}
let creditIndex;
const suggestionCache = new Map();
function suggestFilms(f) {
  if (suggestionCache.has(f)) return suggestionCache.get(f);
  creditIndex ??= moviesOnly.map((m) => ({
    m,
    directors: namesOf(m.director),
    actors: namesOf(m.cast),
  }));
  const actors = namesOf(f.cast),
    directors = namesOf(f.director);
  const matches = creditIndex
    .filter(({ m }) => m.id !== f.id)
    .map(({ m, directors: crew, actors: cast }) => {
      const score =
        (m.saga && m.saga === f.saga ? 10 : 0) +
        crew.filter((n) => directors.includes(n)).length * 4 +
        cast.filter((n) => actors.includes(n)).length * 2 +
        (m.genres || []).filter((g) => f.genres?.includes(g)).length;
      return { m, score };
    })
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score || b.m.rating - a.m.rating)
    .slice(0, 4)
    .map((x) => x.m);
  suggestionCache.set(f, matches);
  return matches;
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
function backdrop(f) {
  return f.type === "collection"
    ? ""
    : `<img class="panorama" alt="" decoding="async" fetchpriority="high">`;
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
