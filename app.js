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
    .replace(/[^\p{L}\p{N}]+/gu, " ")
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
    "Lounis Film Vault — " + tr("Ma cinémathèque", "My film collection");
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
// La première apparition d'une saga fixe sa place dans la collection.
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
let view = read("view", "grid");
let page = "accueil";

const pitches = {
  tt0477348: [
    "Une mallette pleine de billets, un chasseur et un tueur qui laisse le hasard décider.",
    "A hunter finds a fortune. A killer lets a coin decide who lives.",
  ],
  tt0892769: [
    "Un jeune Viking se lie d’amitié avec le dragon qu’il devait abattre.",
    "A young Viking befriends the dragon he was supposed to kill.",
  ],
  tt0816692: [
    "Un père quitte la Terre pour chercher un avenir à ses enfants, au-delà de notre galaxie.",
    "A father leaves Earth to find his children a future beyond our galaxy.",
  ],
  tt0109830: [
    "Il traverse trente ans d’histoire américaine en gardant une seule personne en tête.",
    "He moves through three decades of American history with one person on his mind.",
  ],
  tt1375666: [
    "Pour son dernier contrat, un voleur de rêves doit implanter une idée.",
    "A dream thief takes one last job. This time, he has to plant an idea.",
  ],
  tt1130884: [
    "Une patiente disparaît d’un hôpital isolé. La tempête approche et le dernier ferry est parti.",
    "A patient vanishes from an island hospital as a storm cuts off the mainland.",
  ],
  tt0120689: [
    "Dans le couloir de la mort, un gardien découvre le don étrange d’un condamné.",
    "A prison guard discovers an extraordinary gift in a man on death row.",
  ],
  tt0111161: [
    "Derrière les murs de Shawshank, une amitié résiste aux années de prison.",
    "An unlikely friendship endures decades behind the walls of Shawshank.",
  ],
  tt15398776: [
    "Dans le désert du Nouveau-Mexique, un physicien mène une course qui changera le monde.",
    "In the New Mexico desert, a physicist leads a race that will change the world.",
  ],
  tt0482571: [
    "Deux illusionnistes londoniens sont prêts à tout pour percer le secret de l’autre.",
    "Two London magicians risk everything to uncover each other’s secrets.",
  ],
  tt0113277: [
    "À Los Angeles, un policier et un braqueur se préparent à leur face-à-face.",
    "A detective and a master thief close in on each other in Los Angeles.",
  ],
  tt0172495: [
    "Un général déchu retrouve les portes de Rome en combattant dans l’arène.",
    "A fallen general fights his way back to Rome through the arena.",
  ],
  tt1745960: [
    "Maverick reprend les commandes pour préparer de jeunes pilotes à une mission impossible.",
    "Maverick returns to train a new generation of pilots for a near-impossible mission.",
  ],
  tt0068646: [
    "Michael voulait rester loin des affaires familiales. Une attaque contre son père change tout.",
    "Michael wanted no part of the family business. An attack on his father changes everything.",
  ],
  tt0209144: [
    "Privé de mémoire à court terme, un homme mène l’enquête à coups de photos et de tatouages.",
    "A man with short-term memory loss follows a trail of photographs and tattoos.",
  ],
  tt0114369: [
    "Deux inspecteurs suivent la piste d’un tueur obsédé par les sept péchés capitaux.",
    "Two detectives hunt a killer obsessed with the seven deadly sins.",
  ],
  tt0910970: [
    "Dernier robot au travail sur Terre, WALL·E voit sa routine bouleversée par une visiteuse.",
    "Earth’s last working robot gets an unexpected visitor.",
  ],
  tt3783958: [
    "À Los Angeles, une actrice et un pianiste de jazz tentent d’accorder leurs rêves.",
    "An actress and a jazz pianist try to make their dreams fit together in Los Angeles.",
  ],
  tt0107290: [
    "Sur une île du Pacifique, les premiers visiteurs d’un parc découvrent ses pensionnaires préhistoriques.",
    "On a Pacific island, a park’s first visitors meet its prehistoric residents.",
  ],
  tt0113247: [
    "Après une nuit d’émeutes, trois amis traversent une journée sous tension.",
    "After a night of riots, three friends face a day on a knife-edge.",
  ],
  tt0088763: [
    "Propulsé en 1955, Marty doit s’assurer que ses parents tombent amoureux.",
    "Stranded in 1955, Marty has to make sure his parents fall in love.",
  ],
  tt1392214: [
    "Deux enfants disparaissent. Un père décide de mener sa propre enquête.",
    "Two children disappear. A father takes the investigation into his own hands.",
  ],
  tt5052448: [
    "Un premier week-end chez les parents de sa copine tourne au cauchemar pour Chris.",
    "Chris’s first weekend with his girlfriend’s parents turns into a nightmare.",
  ],
  tt0120338: [
    "Deux passagers que tout sépare se rencontrent lors de la traversée inaugurale du Titanic.",
    "Two strangers from different worlds meet on the Titanic’s maiden voyage.",
  ],
  tt0139654: [
    "Pour sa première journée aux stups, une recrue découvre les méthodes de son coéquipier.",
    "A rookie’s first day in narcotics exposes his partner’s brutal methods.",
  ],
  tt0119008: [
    "Infiltré dans la mafia, un agent du FBI se prend d’amitié pour l’homme qu’il doit trahir.",
    "An undercover FBI agent befriends the mobster he has to betray.",
  ],
  tt4481414: [
    "Un oncle veut offrir une enfance ordinaire à sa nièce, prodige des mathématiques.",
    "An uncle wants an ordinary childhood for his niece, a maths prodigy.",
  ],
  tt1285016: [
    "Dans une chambre d’étudiant, une idée va créer un empire et défaire des amitiés.",
    "A dorm-room idea builds an empire and tears friendships apart.",
  ],
  tt1596363: [
    "Quelques financiers parient contre un marché immobilier que tout le monde croit indestructible.",
    "A handful of outsiders bet against a housing market everyone thinks is invincible.",
  ],
  tt3748528: [
    "Une équipe de rebelles tente de voler les plans de l’Étoile de la mort.",
    "A band of rebels sets out to steal the Death Star plans.",
  ],
  tt0936501: [
    "Un ancien agent a quelques heures pour retrouver sa fille enlevée à Paris.",
    "A former operative races to find his daughter after she is kidnapped in Paris.",
  ],
  tt0840361: [
    "À Boston, un braqueur se rapproche d’une témoin de son dernier casse.",
    "A Boston bank robber grows close to a witness from his latest heist.",
  ],
  tt2911666: [
    "Une bande de malfrats réveille la colère d’un tueur à la retraite.",
    "A gang of thieves brings a retired assassin back into action.",
  ],
  tt1024648: [
    "Pour sauver six Américains à Téhéran, un agent monte un faux tournage de science-fiction.",
    "To rescue six Americans in Tehran, an agent invents a sci-fi film production.",
  ],
  tt0499549: [
    "Sur Pandora, un ancien marine découvre le peuple qu’il est chargé d’infiltrer.",
    "On Pandora, a former marine gets to know the people he was sent to infiltrate.",
  ],
  tt0470752: [
    "Dans une maison coupée du monde, un programmeur doit tester la conscience d’une IA.",
    "At a remote estate, a programmer must test whether an AI is conscious.",
  ],
  tt0365748: [
    "Pour survivre aux zombies, Shaun a un plan très britannique. Direction le pub.",
    "Shaun’s plan for surviving a zombie outbreak starts with a trip to the pub.",
  ],
};
// Tirage sans remise sur tous les films, même sans note ou bande-annonce.
function pickFeatures(previous = []) {
  return shuffledTitles(moviesOnly, previous, 5);
}
let recentSlides = [];
try {
  const saved = JSON.parse(sessionStorage.getItem("lfv.lastFeatures") || "[]");
  if (Array.isArray(saved)) recentSlides = saved.slice(0, 5);
} catch {}
let featured = pickFeatures(recentSlides);
const hero = document.querySelector(".hero");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
let paused = motion.matches,
  timer,
  visible = true,
  touch;
function scheduleSlides() {
  clearTimeout(timer);
  const control = $("rotation");
  if (
    page === "accueil" &&
    visible &&
    !document.hidden &&
    !$("home").hidden &&
    !$("screen") &&
    !document.querySelector("dialog").open
  )
    preloadNeighbors();
  const live = paused ? "polite" : "off";
  if ($("slideCopy").getAttribute("aria-live") !== live)
    $("slideCopy").setAttribute("aria-live", live);
  if (control.dataset.paused !== String(paused)) {
    control.innerHTML = paused ? icon("play") : icon("pause");
    control.dataset.paused = String(paused);
  }
  control.setAttribute(
    "aria-label",
    paused
      ? tr("Reprendre le défilement", "Resume slideshow")
      : tr("Mettre en pause", "Pause slideshow"),
  );
  if (
    !paused &&
    visible &&
    !document.hidden &&
    page === "accueil" &&
    !$("screen") &&
    !document.querySelector("dialog").open
  )
    timer = setTimeout(() => showSlide(current + 1), 5000);
}
$("rotation").onclick = () => {
  paused = !paused;
  scheduleSlides();
};
motion.addEventListener("change", () => {
  paused = motion.matches;
  scheduleSlides();
});
document.addEventListener("visibilitychange", scheduleSlides);
document.querySelector("dialog").addEventListener("close", scheduleSlides);
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting;
  scheduleSlides();
}).observe(hero);
hero.addEventListener(
  "touchstart",
  (e) => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  },
  { passive: true },
);
hero.addEventListener(
  "touchend",
  (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.clientX,
      dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6)
      showSlide(current + (dx < 0 ? 1 : -1));
  },
  { passive: true },
);
// Garder en mémoire uniquement le visuel courant et ses voisins.
// Un clic met à jour le texte immédiatement et réutilise l'image décodée.
const frames = new Map();
let warmTimer,
  slideToken = 0;
function frameFor(f, priority) {
  if (!frames.has(f.id)) {
    frames.set(f.id, loadVisual(landscapeURL(f.id, true), priority));
  }
  const frame = frames.get(f.id);
  if (priority === "high") frame.img.fetchPriority = "high";
  return frame;
}
function preloadNeighbors() {
  clearTimeout(warmTimer);
  if (lightConnection()) return;
  warmTimer = setTimeout(() => {
    if (page !== "accueil" || !visible || document.hidden || dialog.open)
      return;
    for (const offset of innerWidth <= 600 ? [1, -1] : [1, -1, 2]) {
      const i = (current + featured.length + offset) % featured.length;
      // Préparer le prochain panorama directement en HD lorsque le réseau le permet.
      const film = featured[i];
      if (offset === 1 && !frames.has(film.id)) {
        const full = loadVisual(hdBackground(film.id));
        frames.set(film.id, full);
        full.ready.then((img) => {
          if (!img && frames.get(film.id) === full) {
            frames.delete(film.id);
            if (
              page === "accueil" &&
              visible &&
              !document.hidden &&
              !dialog.open
            )
              frameFor(film, "low");
          }
        });
      } else {
        frameFor(film, "low");
        if (offset === 1) loadVisual(hdBackground(film.id));
      }
    }
  }, 120);
}
function paintSlide(f, direction) {
  const token = ++slideToken;
  const scene = $("scene");
  const keep = new Set(
    [0, 1, -1, 2].map(
      (delta) =>
        featured[(current + delta + featured.length) % featured.length].id,
    ),
  );
  for (const key of frames.keys()) {
    if (keep.has(key)) continue;
    frames.delete(key);
  }
  const old = scene.querySelector("img:last-child");
  for (const el of scene.querySelectorAll("img")) if (el !== old) el.remove();
  const palette = ["#a95730", "#33617e", "#87612e", "#3e7067", "#804050"];
  const tint = palette[(Number(f.id.slice(-3)) || 0) % palette.length];
  scene.style.setProperty("--tint", tint);
  if (!motion.matches && token > 1) {
    const flare = $("flare"),
      copy = $("slideCopy");
    for (const el of [flare, copy])
      el.getAnimations().forEach((a) => a.cancel());
    flare.animate(
      [
        {
          transform: `translateX(${-55 * direction}%) skewX(-17deg)`,
          opacity: 0,
        },
        { opacity: 0.8, offset: 0.32 },
        {
          transform: `translateX(${65 * direction}%) skewX(-17deg)`,
          opacity: 0,
        },
      ],
      { duration: 570, easing: "ease-out" },
    );
    copy.animate(
      [
        { opacity: 0.48, transform: `translateX(${direction * 14}px)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: 310, easing: "ease-out" },
    );
  }
  const active = frameFor(f, "high");
  let sharp = false;
  function paint(img, hd = false, fallback = false) {
    if (token !== slideToken || sharp || !img) return;
    sharp = hd;
    img.dataset.id = f.id;
    img.classList.toggle("fallback", fallback);
    const previous = scene.querySelector("img:last-child");
    if (previous === img) return;
    for (const el of scene.querySelectorAll("img"))
      if (el !== previous) el.remove();
    scene.append(img);
    if (motion.matches || !img.animate || page !== "accueil") {
      previous?.remove();
      return;
    }
    const zoom = previous?.dataset.id !== f.id;
    const animation = img.animate(
      [
        {
          opacity: 0,
          transform: zoom
            ? `translateX(${direction * 1.2}%) scale(1.03)`
            : "none",
        },
        { opacity: 1, transform: "none" },
      ],
      { duration: zoom ? 340 : 165, easing: "ease-out" },
    );
    animation.onfinish = () => {
      if (previous && scene.lastElementChild === img) previous.remove();
    };
  }
  const full = hdBackground(f.id);
  const cached = pictures.get(full)?.img;
  if (cached?.naturalWidth) paint(cached, true);
  else {
    requestSharp(
      full,
      () => token === slideToken && page === "accueil",
      (img) => paint(img, true),
      token === 1 ? 0 : 120,
    );
    active.ready.then((img) => {
      if (token !== slideToken || sharp) return;
      if (img) paint(img);
      else
        loadVisual(posterURL(f)).ready.then((backup) =>
          paint(backup, false, true),
        );
    });
  }
  if (old)
    setTimeout(() => {
      if (token === slideToken && old.dataset.id !== f.id) old.remove();
    }, 400);
}
let current = 0,
  pendingSlide;
function showSlide(index) {
  const direction = index < current ? -1 : 1;
  if (index >= featured.length) featured = pickFeatures(recentSlides);
  current = (index + featured.length) % featured.length;
  const f = featured[current];
  $("feature").textContent = filmTitle(f);
  $("feature").classList.toggle("long", filmTitle(f).length > 15);
  $("feature").classList.toggle("very-long", filmTitle(f).length > 31);
  const credits = [
    f.director ? tr("Réalisation de ", "Directed by ") + f.director : "",
    f.cast ? tr("Avec ", "Starring ") + f.cast : "",
  ].filter(Boolean);
  $("pitch").textContent = pitches[f.id]
    ? tr(...pitches[f.id])
    : credits.join(" · ") ||
      countries(f).join(" · ") ||
      tr(
        "À découvrir dans la collection",
        "Explore this film in the collection",
      );
  scheduleSlides();
  $("meta").innerHTML = [
    f.year,
    duration(f.minutes),
    f.genres?.length ? escapeText(genreName(f.genres[0])) : "",
    f.rating != null ? `<b>★  ${rating(f)}</b>` : "",
  ]
    .filter(Boolean)
    .join("<i></i>");
  $("watch").hidden = !f.trailer;
  if (f.trailer) $("watch").href = trailer(f);
  else $("watch").removeAttribute("href");
  $("dots").textContent = current + 1 + " / " + featured.length;
  const scene = $("scene");
  if (page === "accueil" && scene.dataset.id !== f.id) {
    recentSlides = [f.id, ...recentSlides.filter((id) => id !== f.id)].slice(
      0,
      5,
    );
    try {
      sessionStorage.setItem("lfv.lastFeatures", JSON.stringify(recentSlides));
    } catch {}
    scene.dataset.id = f.id;
    cancelAnimationFrame(pendingSlide);
    // Fusionner les entrées rapprochées avant d’engager une requête d’image.
    if (!slideToken) paintSlide(f, direction);
    else pendingSlide = requestAnimationFrame(() => paintSlide(f, direction));
  }
}
$("prev").onclick = () => showSlide(current - 1);
$("next").onclick = () => showSlide(current + 1);
$("details").onclick = () => detail(featured[current], null, featured);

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
// Réutiliser le même comparateur pour les milliers de paires du tri alphabétique.
const titleOrder = {
  fr: new Intl.Collator("fr", { numeric: true }),
  en: new Intl.Collator("en", { numeric: true }),
};
const sorts = {
  title: (a, b) => titleOrder[language].compare(filmTitle(a), filmTitle(b)),
  rating: (a, b) => (b.rating ?? -1) - (a.rating ?? -1),
  year: (a, b) => (b.year || 0) - (a.year || 0),
  old: (a, b) => (a.year || 9999) - (b.year || 9999),
};
const options = ["genre", "decade", "minimum", "sort"];
const defaultFilter = (id) =>
  id === "sort" && (page === "collection" || page === "category")
    ? "rating"
    : "";
function matching() {
  const { terms, accepts } = parseSearch($("query").value);
  const genre = $("genre").value;
  const era = Number($("decade").value);
  const minimum = Number($("minimum").value);
  const pool = shelf().filter(
    (f) =>
      (!genre || f.genres?.includes(genre)) &&
      (!era || decade(f) === era) &&
      (!minimum || f.rating >= minimum) &&
      accepts(f),
  );
  let result = terms.length
    ? pool.filter((f) => terms.every((t) => searchable.get(f.id).includes(t)))
    : pool;
  approximate = false;
  if (!result.length && terms.length) {
    result = similarSearch(pool, terms);
    approximate = result.length > 0;
  }

  if (page === "sagas")
    return [...new Set(result.map((f) => f.saga))].sort((a, b) =>
      a.localeCompare(b, language),
    );
  const compare = sorts[$("sort").value];
  if (compare) return result.sort(compare);
  // Une recherche ciblée sur une seule saga retrouve l'ordre de sortie.
  if (
    page === "accueil" &&
    terms.length &&
    terms[0] &&
    result[0]?.saga &&
    result.every((f) => f.saga === result[0].saga)
  )
    return result.sort((a, b) => (a.year ?? 0) - (b.year ?? 0));
  return result;
}

function poster(
  f,
  priority = false,
  defer = false,
  width = priority ? 320 : 138,
) {
  const label = escapeText(filmTitle(f));
  const arabic =
    f.still && f.aliases?.find((name) => /\p{Script=Arabic}/u.test(name));
  const img =
    f.type === "collection"
      ? ""
      : `<img width="240" height="360" loading="${priority ? "eager" : "lazy"}" fetchpriority="${priority ? "high" : "auto"}" decoding="async" ${defer && !priority ? "data-src" : "src"}="${escapeText(posterURL(f, width))}" alt="">`;
  return `<span class="art${f.still ? " still-art" : ""}" aria-hidden="true"><span>${label}${arabic ? `<b lang="ar" dir="rtl">${escapeText(arabic)}</b>` : ""}</span>${img}</span>`;
}
document.addEventListener(
  "error",
  (event) => {
    const img = event.target;
    if (
      img instanceof HTMLImageElement &&
      img.closest(".art") &&
      img.src.includes("/poster/medium/")
    ) {
      img.src = img.src.replace("/poster/medium/", "/poster/small/");
      return;
    }
    if (
      img instanceof HTMLImageElement &&
      (img.closest(".art, .category-card") ||
        img.classList.contains("panorama"))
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
function card(f, priority = false, grid = false, width) {
  return `<button class="card" data-id="${f.id}">
 ${poster(f, priority === true, grid === true, width)}
 ${page === "top50" ? '<span class="rank">' + String(topFifty.indexOf(f) + 1).padStart(2, "0") + "</span>" : ""}
 <span class="caption"><strong>${escapeText(filmTitle(f))}</strong><small>${escapeText(description(f))}</small></span>
 ${f.rating != null ? `<span class="rating">★ ${rating(f)}</span>` : ""}
</button>`;
}
let results = [],
  limit = batchSize;
function appendCards(keep) {
  const start = keep ? 0 : $("results").childElementCount;
  // En ordre de la collection, terminer la saga avant le bouton « Afficher la suite ».
  const saga = results[limit - 1]?.saga;
  if (page !== "accueil" && !$("sort").value && saga) {
    while (results[limit]?.saga === saga) limit++;
  }
  const items = results.slice(start, limit);
  const strip = $("catalogue").classList.contains("discover");
  const count = gridColumns();
  const width = view === "list" ? 68 : gridPosterWidth(count);
  const markup = (f, i) =>
    page === "sagas"
      ? sagaCard(f)
      : card(
          f,
          !start &&
            i < count &&
            !strip &&
            !keep &&
            page !== "accueil" &&
            !restoringPosition,
          true,
          width,
        );
  if (keep) {
    // Ne pas retirer puis réinsérer les mêmes affiches à chaque frappe.
    const row = $("results");
    const needed = new Set(items.map((f) => f.id));
    for (const [id, node] of keep) if (!needed.has(id)) node.remove();
    const fragment = document.createElement("template");
    fragment.innerHTML = items
      .map((f, i) => (keep.has(f.id) ? "" : markup(f, i)))
      .join("");
    for (const [i, f] of items.entries()) {
      const node = keep.get(f.id) || fragment.content.firstElementChild;
      if (row.children[i] !== node)
        row.insertBefore(node, row.children[i] || null);
    }
  } else
    $("results").insertAdjacentHTML("beforeend", items.map(markup).join(""));
  observePosters();
  $("more").hidden = strip || results.length <= limit;
}
function render(reset = true, typing = false) {
  posterObserver.disconnect();
  if (!typing) hideMatches();
  $("exploreTools").hidden = !["accueil", "collection"].includes(page);
  results = matching();
  $("similarHint").hidden = !approximate;
  $("immersive").hidden = ["categories", "sagas"].includes(page);
  $("immersive").disabled = !results.some((f) => !f.type);
  $("heading").setAttribute("aria-level", page === "accueil" ? "2" : "1");
  prepareRandom();
  const discoveryMode = setDiscovery();
  if (reset)
    limit = discoveryMode ? 12 : page === "top50" ? topFifty.length : batchSize;
  $("results").classList.toggle("category-grid", page === "categories");
  $("results").classList.toggle(
    "rows",
    view === "list" && !["sagas", "categories"].includes(page),
  );
  if (page === "categories") {
    $("more").hidden = $("empty").hidden = true;
    renderCategories();
    return;
  }
  $("count").textContent =
    page === "sagas"
      ? results.length + (results.length === 1 ? " saga" : " sagas")
      : results.length +
        tr(
          results.length > 1 ? " titres" : " titre",
          results.length === 1 ? " title" : " titles",
        );
  const keep =
    typing && page !== "sagas"
      ? new Map(
          Array.from($("results").children, (node) => [node.dataset.id, node]),
        )
      : null;
  if (!keep) $("results").replaceChildren();
  appendCards(keep);
  if (discoveryMode) {
    $("results").scrollLeft = 0;
    requestAnimationFrame(updateStrip);
  }
  $("filters").classList.toggle(
    "active",
    options.some((id) => $(id).value !== defaultFilter(id)),
  );
  $("empty").hidden = !!results.length;
  $("empty").querySelector("p").textContent = tr(
    "Aucun titre ne correspond à ta recherche.",
    "No titles match your search.",
  );
  const action = $("empty").querySelector("button");
  action.textContent = tr(
    "Effacer la recherche et les filtres",
    "Clear search and filters",
  );
  action.onclick = clearFilters;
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
  limit += batchSize;
  appendCards();
  $("results").children[first]?.focus({ preventScroll: true });
};
$("filters").onclick = () => toggleFilters($("panel").hidden);
$("reset").onclick = clearFilters;
setupDiscovery();
$("mood").onclick = openMood;
$("openTimeline").onclick = openTimeline;
$("openCompare").onclick = () => openCompare();
$("category-sort").onchange = renderCategories;
options.forEach((id) => ($(id).onchange = () => render()));
for (const mode of ["grid", "list"])
  $(mode).onclick = () => {
    setView(mode);
    if (page === "accueil") render();
    save("view", mode);
  };
setView(view);
$("results").onclick = (e) => {
  const item = e.target.closest("[data-id]");
  if (item)
    detail(
      byId.get(item.dataset.id),
      null,
      $("catalogue").classList.contains("discover")
        ? results.slice(0, 12)
        : results,
    );
};

const dialog = document.querySelector("dialog");
const dialogPosters = posterLoader(dialog);
function openDialog(view, direction = 0) {
  dialogPosters.disconnect();
  if (typeof view === "string") $("content").innerHTML = view;
  else $("content").replaceChildren(view);
  if (!dialog.open) dialog.showModal();
  if (
    !motion.matches &&
    !document.getElementById("cut") &&
    $("content").animate
  ) {
    const content = $("content");
    content.getAnimations().forEach((a) => a.cancel());
    content.animate(
      [
        {
          opacity: direction ? 0.48 : 0.2,
          transform: direction
            ? `translateX(${direction * 25}px)`
            : "translateY(10px)",
        },
        { opacity: 1, transform: "none" },
      ],
      { duration: 210, easing: "ease-out" },
    );
  }
  scheduleSlides();
  dialog.scrollTop = 0;
  for (const image of $("content").querySelectorAll("img[data-src]"))
    dialogPosters.observe(image);
}
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close();
};
let lastRandom;
$("random").onclick = () => {
  if (!nextRandom) return;
  lastRandom = nextRandom;
  detail(
    lastRandom,
    null,
    results.flatMap((f) =>
      typeof f === "string" ? sagas.get(f) || [] : f.type ? [] : [f],
    ),
  );
  prepareRandom();
};
dialog.addEventListener("close", () => {
  if (!dialog.open) dialogPosters.disconnect();
  if (location.hash.startsWith("#film/") && location.protocol !== "file:")
    history.replaceState(null, "", location.pathname + location.search);
});
// Les textes des fiches sont indépendants du premier affichage du catalogue.
let synopsisRequest;
function loadSynopses() {
  if (window.synopses) return Promise.resolve();
  if (!synopsisRequest) {
    synopsisRequest = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "data/synopses.js?v=spotlight";
      script.onload = () => resolve();
      script.onerror = () => {
        synopsisRequest = null;
        script.remove();
        resolve();
      };
      document.head.append(script);
    });
  }
  return synopsisRequest;
}
function synopsisView(f, loaded = false) {
  if (
    !loaded &&
    !window.synopses &&
    !f.synopsis &&
    !f.synopsisEn &&
    f.type !== "collection"
  )
    return `<section class="synopsis" aria-busy="true"><h3>Synopsis</h3><p>${tr("Chargement…", "Loading…")}</p></section>`;
  const row = window.synopses?.[f.id];
  const french = f.synopsis || row?.[0];
  const english = f.synopsisEn || row?.[1];
  const lang = (language === "fr" && french) || !english ? "fr" : "en";
  const content = lang === "fr" ? french : english;
  if (!content)
    return f.type === "collection"
      ? ""
      : `<section class="synopsis"><h3>Synopsis</h3><p>${tr("Aucun synopsis vérifié pour ce film.", "No verified synopsis is available for this film.")}</p></section>`;
  const source =
    lang === "fr" && row?.[2]
      ? `<a href="https://www.allocine.fr/film/fichefilm_gen_cfilm=${row[2]}.html" target="_blank" rel="noopener noreferrer">AlloCiné ↗</a>`
      : row && row[1] && !row[2] && lang === "fr"
        ? "Cinemeta · traduction"
        : row && lang === "en"
          ? row[2] === "314778"
            ? "AlloCiné · translation"
            : "Cinemeta"
          : "";
  return `<section class="synopsis"><h3>Synopsis</h3><p lang="${lang}">${escapeText(content)}</p>${source ? `<small>${source}</small>` : ""}</section>`;
}

function detail(f, backToSelection, sequence = moviesOnly, direction = 0) {
  const link =
    f.allocine ||
    (f.type === "collection"
      ? "https://www.007.com/the-films/"
      : /^tt\d+$/.test(f.id)
        ? "https://www.imdb.com/title/" + f.id + "/"
        : "");
  const label = f.allocine
    ? "AlloCiné"
    : f.type === "collection"
      ? "007.com"
      : "IMDb";
  const info = [
    [tr("Pays de production", "Production countries"), countries(f).join(", ")],
    [
      tr("Autres titres", "Other titles"),
      [...new Set([f.title, f.titleEn, ...(f.aliases || [])])]
        .filter((name) => name && name !== filmTitle(f))
        .join(" · "),
    ],
    [tr("Dans la collection", "Personal note"), f.note],
  ].filter(([, v]) => v);
  openDialog(
    `<article class="sheet" data-film="${f.id}">${backdrop(f)}${poster(f, true)}<div class="film-info">
 ${f.saga && sagas.has(f.saga) ? '<a class="saga-link" href="#saga/' + sagas.get(f.saga)[0].id + '">' + escapeText(f.saga) + " ↗</a>" : ""}
 <h2 id="dialog-title">${escapeText(filmTitle(f))}</h2>
 <p>${escapeText(description(f))}</p>
 ${f.rating != null ? `<strong>★ ${rating(f)} / 10</strong> · ${tr("Note du catalogue", "Catalog rating")}` : ""}
 ${synopsisView(f)}${creditsView(f)}
 ${info.map(([k, v]) => `<p><b>${k}</b><br>${escapeText(v)}</p>`).join("")}
 <label for="personal">${tr("Ma note sur cet appareil", "My rating on this device")}</label>
 <select id="personal"><option value="">${tr("Sans note", "Not rated")}</option></select>
 <div class="actions">
 ${!f.type ? `<button class="pill glass" id="compareFilm">${icon("compare")}${tr("Comparer", "Compare")}</button>` : ""}
 <button class="pill glass" id="shareFilm">${icon("share-2")}${tr("Partager", "Share")}</button>
 ${f.trailer ? `<a class="pill primary" href="${trailer(f)}" target="_blank" rel="noopener noreferrer">${icon("play")} ${tr("Bande-annonce", "Trailer")}</a>` : ""}
 ${link ? `<a href="${escapeText(link)}" class="pill glass" target="_blank" rel="noopener noreferrer">${label} ${icon("external-link")}</a>` : ""}
 </div><p id="shared" role="status" hidden></p></div>${suggestions(f)}</article>`,
    direction,
  );
  const pending = dialog.querySelector(".synopsis[aria-busy]");
  if (pending)
    loadSynopses().then(() => {
      // Une autre fiche peut être ouverte avant l’arrivée des textes.
      if (pending.isConnected) pending.outerHTML = synopsisView(f, true);
    });
  showPanorama(f, document.querySelector(".sheet .panorama"));
  connectPeople(f, backToSelection, sequence);
  setupFilmNavigation(f, backToSelection, sequence);
  if (backToSelection) {
    const back = document.createElement("button");
    back.className = "selection-back";
    back.innerHTML =
      icon("chevron-left") + tr("Retour aux films", "Back to films");
    back.onclick = backToSelection;
    document.querySelector(".sheet").prepend(back);
  }
  if (!f.type)
    $("compareFilm").onclick = () => {
      const y = dialog.scrollTop;
      openCompare(f, () => {
        detail(f, backToSelection, sequence);
        dialog.scrollTop = y;
        $("compareFilm").focus({ preventScroll: true });
      });
      $("compare")
        .querySelector('[data-change="1"]')
        .focus({ preventScroll: true });
    };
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
          setFilmLink(next);
          detail(
            next,
            backToSelection,
            sequence.includes(next) ? sequence : moviesOnly,
          );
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
}
$("about").onclick = () =>
  openDialog(
    `<article><h2 id="dialog-title">${tr("Ma cinémathèque", "My film collection")}</h2><p>${$("home").querySelector("aside p").textContent}</p><p>${tr("Les notes publiques sont celles de ma collection. Tes notes personnelles restent sur ton appareil. Les bandes-annonces s’ouvrent sur YouTube.", "Public ratings are from my film collection. Your personal ratings stay on this device. Trailers open on YouTube.")}</p><p>${tr("Synopsis via AlloCiné et Cinemeta, visuels via MetaHub et TMDB. Ce site indépendant n’est ni approuvé ni certifié par TMDB.", "Synopses from AlloCiné and Cinemeta. Images via MetaHub and TMDB. This independent site is not endorsed or certified by TMDB.")}</p><span class="signature">Lounis</span></article>`,
  );
$("share").onclick = () => shareLink();
async function shareLink(f) {
  const base =
    location.protocol === "file:"
      ? "https://lounisouamri.github.io/loulou/"
      : location.href;
  const url = new URL(
    (f ? "film/" + encodeURIComponent(f.id) + ".html" : "./") +
      "?lang=" +
      language,
    base,
  ).href;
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
    searchInput();
  };
}
// L’en-tête reste fixe. Ne jamais bloquer la navigation sur la fin d’un effet.
let currentRoute;
let reloadingHome = false;
// Une entrée par rubrique, sans modifier les URL partagées ou l'accueil aléatoire.
const browseHistory = new Map();
try {
  const stored = read("browse", []);
  for (const [route, state] of stored.slice(-12)) {
    if (typeof route === "string" && state && typeof state === "object")
      browseHistory.set(route, state);
  }
} catch {}
const browseFields = ["query", ...options, "category-sort"];
function browsing() {
  return page !== "accueil" && page !== "statistiques";
}
function persistBrowse() {
  while (browseHistory.size > 12)
    browseHistory.delete(browseHistory.keys().next().value);
  try {
    localStorage.setItem("lfv.browse", JSON.stringify([...browseHistory]));
  } catch {} // La navigation reste disponible si le stockage est bloqué.
}
function rememberBrowse() {
  if (reloadingHome || !currentRoute || !browsing()) return;
  browseHistory.delete(currentRoute);
  const y = Math.max(0, Math.round(window.scrollY));
  const filtered =
    $("query").value || options.some((id) => $(id).value !== defaultFilter(id));
  if (
    y ||
    filtered ||
    limit > batchSize ||
    (page === "categories" && $("category-sort").value === "size")
  ) {
    // Conserver le premier titre visible et son décalage si la grille change de largeur.
    const header = document
      .querySelector("header")
      .getBoundingClientRect().bottom;
    const card =
      y &&
      Array.from($("results").children).find(
        (el) => el.getBoundingClientRect().bottom > header,
      );
    browseHistory.set(currentRoute, {
      fields: Object.fromEntries(browseFields.map((id) => [id, $(id).value])),
      open: !$("panel").hidden,
      limit,
      y,
      anchor: card ? card.dataset.id || card.hash : "",
      offset: card ? card.getBoundingClientRect().top - header : 0,
    });
  }
  persistBrowse();
}
let restoringPosition = false;
function openShelf() {
  const state = browsing() && browseHistory.get(location.hash);
  toggleFilters(!!state?.open && page !== "categories");
  for (const id of browseFields) {
    const field = $(id);
    const saved = state?.fields?.[id];
    const initial = id === "category-sort" ? "name" : defaultFilter(id);
    field.value = typeof saved === "string" ? saved : initial;
    if (id !== "query" && field.selectedIndex < 0) field.value = initial;
  }
  if (!state) {
    render();
    return;
  }
  limit =
    page === "top50"
      ? topFifty.length
      : Math.min(films.length, Math.max(batchSize, Number(state.limit) || 0));
  restoringPosition = state.y > 0;
  render(false);
  restoringPosition = false;
  return state;
}
function placeShelf(state) {
  let y = Number(state?.y) || 0;
  if (y && state.anchor) {
    const card = Array.from($("results").children).find(
      (el) => (el.dataset.id || el.hash) === state.anchor,
    );
    if (card) {
      const header = document
        .querySelector("header")
        .getBoundingClientRect().bottom;
      y =
        window.scrollY +
        card.getBoundingClientRect().top -
        header -
        (Number(state.offset) || 0);
    }
  }
  window.scrollTo({ top: y, behavior: "instant" });
}
window.addEventListener("pagehide", rememberBrowse);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) rememberBrowse();
});

const routeAnimations = new Set();
function animateRoute(oldPage, oldTab, newTab, crossfade) {
  for (const animation of routeAnimations) animation.cancel();
  routeAnimations.clear();
  const previous = currentRoute;
  currentRoute = location.hash || "#accueil";
  if (
    !previous ||
    previous === currentRoute ||
    motion.matches ||
    dialog.open ||
    !Element.prototype.animate
  )
    return;
  function enter(node, frames, delay = 0) {
    if (!node) return;
    const animation = node.animate(frames, {
      duration: 310,
      delay,
      easing: "cubic-bezier(.16,.8,.23,1)",
      fill: "backwards",
    });
    routeAnimations.add(animation);
    animation.onfinish = () => routeAnimations.delete(animation);
  }
  if (oldTab && oldTab !== newTab) {
    const before = oldTab.getBoundingClientRect(),
      after = newTab.getBoundingClientRect();
    const indicator = document.querySelector("#nav-glide");
    indicator.style.width = after.width + "px";
    indicator.style.height = after.height + "px";
    indicator.style.left = newTab.offsetLeft + "px";
    indicator.style.top = newTab.offsetTop + "px";
    enter(indicator, [
      {
        transform: `translateX(${before.left - after.left}px) scaleX(${before.width / after.width})`,
        opacity: 0.9,
      },
      { opacity: 0.8, offset: 0.55 },
      { transform: "none", opacity: 0 },
    ]);
  }
  // Le fondu anime déjà toute la zone visible. Garder les cartes stables.
  if (crossfade) return;
  const rise = [
    { transform: "translateY(12px)", opacity: 0.28 },
    { transform: "none", opacity: 1 },
  ];
  if (page === "statistiques") {
    enter(document.querySelector(".stats-head"), rise);
    enter(document.querySelector(".recap-banner"), rise, 38);
    enter(document.querySelector(".charts"), rise, 74);
  } else if (page === "accueil") {
    enter(document.querySelector(".stage"), rise);
    enter(document.querySelector(".intro"), rise, 40);
  } else {
    if (oldTab !== newTab) enter(document.querySelector(".toolbar"), rise);
    const tabs = [
      "collection",
      "categories",
      "category",
      "top50",
      "recents",
      "sagas",
      "saga",
    ];
    const shift = tabs.indexOf(oldPage) > tabs.indexOf(page) ? -14 : 14;
    const cards = Array.from($("results").children).slice(0, 12);
    for (const [i, card] of cards.entries()) {
      enter(
        card,
        [
          { opacity: 0.22, transform: `translate(${shift}px,6px)` },
          { opacity: 1, transform: "none" },
        ],
        Math.min(90, i * 10),
      );
    }
  }
}
// Les fragments désignent des pages, sans ancre qui ferait défiler la vue quittée.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
let activeTransition;

function navigate() {
  activeTransition?.skipTransition();
  activeTransition = null;
  const next = location.hash || "#accueil";
  const primary = ["#accueil", "#collection", "#statistiques"];
  if (
    !currentRoute ||
    currentRoute === next ||
    !primary.includes(next) ||
    dialog.open ||
    document.hidden ||
    motion.matches ||
    !document.startViewTransition
  ) {
    renderRoute(false);
    return;
  }
  const transition = document.startViewTransition(() => {
    // Des clics rapprochés ne doivent pas réafficher une destination périmée.
    if (activeTransition === transition) renderRoute(true);
  });
  activeTransition = transition;
  transition.ready.catch(() => {}); // Une navigation interrompue est normale.
  transition.finished.finally(() => {
    if (activeTransition === transition) activeTransition = null;
  });
}
function renderRoute(crossfade) {
  rememberBrowse();
  hideMatches();
  const oldPage = page;
  const oldTab = document.querySelector("nav a[aria-current]");
  const recapRoute = location.hash.match(
    /^#(?:quiz|replay|bilan)(?:\/(\d{4}))?$/,
  );
  const target = recapRoute
    ? "statistiques"
    : location.hash === "#top10"
      ? "top50"
      : location.hash.slice(1);
  const linked = target.startsWith("film/") ? byId.get(target.slice(5)) : null;
  activeSaga = target.startsWith("saga/")
    ? byId.get(target.slice(5))?.saga
    : "";
  activeGenre = genres.find((g) => categoryLink(g) === target);
  page = activeGenre
    ? "category"
    : sagas.has(activeSaga)
      ? "saga"
      : [
            "collection",
            "statistiques",
            "categories",
            "top50",
            "recents",
            "sagas",
          ].includes(target)
        ? target
        : "accueil";
  const navPage = [
    "saga",
    "top50",
    "recents",
    "sagas",
    "category",
    "categories",
  ].includes(page)
    ? "collection"
    : page;
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.hash === "#" + navPage) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("home").hidden = page !== "accueil";
  if (page === "accueil") showSlide(current);
  else scheduleSlides();
  $("catalogue").hidden = page === "statistiques";
  $("stats").hidden = page !== "statistiques";
  updateHeading();
  $("storyDialog")?.close();
  if (dialog.open) dialog.close();
  let resume;
  $("screen")?.close();
  if (page === "statistiques") stats();
  else resume = openShelf();
  placeShelf(resume);
  updateClap();
  if (page === "collection" && document.activeElement?.matches(".skip")) {
    $("catalogue").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  if (linked) detail(linked);
  if (recapRoute) {
    const year = recapRoute[1] || "";
    if (!year || releaseYears.includes(year)) {
      openRecap(year, location.hash.startsWith("#quiz") ? "quiz" : "full");
    } else
      notify(
        tr(
          "Aucun film de la collection n’est sorti cette année.",
          "No films in the collection were released that year.",
        ),
      );
  }
  animateRoute(
    oldPage,
    oldTab,
    document.querySelector("nav a[aria-current]"),
    crossfade,
  );
}
function updateHeading() {
  shelfSetup();
  $("heading").textContent =
    page === "categories"
      ? tr("Catégories", "Categories")
      : page === "category"
        ? genreName(activeGenre)
        : page === "saga"
          ? activeSaga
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

$("quickQuiz").addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openRecap("", "quiz");
});

const brand = document.querySelector(".brand");
brand.addEventListener("click", (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  // Ne pas réenregistrer les filtres au départ de la page.
  if (reloadingHome) return;
  reloadingHome = true;
  browseHistory.clear();
  persistBrowse();
  save("view", "grid");
  // Le fragment seul ne recharge pas le document. Garder la langue et
  // l'historique des tirages pour éviter de présenter les mêmes films.
  try {
    history.replaceState(null, "", "#accueil");
  } catch {
    location.hash = "accueil";
  }
  location.reload();
});

const clap = $("top");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
const headerBar = document.querySelector("header");
function updateClap() {
  const y = window.scrollY;
  headerBar.classList.toggle("scrolled", y > 32);
  const hidden = y < 180 && !clap.classList.contains("clapping");
  if (clap.hidden !== hidden) clap.hidden = hidden;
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
// Un lien vers le fragment courant ne déclenche pas hashchange.
document.querySelector(".skip").addEventListener("click", (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  e.currentTarget.focus({ preventScroll: true });
  if (location.hash !== "#collection") location.hash = "collection";
  else {
    $("catalogue").focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
});
document.querySelectorAll("nav a, #all").forEach((link) => {
  link.addEventListener("click", (event) => {
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey ||
      link.hash !== location.hash
    )
      return;
    event.preventDefault();
    window.scrollTo(0, 0);
  });
});
window.onhashchange = navigate;
setupInstall();
setupBrowsing();
navigate();
