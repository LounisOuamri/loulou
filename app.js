"use strict";
const $ = (id) => document.getElementById(id);
const icon = (name) => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const escapeText = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const normalize = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("œ", "oe")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const requestedLanguage = new URLSearchParams(location.search).get("lang");
let language = ["fr", "en"].includes(requestedLanguage)
  ? requestedLanguage
  : read("language", "fr") === "en"
    ? "en"
    : "fr";
const tr = (fr, en) => (language === "en" ? en : fr);
const filmTitle = (f) => tr(f.title, f.titleEn || f.title);
const englishGenres = {
  Aventure: "Adventure",
  Drame: "Drama",
  Comédie: "Comedy",
  Policier: "Crime",
  "Science-fiction": "Sci-Fi",
  Fantastique: "Fantasy",
  Horreur: "Horror",
  Biographie: "Biography",
  Mystère: "Mystery",
  Famille: "Family",
  Histoire: "History",
  Guerre: "War",
  Musique: "Music",
  Documentaire: "Documentary",
  "Comédie musicale": "Musical",
};
const genreName = (g) =>
  tr(g, Object.hasOwn(englishGenres, g) ? englishGenres[g] : g);

// Conserver les valeurs françaises du HTML pour permettre plusieurs changements de langue.
const translations = [];
for (const attr of ["", "title", "aria-label", "placeholder", "content"]) {
  const key = attr ? "data-en-" + attr : "data-en";
  for (const el of document.querySelectorAll("[" + key + "]")) {
    const fr = attr ? el.getAttribute(attr) : el.textContent;
    const en = el.getAttribute(key);
    translations.push(() => {
      if (attr) el.setAttribute(attr, tr(fr, en));
      else el.textContent = tr(fr, en);
    });
  }
}
function translatePage() {
  document.documentElement.lang = language;
  document.title =
    "Lounis Film Vault — " + tr("Mon carnet de cinéma", "My film journal");
  translations.forEach((apply) => apply());
  for (const id of ["fr", "en"])
    $(id).setAttribute("aria-pressed", id === language);
}
translatePage();
const rating = (f) =>
  f.rating == null ? "—" : f.rating.toFixed(1).replace(".", tr(",", "."));
const duration = (minutes) =>
  minutes
    ? Math.floor(minutes / 60) +
      tr(" h ", "h ") +
      String(minutes % 60).padStart(2, "0") +
      tr("", "m")
    : "";
const trailer = (f) =>
  "https://www.youtube.com/watch?v=" + encodeURIComponent(f.trailer);
const byId = new Map(films.map((f) => [f.id, f]));
// La première apparition d'une saga fixe sa place dans le carnet.
// Les fiches de collection sans date (007) précèdent les films.
function groupSagas(catalog) {
  const groups = new Map();
  for (const film of catalog) {
    const key = film.saga ? "saga:" + film.saga : film.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(film);
  }
  return [...groups.values()].flatMap((group) =>
    group.sort((a, b) => (a.year ?? 0) - (b.year ?? 0)),
  );
}
const journal = groupSagas(films);
const searchable = new Map(
  films.map((f) => [
    f.id,
    normalize(
      [
        f.title,
        f.titleEn,
        f.saga,
        ...(f.aliases || []),
        f.director,
        f.cast,
        ...countries(f),
        f.year,
        ...(f.genres || []),
        ...(f.genres || []).map((g) => englishGenres[g]),
      ].join(" "),
    ),
  ]),
);
let toastTimer;
function notify(text) {
  clearTimeout(toastTimer);
  $("toast").textContent = text;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3600);
}
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("lfv." + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem("lfv." + key, JSON.stringify(value));
  } catch {
    notify(
      tr(
        "Stockage indisponible. Ce choix sera perdu en quittant la page.",
        "Storage is unavailable. This change won’t be saved.",
      ),
    );
  }
}
const personalRatings = read("ratings", {});
const favorites = new Set(read("favorites", []));
let view = read("view", "grid");
let page = "accueil";

// Les trois sélections partagent la même fiche que le catalogue.
const featured = ["tt0816692", "tt1375666", "tt15398776"].map((id) =>
  byId.get(id),
);
let current = 0;
function showSlide(index) {
  current = (index + featured.length) % featured.length;
  const f = featured[current];
  $("feature").textContent = f.title;
  $("meta").innerHTML = [
    f.year,
    duration(f.minutes),
    escapeText(
      genreName(
        f.genres.includes("Science-fiction") ? "Science-fiction" : f.genres[0],
      ),
    ),
    `<b>★  ${rating(f)}</b>`,
  ].join("<i></i>");
  $("watch").href = trailer(f);
  const scene = $("scene");
  if (scene.dataset.id !== f.id) {
    scene.dataset.id = f.id;
    const bg = new Image();
    bg.onload = () => {
      if (scene.dataset.id !== f.id) return;
      const previous = scene.lastElementChild;
      scene.replaceChildren(...(previous ? [previous] : []), bg);
      if (previous) setTimeout(() => previous.remove(), 750);
    };
    bg.alt = "";
    bg.src =
      f.id === "tt0816692"
        ? "https://image.tmdb.org/t/p/original/xJHokMbljvjADYdit5fK5VQsXEG.jpg"
        : `https://images.metahub.space/background/medium/${f.id}/img`;
    bg.onerror = () => {
      if (bg.src.includes("metahub.space")) {
        if (scene.dataset.id === f.id) scene.replaceChildren();
        return;
      }
      bg.onerror = () => bg.remove();
      bg.src = `https://images.metahub.space/background/medium/${f.id}/img`;
      bg.className = "alternate";
    };
  }
  [...$("dots").children].forEach((el, i) =>
    el.setAttribute("aria-pressed", i === current),
  );
}
featured.forEach((f, i) => {
  const b = document.createElement("button");
  b.setAttribute("aria-label", f.title);
  b.onclick = () => showSlide(i);
  $("dots").append(b);
});
$("prev").onclick = () => showSlide(current - 1);
$("next").onclick = () => showSlide(current + 1);
$("details").onclick = () => detail(featured[current]);
showSlide(0);

const genres = [...new Set(films.flatMap((f) => f.genres || []))].sort((a, b) =>
  a.localeCompare(b, "fr"),
);
const decade = (f) => Math.floor(f.year / 10) * 10;
function translateOptions() {
  const selected = $("genre").value;
  $("genre").length = 1;
  [...genres]
    .sort((a, b) => genreName(a).localeCompare(genreName(b), language))
    .forEach((g) => $("genre").add(new Option(genreName(g), g)));
  $("genre").value = selected;
  const selectedDecade = $("decade").value;
  $("decade").length = 1;
  [...new Set(films.filter((f) => f.year).map(decade))]
    .sort((a, b) => b - a)
    .forEach((d) => $("decade").add(new Option(tr("Années " + d, d + "s"), d)));
  $("decade").value = selectedDecade;
}
translateOptions();
const sorts = {
  title: (a, b) =>
    filmTitle(a).localeCompare(filmTitle(b), language, { numeric: true }),
  rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  year: (a, b) => (b.year || 0) - (a.year || 0),
  old: (a, b) => (a.year || 9999) - (b.year || 9999),
};
const options = ["genre", "decade", "minimum", "sort"];
const defaultFilter = (id) =>
  id === "sort" && page === "collection" ? "rating" : "";
function matching() {
  const terms = normalize($("query").value).split(" ");
  const result = shelf().filter(
    (f) =>
      (page !== "favoris" || favorites.has(f.id)) &&
      (!$("genre").value || f.genres?.includes($("genre").value)) &&
      (!$("decade").value || decade(f) === Number($("decade").value)) &&
      (!$("minimum").value || f.rating >= Number($("minimum").value)) &&
      terms.every((t) => searchable.get(f.id).includes(t)),
  );
  $("random").disabled = !result.some((f) => !f.type);
  if (page === "sagas")
    return [...new Set(result.map((f) => f.saga))].sort((a, b) =>
      a.localeCompare(b, language),
    );
  const compare = sorts[$("sort").value];
  return compare ? result.sort(compare) : result;
}

function poster(f) {
  const label = escapeText(filmTitle(f));
  const img =
    f.type === "collection"
      ? ""
      : `<img loading="lazy" decoding="async" src="https://images.metahub.space/poster/small/${f.id}/img" alt="">`;
  return `<span class="art" aria-hidden="true"><span>${label}</span>${img}</span>`;
}
document.addEventListener(
  "error",
  (event) => {
    const img = event.target;
    if (
      img instanceof HTMLImageElement &&
      (img.closest(".art") || img.classList.contains("panorama"))
    )
      img.remove();
  },
  true,
);
function description(f) {
  return [
    f.type === "series"
      ? tr("Série", "Series")
      : f.type === "collection"
        ? tr("Saga", "Franchise")
        : "",
    f.year,
    duration(f.minutes),
    ...(f.genres || []).slice(0, 2).map(genreName),
  ]
    .filter(Boolean)
    .join(" · ");
}
const savedIcon = () =>
  `<span class="saved" aria-label="${tr("Favori", "Favorite")}">♥</span>`;
function card(f) {
  return `<button class="card" data-id="${f.id}">
 ${poster(f)}
 ${page === "top10" ? '<span class="rank">' + String(topTen.indexOf(f) + 1).padStart(2, "0") + "</span>" : ""}
 <span class="caption">${page === "recents" && f.watched ? "<time>" + dateLabel(f) + "</time>" : ""}<strong>${escapeText(filmTitle(f))}</strong><small>${escapeText(description(f))}</small></span>
 ${f.rating != null ? `<span class="rating">★ ${rating(f)}</span>` : ""}
 ${favorites.has(f.id) ? savedIcon() : ""}</button>`;
}
let results = [],
  limit = 36;
function appendCards() {
  const start = $("results").childElementCount;
  // En ordre du carnet, terminer la saga avant le bouton « Afficher la suite ».
  const saga = results[limit - 1]?.saga;
  if (!$("sort").value && saga) {
    while (results[limit]?.saga === saga) limit++;
  }
  $("results").insertAdjacentHTML(
    "beforeend",
    results
      .slice(start, limit)
      .map(page === "sagas" ? sagaCard : card)
      .join(""),
  );
  $("more").hidden = results.length <= limit;
}
function render(reset = true) {
  if (reset) limit = 36;
  results = matching();
  $("results").classList.toggle("rows", view === "list" && page !== "sagas");
  $("count").textContent =
    page === "sagas"
      ? results.length + (results.length === 1 ? " saga" : " sagas")
      : results.length +
        tr(
          results.length > 1 ? " titres" : " titre",
          results.length === 1 ? " title" : " titles",
        );
  $("results").replaceChildren();
  appendCards();
  $("filters").classList.toggle(
    "active",
    options.some((id) => $(id).value !== defaultFilter(id)),
  );
  $("empty").hidden = !!results.length;
  const noFavorites = page === "favoris" && !favorites.size;
  $("empty").querySelector("p").textContent = noFavorites
    ? tr(
        "Ouvre une fiche et touche le cœur pour ajouter un favori.",
        "Open a film and tap the heart to add it to your favorites.",
      )
    : tr(
        "Aucun titre ne correspond à ta recherche.",
        "No titles match your search.",
      );
  const action = $("empty").querySelector("button");
  action.textContent = noFavorites
    ? tr("Parcourir la collection", "Browse the collection")
    : tr("Effacer la recherche et les filtres", "Clear search and filters");
  action.onclick = () =>
    noFavorites ? (location.hash = "collection") : clearFilters();
}
function clearFilters() {
  ["query", ...options].forEach((id) => ($(id).value = defaultFilter(id)));
  render();
}
function toggleFilters(open) {
  $("panel").hidden = !open;
  $("filters").setAttribute("aria-expanded", open);
}
function setView(mode) {
  view = mode;
  $("results").classList.toggle("rows", view === "list");
  for (const id of ["grid", "list"])
    $(id).setAttribute("aria-pressed", view === id);
}
$("more").onclick = () => {
  const first = $("results").childElementCount;
  limit += 36;
  appendCards();
  $("results").children[first]?.focus({ preventScroll: true });
};
$("filters").onclick = () => toggleFilters($("panel").hidden);
$("reset").onclick = clearFilters;
$("query").oninput = () => render();
options.forEach((id) => ($(id).onchange = () => render()));
for (const mode of ["grid", "list"])
  $(mode).onclick = () => {
    setView(mode);
    save("view", mode);
  };
setView(view);
$("results").onclick = (e) => {
  const item = e.target.closest("[data-id]");
  if (item) detail(byId.get(item.dataset.id));
};

const dialog = document.querySelector("dialog");
function openDialog(html) {
  $("content").innerHTML = html;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
let lastRandom;
$("random").onclick = () => {
  const pool = results
    .filter((f) => typeof f === "string" || !f.type)
    .flatMap((f) => (typeof f === "string" ? sagas.get(f) : [f]));
  if (!pool.length) return;
  const available =
    pool.length > 1 ? pool.filter((f) => f !== lastRandom) : pool;
  lastRandom = available[Math.floor(Math.random() * available.length)];
  detail(lastRandom);
};
dialog.addEventListener("close", () => {
  if (location.hash.startsWith("#film/") && location.protocol !== "file:")
    history.replaceState(null, "", location.pathname + location.search);
});
function detail(f) {
  const link =
    f.allocine ||
    (f.type === "collection"
      ? "https://www.007.com/the-films/"
      : "https://www.imdb.com/title/" + f.id + "/");
  const label = f.allocine
    ? "AlloCiné"
    : f.type === "collection"
      ? "007.com"
      : "IMDb";
  const info = [
    [tr("Réalisation", "Directed by"), f.director],
    [tr("Avec", "Cast"), f.cast],
    [tr("Pays de production", "Production countries"), countries(f).join(", ")],
    [tr("Vu le", "Watched on"), f.watched ? dateLabel(f) : ""],
    [
      tr("Autres titres", "Other titles"),
      [...new Set([f.title, ...(f.aliases || [])])]
        .filter((name) => name !== filmTitle(f))
        .join(" · "),
    ],
    [tr("Dans le carnet", "Journal note"), f.note],
  ].filter(([, v]) => v);
  openDialog(`<article class="sheet">${backdrop(f)}${poster(f)}<div class="film-info">
 ${f.saga && sagas.has(f.saga) ? '<a class="saga-link" href="#saga/' + sagas.get(f.saga)[0].id + '">' + escapeText(f.saga) + " ↗</a>" : ""}
 <h2 id="dialog-title">${escapeText(filmTitle(f))}</h2>
 <p>${escapeText(description(f))}</p>
 ${f.rating != null ? `<strong>★ ${rating(f)} / 10</strong> · ${tr("Note du catalogue", "Catalog rating")}` : ""}
 ${info.map(([k, v]) => `<p><b>${k}</b><br>${escapeText(v)}</p>`).join("")}
 <label for="personal">${tr("Ma note sur cet appareil", "My rating on this device")}</label>
 <select id="personal"><option value="">${tr("Sans note", "Not rated")}</option></select>
 <div class="actions">
 <button class="pill glass" id="shareFilm">${icon("share-2")}${tr("Partager", "Share")}</button>
 <button class="pill glass" id="favorite"></button>
 ${f.trailer ? `<a class="pill primary" href="${trailer(f)}" target="_blank" rel="noopener noreferrer">${icon("play")} ${tr("Bande-annonce", "Trailer")}</a>` : ""}
 <a href="${escapeText(link)}" class="pill glass" target="_blank" rel="noopener noreferrer">${label} ${icon("external-link")}</a>
 </div><p id="shared" role="status" hidden></p></div>${suggestions(f)}</article>`);
  $("shareFilm").onclick = () => shareLink(f);
  document
    .querySelector(".saga-link")
    ?.addEventListener("click", () => dialog.close());
  $("content")
    .querySelectorAll("[data-suggestion]")
    .forEach(
      (button) =>
        (button.onclick = () => {
          const next = byId.get(button.dataset.suggestion);
          if (
            location.hash.startsWith("#film/") &&
            location.protocol !== "file:"
          )
            history.replaceState(null, "", "#film/" + next.id);
          detail(next);
          dialog.querySelector("form button").focus({ preventScroll: true });
        }),
    );
  const personal = $("personal");
  for (let n = 20; n >= 0; n--)
    personal.add(new Option(rating({ rating: n / 2 }) + " / 10", n / 2));
  personal.value = personalRatings[f.id] ?? "";
  personal.onchange = () => {
    if (personal.value === "") delete personalRatings[f.id];
    else personalRatings[f.id] = Number(personal.value);
    save("ratings", personalRatings);
  };
  const button = $("favorite");
  function update() {
    const on = favorites.has(f.id);
    button.setAttribute("aria-pressed", on);
    button.innerHTML =
      icon("heart") +
      (on
        ? tr("Retirer des favoris", "Remove from favorites")
        : tr("Ajouter aux favoris", "Add to favorites"));
  }
  update();
  button.onclick = () => {
    if (favorites.has(f.id)) favorites.delete(f.id);
    else favorites.add(f.id);
    save("favorites", [...favorites]);
    update();
    const item = document.querySelector(`[data-id="${f.id}"]`);
    if (page === "favoris") render(false);
    else if (item) {
      item.querySelector(".saved")?.remove();
      if (favorites.has(f.id))
        item.insertAdjacentHTML("beforeend", savedIcon());
    }
  };
}
$("about").onclick = () =>
  openDialog(
    `<article><h2 id="dialog-title">${tr("Mon carnet de cinéma", "My film journal")}</h2><p>${$("home").querySelector("aside p").textContent}</p><p>${tr("Les notes publiques sont celles de mon carnet. Tes notes personnelles et tes favoris restent sur ton appareil. Les bandes-annonces s’ouvrent sur YouTube.", "Public ratings are from my film journal. Your personal ratings and favorites stay on this device. Trailers open on YouTube.")}</p><p>${tr("Fiches enrichies avec Cinemeta, visuels via MetaHub et TMDB. Ce site indépendant n’est ni approuvé ni certifié par TMDB.", "Film details from Cinemeta. Images via MetaHub and TMDB. This independent site is not endorsed or certified by TMDB.")}</p><span class="signature">Lounis</span></article>`,
  );
$("share").onclick = () => shareLink();
async function shareLink(f) {
  const base =
    location.protocol === "file:"
      ? "https://lounisouamri.github.io/loulou/"
      : location.href;
  const url = new URL("?lang=" + language + (f ? "#film/" + f.id : ""), base)
    .href;
  const feedback = (text) => {
    if (!f) return notify(text);
    if ($("shared")) {
      $("shared").hidden = false;
      $("shared").textContent = text;
    }
  };
  try {
    if (navigator.share)
      await navigator.share({
        title: f ? filmTitle(f) + " · Lounis Film Vault" : "Lounis Film Vault",
        url,
      });
    else {
      await navigator.clipboard.writeText(url);
      feedback(tr("Lien copié", "Link copied"));
    }
  } catch (e) {
    if (e.name === "AbortError") return;
    if (f) return feedback(url);
    openDialog(
      `<article><h2 id="dialog-title">${tr("Partager le site", "Share this site")}</h2><p>${escapeText(url)}</p></article>`,
    );
  }
}
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Speech) {
  const speech = new Speech();

  $("voice").hidden = false;
  $("voice").onclick = () => {
    try {
      speech.lang = tr("fr-FR", "en-US");
      speech.start();
    } catch {
      speech.stop();
    }
  };
  speech.onstart = () => $("voice").classList.add("active");
  speech.onend = () => $("voice").classList.remove("active");
  speech.onerror = () =>
    notify(
      tr(
        "Micro indisponible. Essaie la recherche au clavier.",
        "Microphone unavailable. Try typing your search.",
      ),
    );
  speech.onresult = (e) => {
    $("query").value = e.results[0][0].transcript;
    render();
  };
}
function stats() {
  const movies = moviesOnly;
  insights(movies);
  const timed = movies.filter((f) => f.minutes);
  const rated = movies.filter((f) => f.rating != null);
  const avg = rated.reduce((a, f) => a + f.rating, 0) / rated.length;
  const metrics = [
    [movies.length, "Films"],
    [
      duration(timed.reduce((a, f) => a + f.minutes, 0)),
      tr(
        `Durée cumulée de ${timed.length} films`,
        `Total runtime of ${timed.length} films`,
      ),
    ],
    [
      rating({ rating: avg }) + " / 10",
      tr(
        `Moyenne de ${rated.length} notes`,
        `Average of ${rated.length} ratings`,
      ),
    ],
  ];
  $("metrics").innerHTML = metrics
    .map(([v, k]) => `<div class="glass"><strong>${v}</strong>${k}</div>`)
    .join("");
  const totals = genres
    .map((g) => [g, movies.filter((f) => f.genres?.includes(g)).length])
    .sort((a, b) => b[1] - a[1]);
  $("genres").innerHTML = totals
    .slice(0, 8)
    .map(
      ([g, n]) =>
        `<div><span>${escapeText(genreName(g))}</span><meter min="0" max="${totals[0][1]}" value="${n}" aria-label="${escapeText(genreName(g))}"></meter>${n}</div>`,
    )
    .join("");
}
function navigate() {
  const recapRoute = location.hash.match(/^#(?:replay|bilan)(?:\/(\d{4}))?$/);
  const target = recapRoute ? "statistiques" : location.hash.slice(1);
  const linked = target.startsWith("film/") ? byId.get(target.slice(5)) : null;
  activeSaga = target.startsWith("saga/")
    ? byId.get(target.slice(5))?.saga
    : "";
  page = sagas.has(activeSaga)
    ? "saga"
    : [
          "collection",
          "favoris",
          "statistiques",
          "top10",
          "recents",
          "sagas",
        ].includes(target)
      ? target
      : "accueil";
  const navPage = ["saga", "top10", "recents", "sagas"].includes(page)
    ? "collection"
    : page;
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === "#" + navPage) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("home").hidden = page !== "accueil";
  $("collection").hidden = page === "statistiques";
  $("stats").hidden = page !== "statistiques";
  updateHeading();
  $("local").hidden = page !== "favoris";
  if (dialog.open) dialog.close();
  if (page === "statistiques") stats();
  else {
    toggleFilters(false);
    clearFilters();
  }
  window.scrollTo(0, 0);
  if (linked) detail(linked);
  if (recapRoute) {
    const year = recapRoute[1] || "";
    if (!year || dated.some((f) => f.watched.startsWith(year + "-"))) {
      openRecap(year);
    } else
      notify(
        tr(
          "Aucun visionnage daté cette année.",
          "No dated films for this year.",
        ),
      );
  }
}
function updateHeading() {
  shelfSetup();
  $("heading").textContent =
    page === "saga"
      ? activeSaga
      : page === "favoris"
        ? tr("Mes favoris", "My favorites")
        : tr("Ma collection", "My collection");
}
function changeLanguage(next) {
  if (language === next) return;
  language = next;
  save("language", language);
  if (location.protocol !== "file:") {
    const url = new URL(location.href);
    url.searchParams.set("lang", language);
    history.replaceState(history.state, "", url);
  }
  translatePage();
  translateOptions();
  updateHeading();
  showSlide(current);
  if (page === "statistiques") stats();
  else render(false);
}
$("fr").onclick = () => changeLanguage("fr");
$("en").onclick = () => changeLanguage("en");

const brand = document.querySelector(".brand");
brand.addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  setView("grid");
  save("view", "grid");
  showSlide(0);
  // Un second clic sur le même fragment ne produit pas de hashchange.
  if (location.hash === "#accueil") navigate();
  else location.hash = "accueil";
});

const clap = $("top");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
function updateClap() {
  document
    .querySelector("header")
    .classList.toggle("scrolled", window.scrollY > 32);
  clap.hidden = window.scrollY < 180 && !clap.classList.contains("clapping");
}
window.addEventListener("scroll", updateClap, { passive: true });
window.addEventListener("pageshow", updateClap);
clap.onclick = () => {
  if (clap.classList.contains("clapping")) return;
  clap.classList.add("clapping");
  const reduced = reduceMotion.matches;
  setTimeout(
    () => {
      brand.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
    },
    reduced ? 0 : 215,
  );
  setTimeout(
    () => {
      clap.classList.remove("clapping");
      updateClap();
    },
    reduced ? 100 : 560,
  );
};
window.onhashchange = navigate;
setupInstall();
navigate();
