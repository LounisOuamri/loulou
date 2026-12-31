"use strict";

// La petite affiche fait 300 px. Choisir une seule source pour la densité de l’écran.
function gridColumns() {
  return innerWidth <= 560
    ? 2
    : innerWidth <= 760
      ? 3
      : innerWidth <= 940
        ? 4
        : innerWidth <= 1150
          ? 5
          : 6;
}
function gridPosterWidth(count) {
  return Math.min(innerWidth * 0.92, 1750) / count - 10;
}
function posterURL(film, width = 0) {
  if (film.still) return film.still;
  const size =
    width * devicePixelRatio > 300 && !lightConnection() ? "medium" : "small";
  return "https://images.metahub.space/poster/" + size + "/" + film.id + "/img";
}

function lightConnection() {
  const network = navigator.connection;
  return !!(
    network?.saveData ||
    /2g|3g/.test(network?.effectiveType || "") ||
    (network?.downlink > 0 && network.downlink < 1.5)
  );
}

function landscapeURL(id, thumbnail = false) {
  const still = byId.get(id)?.still;
  if (still) return still;
  const size =
    thumbnail || innerWidth <= 600 || lightConnection() ? "small" : "medium";
  return "https://images.metahub.space/background/" + size + "/" + id + "/img";
}

// Sur mobile, le chargement différé natif peut anticiper plusieurs écrans.
// Attendre l'approche d'une rangée avant de donner son URL au navigateur.
function posterLoader(root = null) {
  return new IntersectionObserver(
    (entries, observer) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting || !target.isConnected || !target.dataset.src)
          continue;
        target.src = target.dataset.src;
        delete target.dataset.src;
        observer.unobserve(target);
      }
    },
    {
      root,
      rootMargin: lightConnection()
        ? "110px 60px"
        : root
          ? "220px"
          : innerWidth <= 940
            ? "290px 140px"
            : "420px 210px",
    },
  );
}
const posterObserver = posterLoader();

function observePosters() {
  for (const image of $("catalogue").querySelectorAll(
    "#results img[data-src], .shelves img[data-src]",
  ))
    posterObserver.observe(image);
}

// Conserver l'ordre de la sélection pendant toute la visite.
function setDiscovery() {
  const home = page === "accueil";
  const active =
    home &&
    view === "grid" &&
    !$("query").value.trim() &&
    options.every((id) => !$(id).value);
  $("catalogue").classList.toggle("discover", active);
  $("strip-nav").hidden = !active;
  $("moreTools").hidden = !home;
  if (home !== $("exploreTools").classList.contains("compact-tools")) {
    $("exploreTools").classList.toggle("compact-tools", home);
    setMoreTools(false);
  }
  if (home)
    $("heading").textContent = active
      ? tr("À découvrir", "Discover")
      : $("query").value.trim()
        ? tr("Résultats", "Results")
        : tr("Ma collection", "My collection");
  const shelves = document.querySelector(".shelves");
  if (active && shelves.parentElement === $("explore")) {
    $("results").after($("exploreTools"), shelves);
    $("explore").prepend($("random"));
  } else if (!active && shelves.parentElement !== $("explore")) {
    $("explore").before($("exploreTools"));
    $("explore").prepend(shelves);
  }
  if (active) {
    $("stripAction").textContent = browseHistory.has("#collection")
      ? tr("Reprendre", "Resume")
      : tr("Voir la collection", "See collection");
    const covers = [
      moviesOnly.find((f) => f.id === "tt0816692"),
      topFifty[0],
      recentWatches[0],
      moviesOnly.find((f) => f.id === "tt0468569"),
    ];
    document.querySelectorAll(".shelves a:not(#all)").forEach((link, i) => {
      if (!covers[i] || link.querySelector("img")) return;
      const picture = new Image();
      picture.alt = "";
      picture.loading = "lazy";
      picture.decoding = "async";
      picture.fetchPriority = "low";
      picture.onerror = () => picture.remove();
      picture.dataset.src = landscapeURL(covers[i].id, true);
      link.prepend(picture);
    });
  }
  return active;
}

function updateStrip() {
  if ($("strip-nav").hidden) return;
  const row = $("results");
  const start = row.scrollLeft <= 1,
    end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
  if ($("strip-prev").disabled !== start) $("strip-prev").disabled = start;
  if ($("strip-next").disabled !== end) $("strip-next").disabled = end;
}

// Une recherche exacte ne paie pas le coût de l'index orthographique.
// Comparaison bornée (insertion, suppression, substitution, lettres inversées).
const wordBuckets = new Map();
const recentWords = new Map();
function nearbyWords(term) {
  if (recentWords.has(term)) return recentWords.get(term);
  if (!wordBuckets.size) {
    const words = new Set();
    for (const text of searchable.values())
      for (const word of text.split(" ")) words.add(word);
    for (const word of words) {
      if (word.length < 3 || !/^\p{L}+$/u.test(word)) continue;
      if (!wordBuckets.has(word.length)) wordBuckets.set(word.length, []);
      wordBuckets.get(word.length).push(word);
    }
  }
  const edits = term.length >= 8 ? 2 : 1;
  const matches = new Map();
  // Trois lignes suffisent pour détecter une transposition adjacente.
  const size = term.length + edits + 1;
  let older = new Uint8Array(size),
    prev = new Uint8Array(size),
    row = new Uint8Array(size);
  for (let n = term.length - edits; n <= term.length + edits; n++) {
    for (const word of wordBuckets.get(n) || []) {
      for (let j = 0; j <= n; j++) prev[j] = j;
      let min = 0;
      for (let i = 1; i <= term.length; i++) {
        row[0] = i;
        const start = Math.max(1, i - edits),
          end = Math.min(n, i + edits);
        if (start > 1) row[start - 1] = edits + 1;
        if (end < n) row[end + 1] = edits + 1;
        min = edits + 1;
        for (let j = start; j <= end; j++) {
          let cost = Math.min(
            prev[j] + 1,
            row[j - 1] + 1,
            prev[j - 1] + (term[i - 1] === word[j - 1] ? 0 : 1),
          );
          if (
            i > 1 &&
            j > 1 &&
            term[i - 1] === word[j - 2] &&
            term[i - 2] === word[j - 1]
          )
            cost = Math.min(cost, older[j - 2] + 1);
          row[j] = cost;
          if (cost < min) min = cost;
        }
        const swap = older;
        older = prev;
        prev = row;
        row = swap;
        if (min > edits) break;
      }
      if (min <= edits && prev[n] <= edits) matches.set(word, prev[n]);
    }
  }
  if (recentWords.size >= 24)
    recentWords.delete(recentWords.keys().next().value);
  recentWords.set(term, matches);
  return matches;
}

function similarSearch(pool, terms) {
  if (
    !pool.length ||
    !terms.length ||
    terms.length > 7 ||
    !terms.some((t) => t.length >= 4)
  )
    return [];
  const variants = terms.map((t) =>
    t.length >= 4 && t.length <= 32 && /^\p{L}+$/u.test(t)
      ? nearbyWords(t)
      : null,
  );
  const scored = [];
  for (const film of pool) {
    const text = searchable.get(film.id);
    let words,
      score = 0;
    for (const [i, t] of terms.entries()) {
      if (text.includes(t)) continue;
      if (!variants[i]) {
        score = Infinity;
        break;
      }
      words ??= text.split(" ");
      let best = Infinity;
      for (const word of words)
        best = Math.min(best, variants[i].get(word) ?? Infinity);
      score += best;
      if (score > 2) break;
    }
    if (score <= 2) scored.push({ film, score });
  }
  return scored.sort((a, b) => a.score - b.score).map((item) => item.film);
}
let approximate = false;

let candidates = [],
  activeOption = -1;
function hideMatches() {
  $("matches").hidden = true;
  $("matches").replaceChildren();
  $("query").setAttribute("aria-expanded", "false");
  $("query").removeAttribute("aria-activedescendant");
  activeOption = -1;
  candidates = [];
}

// Les suggestions sont calculées uniquement sur les résultats des filtres en cours.
const matchLabels = new Map();
function showMatches() {
  hideMatches();
  const key = normalize($("query").value);
  if (key.length < 2 || !results.length) return;
  const matches = new Map();
  function add(label, kind, symbol, action, rank = 0) {
    if (!label) return;
    let text = matchLabels.get(label);
    if (text === undefined) {
      text = normalize(label);
      matchLabels.set(label, text);
    }
    const offset = text.indexOf(key);
    if (offset === -1 && !(approximate && (action.id || action.saga) && !rank))
      return;
    const weight =
      (text === key ? 0 : offset === 0 ? 1 : text.includes(" " + key) ? 2 : 3) +
      rank;
    const id = action.id || symbol + text;
    if (!matches.has(id) || weight < matches.get(id).weight)
      matches.set(id, { label, kind, symbol, action, weight });
  }
  for (const f of results) {
    if (typeof f === "string") {
      add(f, tr("Saga", "Series"), "film", { saga: f });
      continue;
    }
    const name = filmTitle(f);
    const year =
      f.year ||
      (f.type === "collection" ? tr("Saga", "Series") : tr("Film", "Movie"));
    add(name, year, "film", f);
    for (const alias of [f.title, f.titleEn, ...(f.aliases || [])]) {
      if (alias && alias !== name) add(alias, year, "film", f, 0.1);
    }
    for (const director of namesOf(f.director))
      add(
        director,
        tr("Réalisation", "Director"),
        "clapperboard",
        { person: director },
        0.15,
      );
    for (const actor of namesOf(f.cast))
      add(actor, tr("Distribution", "Cast"), "users", { person: actor }, 0.2);
  }
  candidates = Array.from(matches.values())
    .sort((a, b) => a.weight - b.weight)
    .slice(0, 4);
  if (!candidates.length) return;
  const box = $("matches");
  box.innerHTML = candidates
    .map(
      ({ label, kind, symbol }, i) =>
        `<div role="option" id="match-${i}" aria-selected="false" data-option="${i}">${icon(symbol)}<strong>${escapeText(label)}</strong><small>${escapeText(kind)}</small></div>`,
    )
    .join("");
  box.hidden = false;
  $("query").setAttribute("aria-expanded", "true");
}

function acceptMatch(i) {
  const chosen = candidates[i];
  if (!chosen) return;
  const { action } = chosen;
  hideMatches();
  if (action.person) {
    $("query").value = action.person;
    render();
  } else if (action.saga) {
    location.hash = "saga/" + sagas.get(action.saga)[0].id;
  } else {
    detail(action);
  }
}
function searchInput() {
  render(true, true);
  showMatches();
}
function setMoreTools(open) {
  $("moreTools").setAttribute("aria-expanded", open);
  $("extraTools").hidden = page === "accueil" && !open;
}
function setupDiscovery() {
  $("moreTools").onclick = () => setMoreTools($("extraTools").hidden);
  $("exploreTools").addEventListener("keydown", (e) => {
    if (
      e.key === "Escape" &&
      !$("moreTools").hidden &&
      !$("extraTools").hidden
    ) {
      setMoreTools(false);
      $("moreTools").focus();
    }
  });
  const query = $("query");
  query.oninput = searchInput;
  query.onfocus = showMatches;
  query.onkeydown = (e) => {
    if (e.isComposing) return;
    if (e.key === "Escape" && candidates.length) {
      e.preventDefault();
      hideMatches();
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (activeOption >= 0) acceptMatch(activeOption);
      else if (approximate && candidates.length) acceptMatch(0);
      else {
        hideMatches();
        const first = $("results").querySelector(".card");
        if (first) first.focus();
      }
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!candidates.length) showMatches();
      if (!candidates.length) return;
      e.preventDefault();
      const n = candidates.length;
      activeOption =
        e.key === "ArrowDown"
          ? (activeOption + 1) % n
          : activeOption <= 0
            ? n - 1
            : activeOption - 1;
      query.setAttribute("aria-activedescendant", "match-" + activeOption);
      Array.from($("matches").children).forEach((el, i) =>
        el.setAttribute("aria-selected", i === activeOption),
      );
      $("match-" + activeOption).scrollIntoView({ block: "nearest" });
    }
  };
  const box = $("matches");
  box.onmousedown = (event) => event.preventDefault();
  box.onclick = (event) => {
    const option = event.target.closest("[data-option]");
    if (option) acceptMatch(Number(option.dataset.option));
  };
  // Fermer après le clic, pour ne pas déplacer la cible sous le doigt.
  document.addEventListener("click", (e) => {
    if (candidates.length && e.target !== query && !box.contains(e.target))
      hideMatches();
  });
  query.addEventListener("keydown", (e) => {
    if (e.key === "Tab") hideMatches();
  });
  const row = $("results");
  row.addEventListener("scroll", updateStrip, { passive: true });
  window.addEventListener("resize", updateStrip);
  for (const [id, direction] of [
    ["strip-next", 1],
    ["strip-prev", -1],
  ]) {
    $(id).onclick = () => {
      const step = row.children[1].offsetLeft - row.children[0].offsetLeft;
      const n = Math.max(1, Math.round(row.clientWidth / step));
      row.scrollBy({
        left: n * step * direction,
        behavior: motion.matches ? "instant" : "smooth",
      });
    };
  }
  // Ne précharger la première rangée qu'en cas d'intention de navigation.
  let warmed = false;
  function warmCollection() {
    if (
      warmed ||
      page === "collection" ||
      browseHistory.has("#collection") ||
      lightConnection()
    )
      return;
    warmed = true;
    const count = gridColumns();
    for (const film of topFifty.slice(0, count)) {
      const hint = new Image();
      hint.fetchPriority = "low";
      hint.src = posterURL(film, view === "list" ? 68 : gridPosterWidth(count));
    }
  }
  for (const link of document.querySelectorAll('a[href="#collection"]')) {
    for (const event of ["pointerenter", "focus", "pointerdown"])
      link.addEventListener(event, warmCollection);
  }
}
