"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const repo = "/repos/LounisOuamri/loulou";
  const file = repo + "/contents/data/films.js";
  const imdbId = /^tt\d{7,10}$/;
  const youtubeId = /^[a-zA-Z0-9_-]{11}$/;
  const normalize = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
  const names = (f) =>
    [f.title, f.titleEn, ...(f.aliases || [])].filter(Boolean);
  const genres = {
    Adventure: "Aventure",
    Drama: "Drame",
    Comedy: "Comédie",
    Crime: "Policier",
    "Sci-Fi": "Science-fiction",
    Fantasy: "Fantastique",
    Horror: "Horreur",
    Biography: "Biographie",
    Mystery: "Mystère",
    Family: "Famille",
    History: "Histoire",
    War: "Guerre",
    Music: "Musique",
    Documentary: "Documentaire",
    Musical: "Comédie musicale",
  };
  const fields = [
    "name",
    "year",
    "score",
    "saga",
    "titleEn",
    "synopsis",
    "synopsisEn",
    "genres",
    "director",
    "cast",
    "country",
    "minutes",
    "trailer",
  ];
  let credential = "",
    catalog = [],
    selected = null,
    idle,
    requests = new AbortController();

  function status(text = "", error = false) {
    $("status").hidden = !text;
    $("status").textContent = text;
    $("status").classList.toggle("error", error);
    if (text) $("status").scrollIntoView({ block: "nearest" });
  }
  function screen(id) {
    for (const name of ["lookup", "review", "done"])
      $(name).hidden = name !== id;
    if (id === "lookup") fillHistory();
    $("counter").textContent = "Ma collection · " + catalog.length + " titres";
    status();
    window.scrollTo(0, 0);
  }
  function lock(message = "") {
    clearTimeout(idle);
    credential = "";
    selected = null;
    catalog = [];
    requests.abort();
    requests = new AbortController();
    $("workspace").hidden = $("logout").hidden = true;
    $("gate").hidden = false;
    $("choices").replaceChildren();
    for (const form of document.forms) form.reset();
    status(message);
  }
  function extend() {
    if (!credential) return;
    clearTimeout(idle);
    idle = setTimeout(
      () => lock("Session terminée après 15 minutes d’inactivité."),
      900000,
    );
  }
  window.addEventListener("pagehide", () => lock());
  document.addEventListener("keydown", extend);
  document.addEventListener("pointerdown", extend);
  $("logout").onclick = () => lock("Déconnexion réussie.");

  // L’administration est isolée du catalogue. Seules les requêtes GitHub sont authentifiées.
  async function github(path, body, method = body ? "POST" : "GET") {
    if (!credential) throw Error("Reconnecte-toi avant de continuer.");
    const headers = {
      Authorization: "Bearer " + credential,
      Accept: "application/vnd.github+json",
    };
    if (body) headers["Content-Type"] = "application/json";
    let response;
    try {
      response = await fetch("https://api.github.com" + path, {
        headers,
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
        signal: requests.signal,
        method,
        body: body ? JSON.stringify(body) : undefined,
      });
    } catch (e) {
      if (e.name === "AbortError") throw e;
      throw Error(
        body
          ? "Envoi interrompu. Vérifie le dépôt avant de réessayer."
          : "Connexion à GitHub impossible. Vérifie ta connexion.",
      );
    }
    if (response.status === 401) {
      lock();
      throw Error("Jeton refusé ou expiré. Crée un nouveau jeton pour loulou.");
    }
    if (response.status === 409 || response.status === 422)
      throw Error(
        "GitHub a refusé la modification. Actualise le catalogue en te reconnectant avant de réessayer.",
      );
    if (response.status === 403 || response.status === 404)
      throw Error(
        "Accès refusé. Vérifie le dépôt loulou, les droits Contents en lecture et écriture et la limite de requêtes GitHub.",
      );
    if (!response.ok)
      throw Error(
        "GitHub indisponible (" +
          response.status +
          "). Vérifie le dépôt avant de réessayer.",
      );
    return response.json();
  }
  async function loadCatalog(publishing = false) {
    // Lire exactement le catalogue du parent qui servira à créer le commit.
    const head = publishing ? await github(repo + "/commits/main") : null;
    const result = await github(file + "?ref=" + (head?.sha || "main"));
    if (result.encoding !== "base64" || !result.content || !result.sha)
      throw Error(
        "Le fichier du catalogue n’est pas accessible. Publication annulée.",
      );
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(atob(result.content), (x) => x.charCodeAt(0)),
    );
    const match = text.match(/^\s*const\s+films\s*=\s*(\[[\s\S]*\])\s*;\s*$/);
    if (!match)
      throw Error("Le format du catalogue a changé. Publication annulée.");
    // Lire les données sans jamais exécuter le code du dépôt.
    const films = JSON.parse(match[1]);
    if (
      !films.length ||
      films.some((f) => !f.id || typeof f.title !== "string") ||
      new Set(films.map((f) => f.id)).size !== films.length
    )
      throw Error(
        "Catalogue incomplet ou identifiants en double. Publication annulée.",
      );
    return { films, head, source: text };
  }
  function serialize(value) {
    if (Array.isArray(value))
      return "[" + value.map(serialize).join(", ") + "]";
    if (value !== null && typeof value === "object")
      return (
        "{" +
        Object.entries(value)
          .map(([key, v]) => JSON.stringify(key) + ": " + serialize(v))
          .join(", ") +
        "}"
      );
    return JSON.stringify(value);
  }
  function catalogSource(rows, source) {
    // Conserver à l’identique chaque ligne non modifiée, y compris les notes comme 8.0.
    const unchanged = new Map();
    for (const line of source.split(/\r?\n/)) {
      const raw = line.trim().replace(/,$/, "");
      if (raw.startsWith("{") && raw.endsWith("}")) {
        try {
          unchanged.set(JSON.stringify(JSON.parse(raw)), raw);
        } catch {
          /* Objet sur plusieurs lignes */
        }
      }
    }
    const lines = rows.map(
      (f) => "  " + (unchanged.get(JSON.stringify(f)) ?? serialize(f)),
    );
    const text = "const films = [\n" + lines.join(",\n") + "\n];\n";
    if (
      JSON.stringify(
        JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1)),
      ) !== JSON.stringify(rows)
    )
      throw Error("Erreur de format. Aucun fichier envoyé.");
    return text;
  }
  function report(e) {
    if (e.name !== "AbortError")
      status(
        e instanceof SyntaxError
          ? "Réponse illisible. Vérifie le dépôt et réessaie."
          : e.message,
        true,
      );
  }
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  if (
    window.top !== window.self ||
    (!local &&
      (location.origin !== "https://lounisouamri.github.io" ||
        location.pathname !== "/loulou/admin.html"))
  ) {
    status(
      "Ouvre la page Administration sur le site officiel de Lounis Film Vault.",
      true,
    );
    return;
  }
  const loginButton = $("signin").querySelector("button");
  $("key").disabled = loginButton.disabled = false;
  $("signin").onsubmit = async (e) => {
    e.preventDefault();
    const key = $("key").value.trim();
    $("key").value = "";
    if (!/^github_pat_[a-zA-Z0-9_]+$/.test(key))
      return status(
        "Utilise un jeton GitHub à accès limité (github_pat_…).",
        true,
      );
    loginButton.disabled = $("key").disabled = true;
    credential = key;
    status("Vérification du compte GitHub…");
    try {
      const user = await github("/user");
      if (user.id !== 138895474)
        throw Error(
          "Seul le compte GitHub de LounisOuamri peut gérer cette collection.",
        );
      const repository = await github(repo);
      if (
        repository.owner?.id !== user.id ||
        repository.permissions?.push !== true
      )
        throw Error(
          "Le compte ne dispose pas des droits de publication sur loulou.",
        );
      catalog = (await loadCatalog()).films;
      $("gate").hidden = true;
      $("workspace").hidden = $("logout").hidden = false;
      extend();
      screen("lookup");
      $("term").focus();
    } catch (err) {
      lock();
      report(err);
    } finally {
      loginButton.disabled = $("key").disabled = false;
    }
  };

  function poster(id) {
    const box = document.createElement("div");
    box.className = "poster";
    box.textContent = "Affiche indisponible";
    const image = new Image();
    image.alt = "";
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";
    image.onerror = () => image.remove();
    image.src = "https://images.metahub.space/poster/small/" + id + "/img";
    box.append(image);
    return box;
  }
  async function cinema(path) {
    const r = await fetch("https://v3-cinemeta.strem.io/" + path + ".json", {
      credentials: "omit",
      signal: requests.signal,
    });
    if (!r.ok) throw Error("Cinemeta est indisponible.");
    return r.json();
  }
  const details = (id) =>
    cinema("meta/movie/" + id).then((r) => {
      if (!r.meta?.name || (r.meta.id || r.meta.imdb_id) !== id)
        throw Error("Fiche introuvable.");
      return r.meta;
    });
  function decodeText(s) {
    return String(s || "")
      .replaceAll("&apos;", "’")
      .replaceAll("&#39;", "’")
      .replaceAll("&quot;", '"')
      .replaceAll("&amp;", "&")
      .trim();
  }
  function searchResult(f) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "result";
    const existing = catalog.some((movie) => movie.id === f.id);
    button.disabled = existing;
    const small = document.createElement("small");
    small.textContent = [
      f.releaseInfo || f.year,
      existing ? "Déjà dans la collection" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    button.append(poster(f.id), decodeText(f.name), small);
    button.onclick = () => pick(f);
    return button;
  }
  $("search").onsubmit = async (e) => {
    e.preventDefault();
    const query = $("term").value.trim();
    if (!query || /github_pat_|gh[pousr]_/i.test(query))
      return status("Saisis un titre ou un identifiant IMDb.", true);
    const id = query
      .match(
        /^(?:https?:\/\/(?:www\.|m\.)?imdb\.com\/(?:[a-z]{2}\/)?title\/)?(tt\d{7,10})(?:[/?#].*)?$/i,
      )?.[1]
      ?.toLowerCase();
    const form = $("search").querySelector("button");
    form.disabled = true;
    $("choices").replaceChildren();
    status("Recherche…");
    try {
      if (id) {
        if (catalog.some((f) => f.id === id))
          return status("Ce film figure déjà dans ta collection.");
        let film;
        try {
          film = await details(id);
        } catch (err) {
          if (err.name === "AbortError") throw err;
          prepare({ id });
          return status(
            "Aucune fiche reçue. Vérifie l’identifiant IMDb et renseigne le titre et l’année.",
          );
        }
        prepare(film);
      } else {
        const { metas } = await cinema(
          "catalog/movie/top/search=" + encodeURIComponent(query),
        );
        const choices = (metas || [])
          .filter((f) => imdbId.test(f.id) && f.name)
          .slice(0, 24);
        $("choices").replaceChildren(...choices.map(searchResult));
        status(
          choices.length
            ? ""
            : "Aucun résultat. Essaie le titre original ou un identifiant IMDb.",
        );
      }
    } catch (err) {
      if (err.name !== "AbortError")
        status(
          "Recherche impossible pour le moment. Essaie un identifiant IMDb pour saisir les informations manuellement.",
          true,
        );
    } finally {
      form.disabled = false;
    }
  };
  async function pick(f) {
    $("choices").inert = $("search").inert = true;
    status("Chargement de la fiche…");
    try {
      prepare(await details(f.id));
    } catch (err) {
      if (err.name !== "AbortError") {
        prepare(f);
        status("Fiche partielle. Vérifie les informations avant publication.");
      }
    } finally {
      $("choices").inert = $("search").inert = false;
    }
  }

  function existingSagas() {
    return [...new Set(catalog.map((f) => f.saga).filter(Boolean))];
  }
  function suggest(title) {
    const target = normalize(title);
    const matches = [];
    for (const f of catalog) {
      if (f.type) continue;
      for (const name of [...names(f), ...(f.saga?.split(" / ") || [])]) {
        const key = normalize(name);
        if (key.length < 3) continue;
        const prefix = target.startsWith(key + " ");
        const sequel =
          /^(?:\d+|[ivx]+|part|chapter|vol|returns|legacy|le retour)\b/.test(
            target.slice(key.length).trim(),
          );
        if ((prefix && (f.saga || sequel)) || (f.saga && target === key))
          matches.push({ length: key.length, name: f.saga || f.title });
      }
    }
    return matches.sort((a, b) => b.length - a.length)[0]?.name || "";
  }
  function seriesFor(rows) {
    const typed = $("saga").value.trim();
    if (!typed) return { name: "", members: [] };
    const key = normalize(typed) || typed;
    const saga = rows.find((f) => f.saga && normalize(f.saga) === key)?.saga;
    if (saga)
      return { name: saga, members: rows.filter((f) => f.saga === saga) };
    const first = rows.find(
      (f) => !f.saga && !f.type && normalize(f.title) === key,
    );
    return { name: first?.title || typed, members: first ? [first] : [] };
  }
  function place() {
    const { name, members } = seriesFor(catalog);
    const note = $("placement");
    if (!name) {
      note.textContent =
        "En tête de la collection. Pour une première suite, sélectionne le titre du premier film comme saga.";
      return;
    }
    if (!members.length) {
      note.textContent =
        "Nouvelle saga en tête de la collection. Vérifie son nom.";
      return;
    }
    const list = members.filter((f) => !f.type);
    const year = Number($("year").value);
    if (!year) {
      note.textContent =
        "Indique l’année de sortie pour vérifier la position dans la saga.";
      return;
    }
    const position = list.filter((f) => f.year <= year).length + 1;
    note.textContent =
      "Position " +
      position +
      " sur " +
      (list.length + 1) +
      " par année de sortie. " +
      (!members[0].saga
        ? "Le premier film sera aussi rattaché à cette saga."
        : "Vérifie la saga proposée ou vide ce champ pour un film indépendant.");
  }
  $("year").oninput = $("saga").oninput = place;
  function prepare(f) {
    if (!credential || !imdbId.test(f.id)) return;
    selected = f.id;
    $("publish").reset();
    $("publish").querySelector("details").open = false;
    $("art").replaceChildren(poster(selected));
    $("imdb").href = "https://www.imdb.com/title/" + selected + "/";
    $("summary").textContent = [
      selected,
      f.imdbRating ? "Note IMDb indicative · " + f.imdbRating + "/10" : "",
    ]
      .filter(Boolean)
      .join("   ·   ");
    $("name").value = decodeText(f.name);
    $("synopsisEn").value = decodeText(f.description || "");
    $("year").value = String(f.year || f.releaseInfo || "").slice(0, 4);
    $("country").value = decodeText(f.country);
    $("watched").value = $("watched").max = today();
    $("minutes").value = parseInt(f.runtime, 10) || "";
    $("director").value = decodeText(
      Array.isArray(f.director) ? f.director.join(", ") : f.director,
    );
    $("cast").value = decodeText(
      Array.isArray(f.cast) ? f.cast.slice(0, 3).join(", ") : f.cast,
    );
    const tags = f.genres || f.genre;
    $("genres").value = Array.isArray(tags)
      ? tags.map((g) => (Object.hasOwn(genres, g) ? genres[g] : g)).join(", ")
      : "";
    $("trailer").value =
      (f.trailerStreams || []).find((x) => youtubeId.test(x.ytId))?.ytId || "";
    $("sagas").replaceChildren(
      ...[
        ...existingSagas(),
        ...catalog.filter((m) => !m.saga && !m.type).map((m) => m.title),
      ]
        .sort((a, b) => a.localeCompare(b, "fr"))
        .map((name) => new Option(name, name)),
    );
    $("saga").value = suggest($("name").value);
    place();
    screen("review");
  }
  $("back").onclick = () => screen("lookup");
  $("again").onclick = () => {
    $("choices").replaceChildren();
    $("term").value = "";
    screen("lookup");
    $("term").focus();
  };

  function draft() {
    const value = (id) => $(id).value.trim();
    const score = value("score").replace(",", ".");
    if (!imdbId.test(selected) || !value("name"))
      throw Error("Vérifie le titre et l’identifiant IMDb.");
    if (score && !/^(?:[0-9](?:\.\d)?|10(?:\.0)?)$/.test(score))
      throw Error("Choisis une note de 0 à 10, avec une décimale au maximum.");
    if (fields.some((id) => /github_pat_|gh[pousr]_/i.test(value(id))))
      throw Error("Un champ semble contenir un secret. Publication annulée.");
    const film = {
      id: selected,
      title: value("name"),
      rating: score ? Number(score) : null,
      year: Number(value("year")),
      genres: value("genres")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    };
    for (const key of [
      "titleEn",
      "synopsis",
      "synopsisEn",
      "director",
      "cast",
      "trailer",
      "country",
      "watched",
    ])
      if (value(key)) film[key] = value(key);
    if (value("minutes")) film.minutes = Number(value("minutes"));
    film.addedAt = new Date().toISOString();
    return film;
  }
  $("publish").addEventListener(
    "invalid",
    (e) => {
      if (e.target.closest("details")) e.target.closest("details").open = true;
    },
    true,
  );
  function today() {
    const date = new Date();
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  }
  async function saveCatalog(films, source, head, film, message) {
    // Les deux fichiers deviennent visibles ensemble. Un autre ajout entre-temps
    // empêche l’avancement de la branche sans écraser le travail de l’autre session.
    const preview = sharePage(film);
    const tree = await github(repo + "/git/trees", {
      base_tree: head.commit.tree.sha,
      tree: [
        { path: "data/films.js", content: catalogSource(films, source) },
        preview,
      ].map((entry) => ({ ...entry, mode: "100644", type: "blob" })),
    });
    const commit = await github(repo + "/git/commits", {
      message,
      tree: tree.sha,
      parents: [head.sha],
    });
    await github(
      repo + "/git/refs/heads/main",
      { sha: commit.sha, force: false },
      "PATCH",
    );
    catalog = films;
    $("added").textContent =
      film.title +
      " (" +
      film.year +
      ")" +
      (film.watched ? " · " + film.watched : "");
    $("commit").href =
      "https://github.com/LounisOuamri/loulou/commit/" + commit.sha;
    selected = null;
    screen("done");
  }
  function fillHistory() {
    $("history").open = false;
    $("oldFilm").replaceChildren(
      new Option("Choisir un film…", ""),
      ...catalog
        .filter((f) => !f.type)
        .sort((a, b) => a.title.localeCompare(b.title, "fr"))
        .map((f) => new Option(f.title + " (" + f.year + ")", f.id)),
    );
    $("oldDate").max = today();
    $("oldDate").value = "";
  }
  $("oldFilm").onchange = () => {
    $("oldDate").value =
      catalog.find((f) => f.id === $("oldFilm").value)?.watched || "";
  };
  $("historyForm").onsubmit = async (event) => {
    event.preventDefault();
    if (!credential || $("lookup").inert) return;
    const id = $("oldFilm").value,
      date = $("oldDate").value;
    $("lookup").inert = true;
    try {
      const { films, source, head } = await loadCatalog(true);
      const film = films.find((f) => f.id === id && !f.type);
      if (!film || film.watched !== catalog.find((f) => f.id === id)?.watched)
        throw Error(
          "La fiche a changé. Reconnecte-toi avant de modifier la date.",
        );
      if (date === film.watched)
        return status("Cette date est déjà enregistrée.");
      film.watched = date;
      await saveCatalog(
        films,
        source,
        head,
        film,
        "Dater le visionnage de " + film.title,
      );
    } catch (err) {
      report(err);
    } finally {
      $("lookup").inert = false;
    }
  };
  $("publish").onsubmit = async (e) => {
    e.preventDefault();
    const fieldset = $("publish").querySelector("fieldset");
    if (fieldset.disabled || !credential) return;
    try {
      const film = draft();
      fieldset.disabled = $("back").disabled = true;
      status("Vérification du catalogue sur GitHub…");
      // Toujours relire main avant d’écrire. GitHub refuse les mises à jour concurrentes.
      const { films, head, source } = await loadCatalog(true);
      if (films.some((f) => f.id === film.id))
        throw Error(
          "Ce film existe déjà dans la collection. Aucun doublon ajouté.",
        );
      if (JSON.stringify(films) !== JSON.stringify(catalog)) {
        catalog = films;
        place();
        throw Error(
          "Le catalogue a changé. Vérifie le classement proposé et clique à nouveau pour publier.",
        );
      }
      const { name, members } = seriesFor(films);
      if (name) film.saga = name;
      if (members.length) {
        for (const member of members) member.saga = name;
        films.push(film);
      } else films.unshift(film);
      status("Enregistrement sur GitHub…");
      await saveCatalog(
        films,
        source,
        head,
        film,
        "Ajouter " + film.title + " (" + film.year + ") à la collection",
      );
    } catch (err) {
      report(err);
    } finally {
      fieldset.disabled = $("back").disabled = false;
    }
  };
})();
