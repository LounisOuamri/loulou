"use strict";

// Les cinq premiers ajouts via l'administration précèdent le suivi des dates.
const initialAdds = [
  "tt1264904",
  "tt5052448",
  "tt0477348",
  "tt0389790",
  "tt0892769",
];
const moviesOnly = films.filter((f) => !f.type);
const topTen = moviesOnly
  .filter((f) => f.rating != null)
  .sort((a, b) => b.rating - a.rating)
  .slice(0, 10);
const dated = moviesOnly
  .filter((f) => f.watched)
  .sort(
    (a, b) =>
      b.watched.localeCompare(a.watched) ||
      (b.addedAt || "").localeCompare(a.addedAt || ""),
  );
const additions = moviesOnly
  .filter((f) => f.addedAt)
  .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
  .concat(
    initialAdds
      .map((id) => moviesOnly.find((f) => f.id === id))
      .filter(Boolean),
  );
const sagas = new Map();
for (const f of moviesOnly) {
  if (!f.saga) continue;
  if (!sagas.has(f.saga)) sagas.set(f.saga, []);
  sagas.get(f.saga).push(f);
}
for (const members of sagas.values()) members.sort((a, b) => a.year - b.year);
let activeSaga = "";
function shelf() {
  switch (page) {
    case "accueil":
      return shuffledHome();
    case "top10":
      return topTen;
    case "recents":
      return dated.length ? dated : additions;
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
  $("sort").options[0].textContent =
    page === "accueil"
      ? tr("Aléatoire par saga", "Shuffled by saga")
      : tr("Par saga (ordre du carnet)", "Grouped by series");
  $("explore").hidden = page === "favoris";
  $("sort").closest("label").hidden = [
    "top10",
    "recents",
    "sagas",
    "saga",
  ].includes(page);
  document.querySelector(".switch").hidden = group;
  const tab =
    page === "saga" ? "sagas" : page === "accueil" ? "collection" : page;
  document.querySelectorAll(".shelves a").forEach((el) => {
    if (el.hash === "#" + tab) el.setAttribute("aria-current", "page");
    else el.removeAttribute("aria-current");
  });
  const help = $("context");
  help.textContent =
    {
      top10: tr(
        "Les dix films les mieux notés du carnet. À note égale, l’ordre du catalogue départage les films.",
        "The ten highest-rated films in the journal. Ties follow catalog order.",
      ),
      recents: dated.length
        ? tr(
            "Par date de visionnage, du plus récent au plus ancien.",
            "By viewing date, most recent first.",
          )
        : tr(
            "Aucun visionnage daté pour l’instant. Voici les derniers ajouts au carnet.",
            "No viewing dates yet. Here are the latest additions to the journal.",
          ),
      sagas: tr(
        "Choisis une saga pour voir les films du carnet par ordre de sortie.",
        "Choose a saga to see films from the journal in release order.",
      ),
      saga: tr("Par ordre de sortie", "In release order"),
    }[page] || "";
  if (page === "saga")
    help.innerHTML =
      '<a href="#sagas">← ' +
      tr("Toutes les sagas", "All sagas") +
      "</a> · " +
      help.textContent;
  help.hidden = !help.textContent;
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
  return (
    '<section class="stat-panel"><h3>' +
    tr("Répartition des notes", "Rating distribution") +
    "</h3><p>" +
    tr(
      "Notes sur 10 par tranche d’un point. La dernière inclut 10.",
      "Ratings out of 10 in one-point intervals. The last includes 10.",
    ) +
    '</p><div class="bars">' +
    bins
      .map(
        (n, i) =>
          '<div title="' +
          i +
          " – " +
          (i + 1) +
          " / 10 · " +
          n +
          '"><b>' +
          n +
          '</b><span style="height:' +
          (n / peak) * 72 +
          '%"></span><small>' +
          i +
          (i === 9 ? "–10" : "") +
          "</small></div>",
      )
      .join("") +
    "</div></section>"
  );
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
  const years = [...new Set(dated.map((f) => f.watched.slice(0, 4)))];
  const period = $("period"),
    previous = period.value;
  period.replaceChildren(
    new Option(tr("Tous les films", "All films"), ""),
    ...years.map((y) => new Option(y, y)),
  );
  period.value = previous;
  $("dateNote").textContent = years.length
    ? tr(
        "Les bilans annuels incluent seulement les visionnages datés.",
        "Annual recaps only include dated viewings.",
      )
    : tr(
        "Le bilan annuel sera disponible dès le premier visionnage daté.",
        "Yearly recaps unlock with the first dated viewing.",
      );
  $("recap").onclick = () => openRecap(period.value);
}
function openRecap(year) {
  const list = year
    ? dated.filter((f) => f.watched.startsWith(year + "-"))
    : moviesOnly;
  if (!list.length) return;
  const top = (selector) => tally(list, selector)[0] || ["—", 0];
  const [genre, n] = top((f) => f.genres || []),
    [actor, a] = top((f) => namesOf(f.cast)),
    [director, d] = top((f) => namesOf(f.director));
  const best = list
    .filter((f) => f.rating != null)
    .sort((x, y) => y.rating - x.rating)[0];
  const count = (k) => k + " " + (k > 1 ? "films" : "film");
  const scenes = [
    [
      tr("Sur mon écran", "On my screen"),
      count(list.length),
      duration(list.reduce((sum, f) => sum + (f.minutes || 0), 0)) +
        " · " +
        tr("durées connues", "known runtimes"),
      list[0],
    ],
    [
      tr("Le genre le plus vu", "Most watched genre"),
      genreName(genre),
      count(n),
      list.find((f) => f.genres?.includes(genre)),
    ],
    [
      tr("À l’affiche", "In the spotlight"),
      actor,
      count(a),
      list.find((f) => f.cast?.includes(actor)),
    ],
    [
      tr("Derrière la caméra", "Behind the camera"),
      director,
      count(d),
      list.find((f) => f.director?.includes(director)),
    ],
    [
      tr("Meilleure note", "Highest rating"),
      best ? filmTitle(best) : tr("Aucune note", "No ratings"),
      best ? rating(best) + " / 10" : "",
      best,
    ],
  ];
  let step = 0;
  function draw() {
    const [label, headline, detailText, film] = scenes[step];
    openDialog(
      '<article class="story">' +
        (film ? backdrop(film) : "") +
        '<div class="segments">' +
        scenes
          .map((_, i) => '<i class="' + (i <= step ? "lit" : "") + '"></i>')
          .join("") +
        '</div><p class="eyebrow">Film Vault · ' +
        (year || tr("Mon bilan", "My recap")) +
        " · " +
        (step + 1) +
        "/5</p><h3>" +
        label +
        '</h3><h2 id="dialog-title">' +
        escapeText(headline) +
        "</h2><p>" +
        detailText +
        '</p><div class="actions"><button class="round glass" id="before" aria-label="' +
        tr("Précédent", "Previous") +
        '" ' +
        (step ? "" : "disabled") +
        ">" +
        icon("chevron-left") +
        '</button><button id="after" class="pill primary">' +
        (step === 4
          ? tr("Terminer", "Done")
          : tr("Suite", "Next") + icon("chevron-right")) +
        "</button></div></article>",
    );
    $("before").onclick = () => {
      if (step) {
        step--;
        draw();
      }
    };
    $("after").onclick = () => {
      if (step === 4) return dialog.close();
      step++;
      draw();
    };
    $("after").focus({ preventScroll: true });
  }
  draw();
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

// Un seul tirage par chargement de l'accueil, stable pendant la recherche.
let discovery;
function shuffledHome() {
  if (discovery) return discovery;
  const groups = [];
  for (const film of journal) {
    const last = groups.at(-1);
    if (film.saga && last?.[0].saga === film.saga) last.push(film);
    else groups.push([film]);
  }
  // Tirage pondéré sans remise. Deux fois sur cinq en moyenne, les
  // groupes comprenant un film noté 8/10 ou plus ont un poids triple.
  const boost = Math.random() < 0.4;
  const order = groups
    .map((members) => {
      const weight =
        boost && members.some((f) => !f.type && f.rating >= 8) ? 3 : 1;
      return { members, key: Math.random() ** (1 / weight) };
    })
    .sort((a, b) => b.key - a.key)
    .map((entry) => entry.members);
  try {
    const previous = new Set(
      JSON.parse(sessionStorage.getItem("lfv.recentHome") || "[]"),
    );
    const start = [],
      deferred = [];
    let count = 0;
    for (const group of order) {
      if (count < 12 && previous.has(group[0].id)) deferred.push(group);
      else {
        start.push(group);
        count += group.length;
      }
    }
    // Réinsérer les groupes écartés juste après les douze premières affiches.
    let i = 0,
      shown = 0;
    while (shown < 12 && i < start.length) shown += start[i++].length;
    start.splice(i, 0, ...deferred);
    discovery = start.flat();
    sessionStorage.setItem(
      "lfv.recentHome",
      JSON.stringify(discovery.slice(0, 12).map((f) => f.id)),
    );
  } catch {
    discovery = order.flat();
  }
  return discovery;
}
