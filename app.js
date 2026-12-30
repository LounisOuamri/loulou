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
const rating = (f) =>
  f.rating == null ? "—" : f.rating.toFixed(1).replace(".", ",");
const duration = (minutes) =>
  minutes
    ? Math.floor(minutes / 60) + " h " + String(minutes % 60).padStart(2, "0")
    : "";
const trailer = (f) =>
  "https://www.youtube.com/watch?v=" + encodeURIComponent(f.trailer);
const byId = new Map(films.map((f) => [f.id, f]));
const searchable = new Map(
  films.map((f) => [
    f.id,
    normalize(
      [
        f.title,
        ...(f.aliases || []),
        f.director,
        f.cast,
        f.year,
        ...(f.genres || []),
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
    notify("Stockage indisponible. Ce choix sera perdu en quittant la page.");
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
      f.genres.includes("Science-fiction") ? "Science-fiction" : f.genres[0],
    ),
    `<b>★  ${rating(f)}</b>`,
  ].join("<i></i>");
  $("watch").href = trailer(f);
  const bg = new Image();
  bg.alt = "";
  bg.src =
    f.id === "tt0816692"
      ? "https://image.tmdb.org/t/p/original/xJHokMbljvjADYdit5fK5VQsXEG.jpg"
      : `https://images.metahub.space/background/medium/${f.id}/img`;
  bg.onerror = () => {
    if (bg.src.includes("metahub.space")) {
      bg.remove();
      return;
    }
    bg.onerror = () => bg.remove();
    bg.src = `https://images.metahub.space/background/medium/${f.id}/img`;
    bg.className = "alternate";
  };
  $("scene").replaceChildren(bg);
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
genres.forEach((g) => $("genre").add(new Option(g, g)));
[...new Set(films.filter((f) => f.year).map(decade))]
  .sort((a, b) => b - a)
  .forEach((d) => $("decade").add(new Option("Années " + d, d)));
const sorts = {
  title: (a, b) => a.title.localeCompare(b.title, "fr", { numeric: true }),
  rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  year: (a, b) => (b.year || 0) - (a.year || 0),
  old: (a, b) => (a.year || 9999) - (b.year || 9999),
};
const options = ["genre", "decade", "minimum", "sort"];
function matching() {
  const terms = normalize($("query").value).split(" ");
  const result = films.filter(
    (f) =>
      (page !== "favoris" || favorites.has(f.id)) &&
      (!$("genre").value || f.genres?.includes($("genre").value)) &&
      (!$("decade").value || decade(f) === Number($("decade").value)) &&
      (!$("minimum").value || f.rating >= Number($("minimum").value)) &&
      terms.every((t) => searchable.get(f.id).includes(t)),
  );
  const compare = sorts[$("sort").value];
  return compare ? result.sort(compare) : result;
}

function poster(f) {
  const label = escapeText(f.title);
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
    if (img instanceof HTMLImageElement && img.closest(".art")) img.remove();
  },
  true,
);
function description(f) {
  return [
    f.type === "series" ? "Série" : f.type === "collection" ? "Saga" : "",
    f.year,
    duration(f.minutes),
    ...(f.genres || []).slice(0, 2),
  ]
    .filter(Boolean)
    .join(" · ");
}
function card(f) {
  return `<button class="card" data-id="${f.id}">
 ${poster(f)}
 <span class="caption"><strong>${escapeText(f.title)}</strong><small>${escapeText(description(f))}</small></span>
 ${f.rating != null ? `<span class="rating">★ ${rating(f)}</span>` : ""}
 ${favorites.has(f.id) ? '<span class="saved" aria-label="Favori">♥</span>' : ""}</button>`;
}
let results = [],
  limit = 36;
function appendCards() {
  const start = $("results").childElementCount;
  $("results").insertAdjacentHTML(
    "beforeend",
    results.slice(start, limit).map(card).join(""),
  );
  $("more").hidden = results.length <= limit;
}
function render(reset = true) {
  if (reset) limit = 36;
  results = matching();
  $("count").textContent =
    results.length + " titre" + (results.length > 1 ? "s" : "");
  $("results").replaceChildren();
  appendCards();
  $("filters").classList.toggle(
    "active",
    options.some((id) => $(id).value),
  );
  $("empty").hidden = !!results.length;
  const noFavorites = page === "favoris" && !favorites.size;
  $("empty").querySelector("p").textContent = noFavorites
    ? "Ouvre une fiche et touche le cœur pour ajouter un favori."
    : "Aucun titre ne correspond à ta recherche.";
  const action = $("empty").querySelector("button");
  action.textContent = noFavorites
    ? "Parcourir la collection"
    : "Effacer la recherche et les filtres";
  action.onclick = () =>
    noFavorites ? (location.hash = "collection") : clearFilters();
}
function clearFilters() {
  ["query", ...options].forEach((id) => ($(id).value = ""));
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
  dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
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
    ["Réalisation", f.director],
    ["Avec", f.cast],
    ["Autres titres", f.aliases?.join(" · ")],
    ["Dans le carnet", f.note],
  ].filter(([, v]) => v);
  openDialog(`<article class="sheet">${poster(f)}<div>
 <h2 id="dialog-title">${escapeText(f.title)}</h2>
 <p>${escapeText(description(f))}</p>
 ${f.rating != null ? `<strong>★ ${rating(f)} / 10</strong> · Note du catalogue` : ""}
 ${info.map(([k, v]) => `<p><b>${k}</b><br>${escapeText(v)}</p>`).join("")}
 <label for="personal">Ma note sur cet appareil</label>
 <select id="personal"><option value="">Sans note</option></select>
 <div class="actions">
 <button class="pill glass" id="favorite"></button>
 ${f.trailer ? `<a class="pill primary" href="${trailer(f)}" target="_blank" rel="noopener noreferrer">${icon("play")} Bande-annonce</a>` : ""}
 <a href="${escapeText(link)}" class="pill glass" target="_blank" rel="noopener noreferrer">${label} ${icon("external-link")}</a>
 </div></div></article>`);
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
      icon("heart") + (on ? "Retirer des favoris" : "Ajouter aux favoris");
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
        item.insertAdjacentHTML(
          "beforeend",
          '<span class="saved" aria-label="Favori">♥</span>',
        );
    }
  };
}
$("about").onclick = () =>
  openDialog(
    `<article><h2 id="dialog-title">Mon carnet de cinéma</h2><p>${$("home").querySelector("aside p").textContent}</p><p>Les notes sont celles du catalogue d’origine. Tes notes personnelles et tes favoris restent sur ton appareil. Les bandes-annonces s’ouvrent sur YouTube.</p><p>Fiches enrichies avec Cinemeta, visuels via MetaHub et TMDB. Ce site indépendant n’est ni approuvé ni certifié par TMDB.</p><span class="signature">Lounis</span></article>`,
  );
$("share").onclick = async () => {
  const url =
    location.protocol === "file:"
      ? "https://lounisouamri.github.io/loulou/"
      : location.href.split("#")[0];
  try {
    if (navigator.share)
      await navigator.share({ title: "Lounis Film Vault", url });
    else {
      await navigator.clipboard.writeText(url);
      notify("Lien copié");
    }
  } catch (e) {
    if (e.name !== "AbortError")
      openDialog(
        `<article><h2 id="dialog-title">Partager le site</h2><p>${escapeText(url)}</p></article>`,
      );
  }
};
const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
if (Speech) {
  const speech = new Speech();
  speech.lang = "fr-FR";
  $("voice").hidden = false;
  $("voice").onclick = () => {
    try {
      speech.start();
    } catch {
      speech.stop();
    }
  };
  speech.onstart = () => $("voice").classList.add("active");
  speech.onend = () => $("voice").classList.remove("active");
  speech.onerror = () =>
    notify("Micro indisponible. Essaie la recherche au clavier.");
  speech.onresult = (e) => {
    $("query").value = e.results[0][0].transcript;
    render();
  };
}
function stats() {
  const movies = films.filter((f) => !f.type);
  const timed = movies.filter((f) => f.minutes);
  const rated = movies.filter((f) => f.rating != null);
  const avg = rated.reduce((a, f) => a + f.rating, 0) / rated.length;
  const metrics = [
    [movies.length, "Films"],
    [
      duration(timed.reduce((a, f) => a + f.minutes, 0)),
      `Durée cumulée de ${timed.length} films`,
    ],
    [rating({ rating: avg }) + " / 10", `Moyenne de ${rated.length} notes`],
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
        `<div><span>${escapeText(g)}</span><meter min="0" max="${totals[0][1]}" value="${n}" aria-label="${escapeText(g)}"></meter>${n}</div>`,
    )
    .join("");
}
function navigate() {
  const target = location.hash.slice(1);
  page = ["collection", "favoris", "statistiques"].includes(target)
    ? target
    : "accueil";
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === "#" + page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("home").hidden = page !== "accueil";
  $("collection").hidden = page === "statistiques";
  $("stats").hidden = page !== "statistiques";
  $("heading").textContent =
    page === "favoris" ? "Mes favoris" : "Ma collection";
  $("local").hidden = page !== "favoris";
  if (dialog.open) dialog.close();
  if (page === "statistiques") stats();
  else {
    toggleFilters(false);
    clearFilters();
  }
  window.scrollTo(0, 0);
}
$("top").onclick = () => window.scrollTo(0, 0);
window.onhashchange = navigate;
navigate();
