"use strict";
// Le service worker attend la confirmation du navigateur avant de garder une image.
function confirmVisual(img, loaded) {
  if (
    !(img instanceof HTMLImageElement) ||
    !img.src ||
    !navigator.serviceWorker?.controller
  )
    return;
  if (
    !img.src.startsWith("https://images.metahub.space/") &&
    !img.src.startsWith("https://static.tvmaze.com/")
  )
    return;
  navigator.serviceWorker.controller.postMessage({
    type: "lfv-image",
    url: img.src,
    loaded,
  });
}
document.addEventListener("load", (e) => confirmVisual(e.target, true), true);
document.addEventListener("error", (e) => confirmVisual(e.target, false), true);
// Conserver peu de visuels décodés et partager les requêtes entre fiche et bannière.
const pictures = new Map();
const mayUpgrade = () =>
  !navigator.connection?.saveData &&
  !/2g/.test(navigator.connection?.effectiveType || "");
function loadVisual(url, priority = "low") {
  const cached = pictures.get(url);
  if (cached) {
    if (priority === "high") cached.img.fetchPriority = priority;
    pictures.delete(url);
    pictures.set(url, cached);
    return cached;
  }
  const img = new Image();
  img.decoding = "async";
  img.alt = "";
  img.fetchPriority = priority;
  const ready = new Promise((resolve) => {
    img.onload = async () => {
      try {
        await img.decode();
      } catch {}
      confirmVisual(img, !!img.naturalWidth);
      resolve(img.naturalWidth ? img : null);
    };
    img.onerror = () => {
      confirmVisual(img, false);
      if (pictures.get(url)?.img === img) pictures.delete(url);
      resolve(null);
    };
  });
  while (pictures.size >= 14) pictures.delete(pictures.keys().next().value);
  const result = { img, ready };
  pictures.set(url, result);
  img.src = url;
  return result;
}
const hdBackground = (id) =>
  byId.get(id)?.still ||
  "https://images.metahub.space/background/medium/" + id + "/img";
function warmDetail(f, full = false) {
  if (!f || f.type === "collection" || !mayUpgrade() || document.hidden) return;
  loadVisual(landscapeURL(f.id, true));
  if (full && !lightConnection()) {
    loadVisual(hdBackground(f.id));
    loadVisual(posterURL(f));
  }
}
// Pendant un défilement rapide on ne lance la HD que pour le dernier choix.
// Une image préchargée est réutilisée immédiatement, même en cours de décodage.
function requestSharp(url, current, paint, delay = 105) {
  if (!mayUpgrade()) return;
  function request() {
    if (!current()) return;
    loadVisual(url, lightConnection() ? "low" : "high").ready.then((img) => {
      if (img && current()) paint(img);
    });
  }
  if (!delay || pictures.has(url)) request();
  else setTimeout(request, delay);
}
function showPanorama(f, node) {
  if (!node) return;
  // Les deux résolutions s'affichent dès qu'elles sont disponibles, jamais à rebours.
  let sharp = false;
  function paint(photo, hd) {
    if (!node.isConnected || !photo || sharp) return;
    sharp = hd;
    node.src = photo.src;
  }
  const full = hdBackground(f.id);
  const existing = pictures.get(full)?.img;
  if (existing?.naturalWidth) return paint(existing, true);
  const first = loadVisual(landscapeURL(f.id, true), "high");
  if (first.img.naturalWidth) paint(first.img, false);
  else first.ready.then((img) => paint(img, false));
  requestSharp(
    full,
    () => node.isConnected && dialog.open,
    (img) => paint(img, true),
  );
}

// Différer les visuels des cartes survolées pour éviter de charger toute la grille au passage.
let intentTimer;
function anticipateCard(event) {
  clearTimeout(intentTimer);
  const card = event.target.closest("[data-id], [data-suggestion]");
  if (!card) return;
  const f = byId.get(card.dataset.id || card.dataset.suggestion);
  if (event.type === "pointerdown") warmDetail(f);
  else
    intentTimer = setTimeout(() => {
      if (card.isConnected) warmDetail(f);
    }, 155);
}
for (const type of ["pointerover", "pointerdown", "focusin"])
  document.addEventListener(type, anticipateCard, { passive: true });

// Seules les affiches visibles passent en HD, deux décodages à la fois.
// L’observateur est libéré dès la sortie du DOM, y compris après un changement de vue.
const posterQueue = new Set();
const pendingPosters = new Set();
let processingPosters = 0;
function drainPosters() {
  while (processingPosters < 2 && posterQueue.size) {
    const img = posterQueue.values().next().value;
    posterQueue.delete(img);
    visiblePosters?.unobserve(img);
    pendingPosters.delete(img);
    if (
      !img.isConnected ||
      !img.src.includes("/poster/small/") ||
      !mayUpgrade()
    )
      continue;
    const original = img.src;
    const hd = original.replace("/poster/small/", "/poster/medium/");
    processingPosters++;
    loadVisual(hd).ready.then((large) => {
      if (large && img.isConnected && img.src === original) img.src = hd;
      processingPosters--;
      drainPosters();
    });
  }
}
const visiblePosters =
  typeof IntersectionObserver === "function"
    ? new IntersectionObserver((entries) => {
        for (const { target: img, isIntersecting } of entries) {
          if (!isIntersecting) {
            posterQueue.delete(img);
            continue;
          }
          posterQueue.add(img);
        }
        drainPosters();
      })
    : null;
// L’observateur doit aussi oublier les cartes retirées avant leur première apparition.
const removedPosters = new MutationObserver((records) => {
  if (
    !pendingPosters.size ||
    !records.some((record) => record.removedNodes.length)
  )
    return;
  for (const img of pendingPosters) {
    if (img.isConnected) continue;
    visiblePosters?.unobserve(img);
    pendingPosters.delete(img);
    posterQueue.delete(img);
  }
});
removedPosters.observe(document.body, { childList: true, subtree: true });
document.addEventListener(
  "load",
  (event) => {
    const img = event.target;
    if (
      !(img instanceof HTMLImageElement) ||
      !img.src.includes("/poster/small/") ||
      !mayUpgrade()
    )
      return;
    if (
      !img.closest(".sheet, .discover #results, .duo") &&
      (devicePixelRatio < 1.5 || lightConnection())
    )
      return;
    setTimeout(() => {
      if (!img.isConnected) return;
      if (visiblePosters) {
        pendingPosters.add(img);
        visiblePosters.observe(img);
      } else {
        posterQueue.add(img);
        drainPosters();
      }
    }, 100);
  },
  true,
);

let nextRandom, randomTimer;
function prepareRandom() {
  clearTimeout(randomTimer);
  const pool = results.flatMap((f) =>
    typeof f === "string" ? sagas.get(f) : f.type ? [] : [f],
  );
  const options = pool.length > 1 ? pool.filter((f) => f !== lastRandom) : pool;
  nextRandom = options[Math.floor(Math.random() * options.length)];
  $("random").disabled = !nextRandom;
  if (!nextRandom || !mayUpgrade()) return;
  randomTimer = setTimeout(() => {
    if (page !== "statistiques" && page !== "categories")
      warmDetail(nextRandom, true);
  }, 450);
}

// Recherche locale. Les mots courants restent recherchables dans les titres.
const nationalities = {
  americain: "United States",
  american: "United States",
  us: "United States",
  usa: "United States",
  amerique: "United States",
  francais: "France",
  french: "France",
  britannique: "United Kingdom",
  british: "United Kingdom",
  anglais: "United Kingdom",
  uk: "United Kingdom",
  canadien: "Canada",
  canadian: "Canada",
  allemand: "Germany",
  german: "Germany",
  espagnol: "Spain",
  spanish: "Spain",
  italien: "Italy",
  italian: "Italy",
  japonais: "Japan",
  japanese: "Japan",
  coreen: "South Korea",
  korean: "South Korea",
  chinois: "China",
  chinese: "China",
  indien: "India",
  indian: "India",
  algerien: "Algeria",
  algerian: "Algeria",
  australien: "Australia",
  australian: "Australia",
  belge: "Belgium",
  belgian: "Belgium",
  marocain: "Morocco",
  turc: "Turkey",
  irlandais: "Ireland",
  russe: "Russia",
};
let literalTitles;
function parseSearch(input) {
  // Conserver « Star Wars » et « American History X » comme recherches de titres.
  const literal = normalize(input);
  if (literal.includes(" ")) {
    literalTitles ??= films.flatMap((f) =>
      [f.title, f.titleEn, f.saga, ...(f.aliases || [])]
        .filter(Boolean)
        .map(normalize),
    );
    if (literalTitles.some((t) => t.includes(literal)))
      return { terms: literal.split(" "), accepts: () => true };
  }
  let text = " " + normalize(input) + " ";
  const checks = [];
  function take(regex, make) {
    text = text.replace(regex, (...args) => {
      checks.push(make(...args));
      return " ";
    });
  }
  take(
    /\b(?:annees?|decennie|years?|decade|from the)\s+((?:19|20)\d0|\d0)s?\b|\b((?:19|20)\d0|\d0)s\b/g,
    (_, a, b) => {
      let y = Number(a || b);
      if (y < 100) y += y >= 30 ? 1900 : 2000;
      return (f) => decade(f) === y;
    },
  );
  take(
    /\b(avant|before|apres|after|depuis|since)\s+((?:19|20)\d\d)\b/g,
    (_, cmp, y) => (f) =>
      f.year &&
      (["avant", "before"].includes(cmp)
        ? f.year < +y
        : ["apres", "after"].includes(cmp)
          ? f.year > +y
          : f.year >= +y),
  );
  take(
    /\b(moins de|moins d|under|less than|plus de|over|max)\s*(\d+)\s*(minutes?|min|h|heures?|hours?)(?:\s*(\d{2}))?\b/g,
    (_, cmp, h, unit, m) => {
      const n = +h * (unit.startsWith("h") ? 60 : 1) + Number(m || 0);
      return (f) =>
        f.minutes &&
        (/over|plus/.test(cmp)
          ? f.minutes > n
          : cmp === "max"
            ? f.minutes <= n
            : f.minutes < n);
    },
  );
  const aliases = new Map();
  for (const g of genres)
    for (const label of [g, englishGenres[g]])
      if (label) aliases.set(normalize(label), g);
  aliases.set("sci fi", "Science-fiction");
  aliases.set("sf", "Science-fiction");
  aliases.set("romantique", "Romance");
  const parts = text.trim().split(/\s+/).filter(Boolean);
  const keep = [];
  for (let i = 0; i < parts.length; i++) {
    const token = parts[i];
    const pair = token + " " + (parts[i + 1] || "");
    const genre =
      aliases.get(pair) ||
      aliases.get(token) ||
      aliases.get(token.replace(/s$/, ""));
    const country =
      nationalities[token] ||
      nationalities[token.replace(/es?$|s$/, "")] ||
      nationalities[token.replace(/nes?$/, "")];
    if (typeof country === "string") {
      checks.push((f) => namesOf(f.country || origins[f.id]).includes(country));
      continue;
    }
    if (genre && (parts.length > 1 || checks.length)) {
      if (aliases.has(pair)) i++;
      checks.push((f) => f.genres?.includes(genre));
      continue;
    }
    keep.push(token);
  }
  const ignore =
    /^(?:film|films|movie|movies|un|une|du|des|d|de|en|les|le|la|avec|realise|realises|par|sorti|sortis|dans|et|the|a|an|from|by|and|with|in|of|directed|released|genre|entre|je|veux|cherche|voir)$/;
  const terms = checks.length ? keep.filter((t) => !ignore.test(t)) : keep;
  const exact = normalize(input);
  return {
    terms,
    accepts: (f) =>
      checks.every((check) => check(f)) ||
      (checks.length && normalize(f.title) === exact),
  };
}

function creditsView(f) {
  const roles = [
    [f.director, tr("Réalisation", "Director")],
    [f.cast, tr("Distribution", "Cast")],
  ];
  const buttons = roles.flatMap(([field, role]) =>
    namesOf(field).map((name) => {
      const initials = name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("");
      return `<button type="button" data-person="${escapeText(name)}"><span class="portrait">${escapeText(initials)}</span><strong>${escapeText(name)}</strong><small>${role}</small></button>`;
    }),
  );
  return buttons.length
    ? `<section class="credits"><h3>${tr("À l’affiche", "Cast & crew")}</h3><div>${buttons.join("")}</div><a class="credit-source" target="_blank" rel="noopener" href="https://www.tvmaze.com/">Portraits · TVmaze</a></section>`
    : "";
}
const portraitMemo = new Map();
let lookupTime = 0,
  faceTimer;
const faceQueue = [];
function scheduleFace() {
  clearTimeout(faceTimer);
  if (!faceQueue.length) return;
  faceTimer = setTimeout(
    () => {
      while (faceQueue.length) {
        const { button, lookup } = faceQueue.shift();
        if (!button.isConnected || !dialog.open) continue;
        lookupTime = Date.now() + 550;
        lookup();
        break;
      }
      scheduleFace();
    },
    Math.max(0, lookupTime - Date.now()),
  );
}
function showFace(button, name) {
  const render = (path) => {
    if (!button.isConnected || !/^\d+\/\d+\.jpg$/.test(path)) return;
    const image = new Image();
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.fetchPriority = "low";
    image.onerror = () => image.remove();
    image.src =
      "https://static.tvmaze.com/uploads/images/medium_portrait/" + path;
    button.querySelector(".portrait").append(image);
  };
  if (Object.hasOwn(portraits, name)) return render(portraits[name]);
  if (portraitMemo.has(name)) return render(portraitMemo.get(name));
  if (!navigator.onLine) return;
  faceQueue.push({
    button,
    lookup: async () => {
      try {
        const res = await fetch(
          "https://api.tvmaze.com/search/people?q=" + encodeURIComponent(name),
          {
            credentials: "omit",
            referrerPolicy: "no-referrer",
            signal: AbortSignal.timeout(5500),
          },
        );
        if (!res.ok) return;
        const matches = (await res.json())
          .map((x) => x.person)
          .filter(
            (p) => normalize(p.name) === normalize(name) && p.image?.medium,
          );
        const path =
          matches.length === 1
            ? matches[0].image.medium.split("/medium_portrait/")[1]
            : "";
        portraitMemo.set(name, path);
        render(path);
      } catch {}
    },
  });
  scheduleFace();
}
function connectPeople(f, back, sequence) {
  faceQueue.length = 0;
  for (const btn of $("content").querySelectorAll("[data-person]")) {
    const name = btn.dataset.person;
    showFace(btn, name);
    btn.onclick = () => {
      const pool = films.filter((m) =>
        [...namesOf(m.director), ...namesOf(m.cast)].includes(name),
      );
      statSelection(name, pool);
      const previous = document.createElement("button");
      previous.className = "pill glass return-film";
      previous.textContent = "← " + filmTitle(f);
      previous.onclick = () => detail(f, back, sequence);
      $("content").querySelector(".stat-selection").prepend(previous);
      previous.focus({ preventScroll: true });
    };
  }
}

const moods = [
  ["Rire", "A laugh", ["Comédie", "Comédie musicale"]],
  ["Frissonner", "A scare", ["Horreur", "Thriller", "Mystère"]],
  [
    "M’évader",
    "Escape",
    ["Aventure", "Fantastique", "Science-fiction", "Animation"],
  ],
  ["De l’action", "Adrenaline", ["Action", "Guerre", "Policier", "Western"]],
  ["M’émouvoir", "Feel something", ["Drame", "Romance", "Famille"]],
  ["Apprendre", "Learn", ["Histoire", "Biographie", "Documentaire"]],
];
function openMood() {
  const choices = moods
    .map(
      ([fr, en], i) =>
        `<button type="button" data-feel="${i}" aria-pressed="false">${tr(fr, en)}</button>`,
    )
    .join("");
  openDialog(`<article class="mood-box"><small>LOUNIS FILM VAULT</small><h2 id="dialog-title">${tr("Envie de quoi ce soir ?", "What are you in the mood for?")}</h2><div class="feels">${choices}</div>
 <div class="mood-options"><label>${tr("Durée max.", "Max runtime")}<select id="moodTime"><option value="">${tr("Au choix", "Any")}</option><option value="90">1 h 30</option><option value="120">2 h</option><option value="150">2 h 30</option><option value="180">3 h</option></select></label>
 <label>Genre<select id="moodGenre"><option value="">${tr("Tous les genres", "All genres")}</option>${genres.map((g) => `<option value="${escapeText(g)}">${escapeText(genreName(g))}</option>`).join("")}</select></label></div>
 <label class="mood-solo"><input id="solo" type="checkbox">${tr("Sans films de saga", "Standalone films only")}</label>
 <div id="moodPick" aria-live="polite"></div><button id="findFilm" class="pill primary">${tr("Trouver mon film", "Find my film")}</button></article>`);
  const box = $("content").querySelector(".mood-box"),
    seen = new Set();
  let feel = -1;
  function reset() {
    seen.clear();
    $("findFilm").disabled = false;
    $("moodPick").replaceChildren();
    $("findFilm").textContent = tr("Trouver mon film", "Find my film");
  }
  box.onchange = reset;
  box.querySelectorAll("[data-feel]").forEach(
    (btn) =>
      (btn.onclick = () => {
        feel = feel === +btn.dataset.feel ? -1 : +btn.dataset.feel;
        box
          .querySelectorAll("[data-feel]")
          .forEach((b) =>
            b.setAttribute("aria-pressed", +b.dataset.feel === feel),
          );
        reset();
      }),
  );
  $("findFilm").onclick = () => {
    const g = $("moodGenre").value,
      t = +$("moodTime").value;
    const pool = moviesOnly.filter(
      (f) =>
        (!t || (f.minutes && f.minutes <= t)) &&
        (!g || f.genres?.includes(g)) &&
        (!$("solo").checked || !f.saga) &&
        (feel < 0 || moods[feel][2].some((k) => f.genres?.includes(k))),
    );
    const pick = $("moodPick");
    if (!pool.length) {
      pick.textContent = tr(
        "Aucun film ne correspond. Essaie une autre durée ou un autre genre.",
        "No match. Try a different runtime or genre.",
      );
      return;
    }
    let candidates = pool.filter((f) => !seen.has(f));
    if (!candidates.length) {
      const last = [...seen].at(-1);
      seen.clear();
      candidates = pool.length > 1 ? pool.filter((f) => f !== last) : pool;
    }
    const f = candidates[Math.floor(Math.random() * candidates.length)];
    seen.add(f);
    pick.innerHTML = `<button id="pickDetails" data-id="${f.id}">${poster(f, true)}<span><strong>${escapeText(filmTitle(f))}</strong><small>${escapeText(description(f))}</small>${tr("Voir la fiche", "View details")} →</span></button>`;
    warmDetail(f, true);
    $("pickDetails").onclick = () => detail(f, () => openDialog(box));
    $("findFilm").textContent =
      pool.length === 1
        ? tr("Un seul résultat", "Only match")
        : tr("Proposer un autre film", "Pick another film");
    $("findFilm").disabled = pool.length === 1;
    $("findFilm").scrollIntoView({ block: "nearest" });
  };
}

// Lorsque le lien d’origine désigne une fiche, garder une URL partageable à jour.
function setFilmLink(f) {
  if (location.hash.startsWith("#film/") && location.protocol !== "file:")
    history.replaceState(null, "", "#film/" + f.id);
}
function setupFilmNavigation(f, back, sequence) {
  const sheet = $("content").querySelector(".sheet");
  const index = sequence.indexOf(f);
  if (index < 0 || sequence.length < 2) return;
  const prev = tr("Film précédent", "Previous movie"),
    next = tr("Film suivant", "Next movie");
  const controls = document.createElement("div");
  controls.className = "sheet-nav";
  controls.innerHTML = `<button class="round" aria-label="${prev}" data-step="-1">${icon("chevron-left")}</button>
  <span>${index + 1} / ${sequence.length}</span>
  <button class="round" aria-label="${next}" data-step="1">${icon("chevron-right")}</button>`;
  sheet.append(controls);
  const neighbor = (step) =>
    sequence[(index + step + sequence.length) % sequence.length];
  function turn(step) {
    if (!sheet.isConnected || !dialog.open) return;
    const film = neighbor(step);
    setFilmLink(film);
    detail(film, back, sequence, step);
    const button = dialog.querySelector(`[data-step="${step}"]`);
    (button?.offsetWidth ? button : dialog.querySelector("form button")).focus({
      preventScroll: true,
    });
  }
  controls.onclick = (e) => {
    const button = e.target.closest("[data-step]");
    if (button) turn(Number(button.dataset.step));
  };
  // Ignorer les gestes du navigateur aux bords, les contrôles, le zoom et le défilement vertical.
  let start = null,
    horizontal = false;
  const clear = () => {
    start = null;
    if (horizontal && !motion.matches && sheet.style.transform) {
      const from = sheet.style.transform;
      sheet.style.transform = "";
      sheet.animate([{ transform: from }, { transform: "none" }], {
        duration: 150,
        easing: "ease-out",
      });
    }
    horizontal = false;
  };
  sheet.addEventListener(
    "touchstart",
    (e) => {
      clear();
      if (
        e.touches.length !== 1 ||
        e.target.closest("a,button,input,select,label")
      )
        return;
      const p = e.touches[0];
      if (
        p.clientX < 24 ||
        p.clientX > innerWidth - 24 ||
        (window.visualViewport?.scale || 1) > 1.01
      )
        return;
      start = { x: p.clientX, y: p.clientY, scroll: dialog.scrollTop };
    },
    { passive: true },
  );
  sheet.addEventListener(
    "touchmove",
    (e) => {
      if (!start) return;
      if (
        e.touches.length !== 1 ||
        Math.abs(dialog.scrollTop - start.scroll) > 6
      )
        return clear();
      const dx = e.touches[0].clientX - start.x,
        dy = e.touches[0].clientY - start.y;
      if (!horizontal) {
        if (Math.hypot(dx, dy) < 12) return;
        if (Math.abs(dx) < 1.55 * Math.abs(dy)) return clear();
        horizontal = true;
        warmDetail(neighbor(dx < 0 ? 1 : -1));
      }
      if (!motion.matches)
        sheet.style.transform = `translateX(${Math.max(-26, Math.min(26, dx * 0.18))}px)`;
    },
    { passive: true },
  );
  sheet.addEventListener("touchcancel", clear, { passive: true });
  sheet.addEventListener(
    "touchend",
    (e) => {
      if (!start || e.touches.length || !e.changedTouches.length)
        return clear();
      const dx = e.changedTouches[0].clientX - start.x,
        dy = e.changedTouches[0].clientY - start.y;
      if (
        Math.abs(dx) < Math.min(72, innerWidth * 0.15) ||
        Math.abs(dx) < Math.abs(dy) * 1.6 ||
        Math.abs(dialog.scrollTop - start.scroll) > 6
      )
        return clear();
      turn(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );
}
