"use strict";

// Historique commun au Replay et au quiz, indépendant de la langue.
// Une question est consommée uniquement lorsque l'utilisateur la voit.
const quizHistory = new Set();
try {
  const storedQuestions = JSON.parse(
    localStorage.getItem("lfv.seenQuestions") || "[]",
  );
  if (Array.isArray(storedQuestions))
    for (const key of storedQuestions) {
      if (typeof key === "string") quizHistory.add(key);
    }
} catch {}
function rememberQuestion(key) {
  if (quizHistory.has(key)) return;
  quizHistory.add(key);
  try {
    localStorage.setItem("lfv.seenQuestions", JSON.stringify([...quizHistory]));
  } catch {}
}

let difficulty = ["easy", "normal", "expert"].includes(readDifficulty())
  ? readDifficulty()
  : "normal";
function readDifficulty() {
  try {
    return localStorage.getItem("lfv.difficulty");
  } catch {
    return null;
  }
}
function drawQuestions(list, shuffle) {
  if (list.length < 3) return [];
  const topics = [
    [
      "directorQuiz",
      tr("Derrière la caméra", "Behind the camera"),
      tr("Qui a réalisé ce film ?", "Who directed this film?"),
      (f) => namesOf(f.director),
    ],
    [
      "castQuiz",
      tr("Au générique", "On screen"),
      tr("Qui figure au casting ?", "Who’s in the cast?"),
      (f) => namesOf(f.cast),
    ],
    [
      "premiere",
      tr("Première séance", "Opening night"),
      tr("Quelle année de sortie ?", "What year was it released?"),
      (f) => (f.year ? [String(f.year)] : []),
    ],
    [
      "genresQuiz",
      tr("Question de genre", "Pick a genre"),
      tr("À quel genre appartient ce film ?", "What genre is this film?"),
      (f) => (f.genres || []).map(genreName),
    ],
    [
      "worldQuiz",
      tr("Passeport ciné", "Film passport"),
      tr(
        "Quel pays a participé à la production ?",
        "Which country helped produce this film?",
      ),
      countries,
    ],
    [
      "longest",
      tr("Popcorn XXL", "Extra popcorn"),
      tr("Combien de temps dure ce film ?", "What’s the runtime?"),
      (f) => (f.minutes ? [duration(f.minutes)] : []),
    ],
    [
      "stillQuiz",
      tr("Arrêt sur image", "Freeze frame"),
      tr(
        "Quel film se cache derrière cette image ?",
        "Which film is this scene from?",
      ),
      (f) => (!f.still && f.year && f.director ? [f.id] : []),
      true,
    ],
    [
      "sagaQuiz",
      tr("À suivre", "To be continued"),
      tr(
        "Quel film appartient à cette saga ?",
        "Which film belongs to this series?",
      ),
      (f) => (f.saga ? [f.saga] : []),
      true,
    ],
    [
      "mysteryFilm",
      tr("Duo mystère", "Mystery duo"),
      tr(
        "Quel film réunit ces deux artistes ?",
        "Which film stars both actors?",
      ),
      (f) => namesOf(f.cast).slice(0, 2),
      true,
    ],
    [
      "yearQuiz",
      tr("Retour en salle", "Back in theaters"),
      tr(
        "Quel film est sorti cette année-là ?",
        "Which film was released that year?",
      ),
      (f) => (f.year ? [String(f.year)] : []),
      true,
    ],
    [
      "filmQuiz",
      tr("Filmographie", "Filmography"),
      tr(
        "Quel film a signé ce cinéaste ?",
        "Which film did this filmmaker direct?",
      ),
      (f) => namesOf(f.director),
      true,
    ],
  ];
  const used = new Set(),
    rounds = [];
  const pool = shuffle(list);
  const order = shuffle(topics);
  const still = order.splice(
    order.findIndex(([id]) => id === "stillQuiz"),
    1,
  )[0];
  order.splice(1 + Math.floor(Math.random() * 8), 0, still);
  for (const [theme, label, prompt, values, reverse] of order) {
    const options = pool
      .map((f) => ({ f, values: values(f) }))
      .filter((r) => r.values.length);
    const candidates = options.filter(
      ({ f, values: v }) =>
        !used.has(f.id) &&
        filmTitle(f).length < 54 &&
        (theme !== "mysteryFilm" || v.length === 2) &&
        (theme !== "premiere" || !filmTitle(f).includes(v[0])),
    );
    if (difficulty === "easy")
      candidates.sort((a, b) => Number(!!b.f.saga) - Number(!!a.f.saga));
    const build = ({ f, values: v }) => {
      const title = filmTitle(f);
      const clue = theme === "mysteryFilm" ? v.join(" & ") : v[0];
      const key = theme + ":" + (reverse ? normalize(clue) : f.id);
      if (quizHistory.has(key)) return null;
      const answer = reverse ? title : shuffle(v)[0];
      const decoys = new Set();
      // À niveau élevé, rapprocher les mauvaises réponses de la bonne par année, durée ou genre.
      const distance = (m) =>
        theme === "longest"
          ? Math.abs(m.minutes - f.minutes)
          : Math.abs(m.year - f.year) +
            (theme === "premiere" || theme === "yearQuiz"
              ? 0
              : m.genres?.some((g) => f.genres?.includes(g))
                ? 0
                : 32);
      const ordered =
        difficulty === "normal"
          ? options
          : options
              .map((o) => [o, distance(o.f)])
              .sort((a, b) =>
                difficulty === "easy" ? b[1] - a[1] : a[1] - b[1],
              )
              .map(([o]) => o);
      for (const option of ordered) {
        if (option.f === f) continue;
        if (
          theme === "stillQuiz" &&
          (option.f.year === f.year || (f.saga && f.saga === option.f.saga))
        )
          continue;
        if (reverse) {
          if (
            theme === "mysteryFilm"
              ? v.every((name) => namesOf(option.f.cast).includes(name))
              : option.values.includes(clue)
          )
            continue;
          if (filmTitle(option.f) !== title && filmTitle(option.f).length < 54)
            decoys.add(filmTitle(option.f));
        } else {
          for (const val of option.values)
            if (!v.includes(val)) decoys.add(val);
        }
        if (decoys.size >= (difficulty === "expert" ? 2 : 5)) break;
      }
      if (decoys.size < 2) return null;
      return {
        theme,
        label,
        prompt,
        key,
        answer,
        f,
        hint: reverse ? clue : title,
        choices: [answer, ...shuffle([...decoys]).slice(0, 2)],
      };
    };
    let round = null;
    for (const candidate of candidates) {
      const q = build(candidate);
      if (!q) continue;
      round = q;
      break;
    }
    if (round) {
      rounds.push(round);
      used.add(round.f.id);
      if (rounds.length === 10) break;
    }
  }
  if (!rounds.length && quizHistory.size) {
    // Seule une banque épuisée recommence un cycle. Ne pas toucher aux
    // autres années si la période choisie est restreinte.
    const possible = new Set();
    for (const [theme, , , values, reverse] of topics) {
      for (const f of list) {
        const v = values(f);
        if (!v.length) continue;
        const clue = theme === "mysteryFilm" ? v.slice(0, 2).join(" & ") : v[0];
        possible.add(theme + ":" + (reverse ? normalize(clue) : f.id));
      }
    }
    let cleared = false;
    for (const key of possible) if (quizHistory.delete(key)) cleared = true;
    if (cleared) return drawQuestions(list, shuffle);
  }
  return rounds;
}

// Chaque ouverture part des données de la collection ou de l’année sélectionnée.
function openRecap(year = "", format = "full") {
  const list = year
    ? moviesOnly.filter((f) => String(f.year) === year)
    : moviesOnly;
  if (!list.length) return;
  const period = year || "Ciné Replay";
  const years = releaseYears;
  const chill = format === "chill";
  const isQuiz = format === "quiz";
  const formats = {
    full: tr("Manuel", "Manual"),
    quiz: tr("Quiz", "Quiz"),
    chill: tr("Mode chill", "Chill mode"),
  };

  const count = (n) => n + (n === 1 ? " film" : " films");
  const pad = (n) => String(n).padStart(2, "0");
  const esc = escapeText;
  const shuffle = (items) => {
    const mixed = [...items];
    for (let i = mixed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
    }
    return mixed;
  };
  const scenes = [];
  const answers = new Map();
  let step = 0,
    playing = false,
    timer,
    startTouch,
    mode = 0;
  const lifetime = new AbortController();
  const on = (target, event, fn) =>
    target.addEventListener(event, fn, { signal: lifetime.signal });
  const tag = (text) => `<div class="cut-label">${text}</div>`;
  const heading = (text) => `<h2 id="dialog-title">${text}</h2>`;
  const sub = (text) => `<p class="cut-note">${text}</p>`;

  function picture(f) {
    return `<span class="art${f.still ? " still-art" : ""}"><span>${esc(filmTitle(f))}</span><img alt="${esc(filmTitle(f))}" decoding="async" src="${esc(posterURL(f))}"></span>`;
  }
  function fan(items) {
    const cards = items.slice(0, 3);
    if (cards.length < 2)
      return `<div class="fan fan-1">${cards.map(picture).join("")}</div>`;
    return `<button class="fan fan-${cards.length}" aria-label="${tr("Faire défiler les affiches", "Cycle posters")}">${cards.map(picture).join("")}<span class="fan-tip">↻ ${tr("Changer d’affiche", "Next poster")}</span></button>`;
  }
  function add(theme, label, view, quiz = false) {
    scenes.push({ theme, label, view, quiz });
  }
  function settings() {
    const options = Object.entries(formats).filter(
      ([key]) => key !== "quiz" || list.length >= 3,
    );
    const caption = chill
      ? tr("Lecture automatique.", "Auto play.")
      : tr("Les films de ma collection.", "A look back at my collection.");
    return `<div class="replay-modes" role="group" aria-label="${tr("Mode de lecture", "Playback mode")}">${options.map(([key, label]) => `<button data-format="${key}" aria-pressed="${format === key}">${label}</button>`).join("")}</div>${sub(caption)}
      ${years.length ? `<label class="replay-year">${tr("Année de sortie", "Release year")}<select id="replayYear"><option value="">${tr("Toutes les années", "All years")}</option>${years.map((y) => `<option ${y === year ? "selected" : ""}>${esc(y)}</option>`).join("")}</select></label>` : ""}`;
  }
  const rounds = isQuiz ? drawQuestions(list, shuffle) : [];
  const questions = rounds.length;
  const score = () =>
    scenes.filter((s) => s.quiz && answers.get(s.theme) === s.answer).length;
  // La série suit l’ordre des réponses. Revoir une correction ne rapporte rien.
  let streak = 0,
    bestStreak = 0;
  const recordKey = `quiz.${difficulty}.${year || "all"}.${questions}`;
  const previousBest = isQuiz ? read(recordKey, {}) : {};
  let timedQuiz = isQuiz && read("quizClock", false) === true;
  let elapsed = 0,
    runningSince = null,
    ticker;
  const timeLabel = () => {
    const ms =
      elapsed + (runningSince === null ? 0 : performance.now() - runningSince);
    return pad(Math.floor(ms / 60000)) + ":" + pad(Math.floor(ms / 1000) % 60);
  };
  function syncClock() {
    if (!isQuiz) return;
    const control = $("quizTimer");
    const active =
      timedQuiz &&
      !document.hidden &&
      scenes[step].quiz &&
      !answers.has(scenes[step].theme);
    clearInterval(ticker);
    if (runningSince !== null) elapsed += performance.now() - runningSince;
    runningSince = active ? performance.now() : null;
    const tick = () => {
      $("timerValue").textContent = timedQuiz
        ? timeLabel()
        : tr("Chrono", "Timer");
    };
    control.setAttribute("aria-pressed", timedQuiz);
    control.hidden = !scenes[step].quiz;
    tick();
    if (active) ticker = setInterval(tick, 500);
  }
  function quizResults() {
    const complete = answers.size === questions;
    const points = score();
    const record = {
      points: Math.max(Number(previousBest.points) || 0, complete ? points : 0),
      streak: Math.max(
        Number(previousBest.streak) || 0,
        complete ? bestStreak : 0,
      ),
    };
    if (complete) save(recordKey, record);
    const level = {
      easy: tr("Facile", "Easy"),
      normal: "Normal",
      expert: "Expert",
    }[difficulty];
    const badge = (name, num) => `<div><b>${num}</b><span>${name}</span></div>`;
    return `<div class="quiz-records">${badge(tr("Meilleure série", "Best streak"), bestStreak)}
    ${timedQuiz ? badge(tr("Temps de jeu", "Play time"), timeLabel()) : ""}</div>
    ${complete || previousBest.points != null ? `<p class="quiz-best">${tr("Records sur cet appareil", "Device records")} · ${level}<br>${record.points}/${questions} · ${tr("Série de ", "Streak of ")}${record.streak}</p>` : ""}`;
  }
  let ticketRows;
  if (!isQuiz) {
    const rated = list
      .filter((f) => f.rating != null)
      .sort((a, b) => b.rating - a.rating);
    const timed = list.filter((f) => f.minutes);
    const minutes = timed.reduce((sum, f) => sum + f.minutes, 0);
    const hours = Math.floor(minutes / 60);
    const genres = tally(list, (f) => f.genres || []);
    const places = tally(list, countries);
    const actors = tally(list, (f) => namesOf(f.cast));
    const directors = tally(list, (f) => namesOf(f.director));
    const best = rated[0];
    const favoriteGenre = genres.length ? genreName(genres[0][0]) : "—";
    const cover = [
      ...new Set([
        ...featured.filter((f) => list.includes(f)),
        ...rated,
        ...list,
      ]),
    ];
    add(
      "opening",
      "Ciné Replay",
      () => `<div class="cut-copy">${tag("Ciné Replay" + (year ? " · " + year : ""))}
 ${heading(`<strong class="cut-number">${list.length}</strong> <em>${list.length === 1 ? "film" : "films"}.</em>`)}
 ${settings()}
 </div>${fan(cover)}`,
    );
    if (minutes) {
      const units = [
        tr(
          hours + " h " + pad(minutes % 60),
          hours + "h " + pad(minutes % 60) + "m",
        ),
        (minutes / 1440).toLocaleString(language, {
          maximumFractionDigits: 2,
        }) + tr(" j", " d"),
        minutes.toLocaleString(language),
      ];
      add(
        "clock",
        tr("Temps d’écran", "Screen time"),
        () => `
 <div class="time-copy">
 ${tag(tr("Durée cumulée", "Total runtime"))}
 ${heading(`<span id="readout">${units[mode]}</span>`)}
 <div class="unit-tabs">${[tr("Heures", "Hours"), tr("Jours", "Days"), tr("Minutes", "Minutes")].map((name, i) => `<button data-unit="${i}" aria-pressed="${mode === i}">${name}</button>`).join("")}</div>
 ${sub(tr("Une séance sans pause pour " + count(timed.length) + " dont la durée est connue.", "Playing " + count(timed.length) + " with known runtimes in one sitting."))}
 </div>`,
      );
    }
    function explorer(theme, label, rows, select, translate, description) {
      if (!rows.length) return;
      let selected = 0;
      add(theme, label, () => {
        const selection = rows[selected],
          filmsHere = list.filter((f) => select(f).includes(selection[0]));
        return `<div class="cut-copy">${tag(label)}
    ${heading(esc(translate(selection[0])))}
    ${sub(count(selection[1]) + " · " + description)}
    <div class="cut-ranking">${rows
      .slice(0, 5)
      .map(
        ([key, n], i) =>
          `<button data-rank="${i}" aria-pressed="${selected === i}" style="--size:${(100 * n) / rows[0][1]}%"><small>${pad(i + 1)}</small>${esc(translate(key))}<strong>${n}</strong></button>`,
      )
      .join("")}</div></div>
    ${fan(filmsHere.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1)))}`;
      });
      scenes.at(-1).choose = (i) => {
        selected = i;
      };
    }
    explorer(
      "genres",
      tr("Les genres à l’affiche", "Genres in the spotlight"),
      genres,
      (f) => f.genres || [],
      genreName,
      tr(
        "Choisis un genre pour voir ses affiches.",
        "Choose a genre to see its posters.",
      ),
    );
    function people(theme, which, rows, label) {
      if (!rows.length) return;
      const [winner, n] = rows[0];
      const samples = list
        .filter((f) => namesOf(f[which]).includes(winner))
        .sort((a, b) => b.rating - a.rating);
      const description = tr(
        "Au générique de " + count(n) + " de la collection.",
        "Credited in " + count(n) + " in this collection.",
      );
      add(
        theme,
        label,
        () =>
          `<div class="cut-copy">${tag(label)}${heading(esc(winner))}${sub(description)}</div>${fan(samples)}`,
      );
    }
    people("cast", "cast", actors, tr("Casting", "Cast"));
    explorer(
      "world",
      tr("Tour du monde", "Around the world"),
      places,
      countries,
      (x) => x,
      tr(
        "Pays de production, coproductions incluses.",
        "Production countries, including co-productions.",
      ),
    );
    people("director", "director", directors, tr("Réalisation", "Directors"));
    if (best) {
      const label = tr("Le sommet du classement", "Top of the charts");
      add(
        "award",
        label,
        () =>
          `<div class="cut-copy">${tag(label)}${heading(esc(filmTitle(best)))}${sub("★ " + rating(best) + "/10")}</div>${fan(rated)}`,
      );
    }
    const bySaga = (f) => (f.saga ? [f.saga] : []);
    explorer(
      "franchises",
      tr("Marathon de sagas", "Franchise marathon"),
      tally(list, bySaga),
      bySaga,
      (name) => name,
      tr(
        "Choisis une saga pour revoir les affiches.",
        "Pick a series to revisit its posters.",
      ),
    );
    const era = (f) => (f.year ? [String(Math.floor(f.year / 10) * 10)] : []);
    explorer(
      "eras",
      tr("Machine à remonter le temps", "Time machine"),
      tally(list, era),
      era,
      (y) => tr("Années " + y, y + "s"),
      tr("Choisis une décennie de sortie.", "Choose a release decade."),
    );
    ticketRows = () => [
      [tr("Films vus", "Films watched"), String(list.length)],
      [tr("Durée connue", "Known runtime"), minutes ? duration(minutes) : "—"],
      [tr("Genre nº 1", "Top genre"), favoriteGenre],
      [tr("À l’affiche", "Starring"), actors[0]?.[0] || "—"],
      [tr("Réalisation", "Director"), directors[0]?.[0] || "—"],
      [tr("Meilleure note", "Top rated"), best ? filmTitle(best) : "—"],
    ];
    add(
      "ending",
      tr("Ticket souvenir", "Souvenir ticket"),
      () => `
    <div class="cut-copy">${tag(tr("Dernière séance", "Final screening"))}
    ${heading(tr("Fin.", "The end."))}
    ${sub(tr("Garde un souvenir de cette sélection.", "Keep a souvenir of this selection."))}
    <div class="ticket-actions"><button class="pill primary" id="downloadTicket">${tr("Télécharger le ticket", "Save ticket")} ↓</button>
    <button class="pill glass" id="repeatCut">↻ ${tr("Revoir", "Watch again")}</button></div></div>
    <div class="stub"><strong>Lounis Film Vault</strong><small>${period}</small>
    ${ticketRows()
      .map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`)
      .join("")}
    <div class="barcode"></div></div>`,
    );
  } else {
    // Les très petites sélections n’ont pas toujours trois réponses possibles.
    if (!questions) {
      if (year) return openRecap("", "quiz");
      return notify(
        tr(
          "Pas assez de films pour lancer une partie.",
          "Not enough films to start a game.",
        ),
      );
    }
    rounds.forEach((q, index) => {
      const options = shuffle(q.choices);
      add(
        q.theme,
        q.label,
        () => {
          const done = answers.has(q.theme);
          return `<div class="cut-copy quiz-copy">
          ${tag("Question " + pad(index + 1) + " / " + pad(questions))}
          ${heading(q.prompt)}
          ${q.theme === "stillQuiz" ? `<div class="quiz-clue still"><img src="${mayUpgrade() ? hdBackground(q.f.id) : landscapeURL(q.f.id, true)}" alt="" fetchpriority="high"><span>${esc(q.f.director)} · ${q.f.year}</span></div>` : `<p class="quiz-clue">${esc(q.hint)}</p>`}
          <div class="choices">${options
            .map((name, i) => {
              const state = !done
                ? ""
                : name === q.answer
                  ? "right"
                  : name === answers.get(q.theme)
                    ? "wrong"
                    : "";
              const mark =
                state === "right" ? "✓" : state === "wrong" ? "✕" : "";
              return `<button class="${state}" data-choice="${i}" ${done ? "disabled" : ""}><b>${String.fromCharCode(65 + i)}</b><span>${esc(name)}</span>${mark}</button>`;
            })
            .join("")}</div>
        </div>`;
        },
        true,
      );
      Object.assign(scenes.at(-1), { key: q.key, answer: q.answer, options });
    });
    ticketRows = () => [
      [tr("Questions", "Questions"), String(questions)],
      [tr("Réponses justes", "Correct"), String(score())],
      [tr("Erreurs", "Incorrect"), String(answers.size - score())],
      [tr("Passées", "Skipped"), String(questions - answers.size)],
    ];
    add(
      "ending",
      tr("Résultat", "Result"),
      () => `
      <div class="cut-copy quiz-finish">
      ${tag(tr("Ton score", "Your score"))}
      ${heading(`<strong class="cut-number">${score()}<em>/${questions}</em></strong>`)}
      ${quizResults()}
      <div class="ticket-actions">
        ${answers.size < questions ? `<button id="catchUp" class="pill glass">${tr("Questions passées", "Skipped questions")} (${questions - answers.size})</button>` : ""}
        <button class="pill primary" id="storyTicket">${tr("Story Instagram", "Instagram story")} ${icon("share-2")}</button>
        <button class="pill glass" id="repeatCut">↻ ${tr("Rejouer", "Play again")}</button>
        <button class="pill glass" id="downloadTicket">${tr("Télécharger le ticket", "Save ticket")} ↓</button>
      </div></div>`,
    );
  }

  const total = scenes.length;
  openDialog(`<div id="cut" ${isQuiz ? "data-quiz" : ""}>
    <div class="cut-top">
      <div class="cut-brand"><img src="assets/logo.svg?v=iris" alt=""> Lounis Film Vault</div>
      ${isQuiz ? `<select id="difficulty" aria-label="${tr("Difficulté", "Difficulty")}"><option value="easy">${tr("Facile", "Easy")}</option><option value="normal">Normal</option><option value="expert">Expert</option></select>` : ""}
      <span class="cut-period" id="liveScore"></span>
      <button id="autoCut" class="round glass"></button>
    </div>
    <div id="cutStage" aria-live="polite" aria-atomic="true"></div>
    <div class="cut-bottom">
     <div class="cut-progress">${scenes.map((scene, i) => `<button data-scene="${i}" data-cut="${scene.theme}" ${scene.quiz ? "data-round" : ""} aria-label="${i + 1} · ${scene.label}" title="${scene.label}"></button>`).join("")}</div>
     <div class="cut-controls">
       <button id="before" class="round glass" aria-label="${tr("Précédent", "Previous")}">${icon("chevron-left")}</button>
       <span id="cutPosition"></span>
       ${isQuiz ? `<button id="quizTimer" class="glass" aria-label="${tr("Chronomètre", "Stopwatch")}">${icon("clock")}<span id="timerValue"></span></button>` : ""}<small>${tr("Glisse ou utilise les flèches", "Swipe or use the arrow keys")}</small>
       <button id="after" class="pill primary"></button>
     </div>
    </div></div>`);
  const root = $("cut"),
    stage = $("cutStage");
  const stop = () => {
    clearTimeout(timer);
    clearInterval(ticker);
    lifetime.abort();
  };
  on(dialog, "close", () => {
    stop();
    if (/^#(?:quiz|replay|bilan)(?:\/|$)/.test(location.hash)) {
      if (location.protocol === "file:") location.replace("#statistiques");
      else history.replaceState(null, "", "#statistiques");
    }
  });
  function schedule() {
    clearTimeout(timer);
    const auto = $("autoCut");
    if (step === total - 1) playing = false;
    auto.hidden = isQuiz || step === total - 1;
    auto.innerHTML = playing ? "Ⅱ" : icon("play");
    auto.title = playing
      ? tr("Pause", "Pause")
      : tr("Lecture automatique", "Auto play");
    auto.setAttribute("aria-label", auto.title);
    auto.setAttribute("aria-pressed", playing);
    const progress = root.querySelector(".cut-progress [aria-current=step]");
    root
      .querySelectorAll(".cut-progress button")
      .forEach((b) => b.getAnimations().forEach((a) => a.cancel()));
    if (
      playing &&
      !document.hidden &&
      (!scenes[step].quiz || answers.has(scenes[step].theme))
    ) {
      if (!reduceMotion.matches)
        progress.animate([{ opacity: 0.25 }, { opacity: 1 }], {
          duration: 8500,
          fill: "forwards",
        });
      timer = setTimeout(() => move(step + 1), 8500);
    }
  }
  function draw(focus = "#after", feedback = false) {
    const scene = scenes[step];
    syncClock();
    root.dataset.theme = scene.theme;
    if (scene.key) {
      root.dataset.question = scene.key;
      rememberQuestion(scene.key);
    } else delete root.dataset.question;
    $("liveScore").textContent = isQuiz
      ? "Score " + score() + "/" + questions
      : year || formats[format];
    if (feedback) {
      // Garder l'image et le libellé immobiles pendant la correction.
      const temp = document.createElement("template");
      temp.innerHTML = scene.view();
      stage
        .querySelector(".choices")
        .replaceWith(temp.content.querySelector(".choices"));
    } else stage.innerHTML = `<div class="cut-layout">${scene.view()}</div>`;
    if (isQuiz) {
      $("difficulty").value = difficulty;
      $("difficulty").hidden = step !== 0 || answers.size > 0;
      const still = stage.querySelector(".still img");
      if (still && !feedback) {
        const clue = still.parentNode;
        still.onload = () => {
          if (!clue.classList.contains("missing")) clue.classList.add("loaded");
        };
        const fallback = () => {
          if (!clue.isConnected || clue.classList.contains("loaded")) return;
          clue.classList.add("missing");
          stage.querySelector("#dialog-title").textContent = tr(
            "Quel film correspond à ces indices ?",
            "Which film matches these clues?",
          );
        };
        still.onerror = fallback;
        if (still.complete) {
          if (still.naturalWidth) clue.classList.add("loaded");
          else fallback();
        }
        setTimeout(() => {
          if (clue.isConnected && !still.naturalWidth) fallback();
        }, 2500);
      }
    }

    $("before").disabled = !step;
    $("cutPosition").textContent = isQuiz
      ? scene.quiz
        ? tr("Série ", "Streak ") + streak
        : ""
      : pad(step + 1) + " / " + pad(total);
    $("after").innerHTML =
      step === total - 1
        ? tr("Terminer", "Done")
        : (scene.quiz && !answers.has(scenes[step].theme)
            ? tr("Passer", "Skip")
            : isQuiz && step === questions - 1
              ? tr("Résultat", "Results")
              : step === 0 && !isQuiz
                ? tr("Action !", "Let's go!")
                : tr("Suite", "Next")) + icon("chevron-right");
    root.querySelectorAll("[data-scene]").forEach((b, i) => {
      b.classList.toggle("lit", i <= step);
      b.setAttribute("aria-current", i === step ? "step" : "false");
    });
    stage.scrollTop = 0;
    const target =
      scene.quiz && !answers.has(scenes[step].theme) && focus === "#after"
        ? stage.querySelector("[data-choice]")
        : root.querySelector(focus);
    target?.focus({ preventScroll: true });
    schedule();
    if (step === total - 1 && (!questions || score() > 0)) celebrate();
  }
  function move(to) {
    if (to < 0 || to === step) return;
    if (to >= total) {
      dialog.close();
      return;
    }
    if (scenes[step].quiz && !answers.has(scenes[step].theme)) streak = 0;
    if (chill && step === 0 && to === 1) playing = true;
    step = to;
    draw();
  }
  function celebrate() {
    if (reduceMotion.matches) return;
    for (let i = 0; i < 38; i++) {
      const piece = document.createElement("i");
      piece.className = "confetti";
      piece.style.left = Math.random() * 100 + "%";
      piece.style.background = ["#ffda74", "#fe7d61", "#75e6d3", "#fff9e1"][
        i % 4
      ];
      root.append(piece);
      const fall = piece.animate(
        [
          { transform: "translateY(-15px) rotate(0deg)" },
          { transform: "translateY(105dvh) rotate(500deg)" },
        ],
        {
          duration: 1200 + Math.random() * 1600,
          delay: Math.random() * 450,
          easing: "ease-in",
        },
      );
      fall.onfinish = () => piece.remove();
    }
  }
  on(root, "click", (e) => {
    const button = e.target.closest("button");
    if (!button || button.disabled) return;
    const { scene, rank, choice, unit } = button.dataset;
    if (button.dataset.format) {
      const next = button.dataset.format;
      if (next !== format) {
        stop();
        if (
          next === "quiz" &&
          location.protocol !== "file:" &&
          /^#(?:replay|bilan)/.test(location.hash)
        ) {
          history.replaceState(null, "", "#quiz" + (year ? "/" + year : ""));
        }
        openRecap(year, next);
        document
          .querySelector('[data-format="' + next + '"]')
          ?.focus({ preventScroll: true });
      }
      return;
    }
    if (button.matches(".fan")) {
      const first = button.querySelector(".art");
      button.insertBefore(first, button.querySelector(".fan-tip"));
      const label =
        button.querySelector("img")?.alt ||
        button.querySelector(".art span")?.textContent;
      button.querySelector(".fan-tip").textContent = "↻ " + label;
      schedule();
      return;
    }
    if (scene != null) return move(Number(scene));
    if (unit != null) {
      mode = Number(unit);
      return draw(`[data-unit="${unit}"]`);
    }
    if (rank != null) {
      scenes[step].choose(Number(rank));
      return draw(`[data-rank="${rank}"]`);
    }
    if (choice != null && !answers.has(scenes[step].theme)) {
      const quiz = scenes[step];
      const guess = quiz.options[Number(choice)];
      answers.set(quiz.theme, guess);
      streak = guess === quiz.answer ? streak + 1 : 0;
      bestStreak = Math.max(streak, bestStreak);
      draw("#after", true);

      return;
    }
    switch (button.id) {
      case "after":
        move(step + 1);
        break;
      case "before":
        move(step - 1);
        break;
      case "quizTimer":
        timedQuiz = !timedQuiz;
        save("quizClock", timedQuiz);
        syncClock();
        break;
      case "autoCut":
        playing = !playing;
        schedule();
        break;
      case "catchUp":
        move(scenes.findIndex((s) => s.quiz && !answers.has(s.theme)));
        break;
      case "repeatCut":
        stop();
        openRecap(year, format);
        break;
      case "storyTicket":
        openStory(year, score(), questions, answers.size);
        break;
      case "downloadTicket":
        saveTicket(
          period,
          ticketRows(),
          questions ? score() + " / " + questions : "",
        );
        break;
    }
  });
  on(root, "change", (event) => {
    if (event.target.id === "difficulty" && !answers.size) {
      difficulty = event.target.value;
      try {
        localStorage.setItem("lfv.difficulty", difficulty);
      } catch {}
      stop();
      openRecap(year, "quiz");
      return;
    }
    if (event.target.id !== "replayYear") return;
    const next = event.target.value;
    if (next && !years.includes(next)) return;
    stop();
    if (
      location.protocol !== "file:" &&
      /^#(?:replay|bilan)/.test(location.hash)
    )
      history.replaceState(null, "", "#replay" + (next ? "/" + next : ""));
    openRecap(next, chill ? "chill" : "full");
  });
  on(document, "visibilitychange", () => {
    syncClock();
    schedule();
  });
  on(dialog, "keydown", (e) => {
    if (e.target.tagName === "SELECT" || e.altKey || e.ctrlKey || e.metaKey)
      return;
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      if (!e.repeat) move(step + (e.key === "ArrowRight" ? 1 : -1));
    }
  });
  on(stage, "touchstart", (e) => {
    startTouch = e.touches.length === 1 ? e.touches[0] : null;
  });
  on(stage, "touchcancel", () => {
    startTouch = null;
  });
  on(stage, "touchend", (e) => {
    if (!startTouch) return;
    const dx = e.changedTouches[0].clientX - startTouch.clientX,
      dy = e.changedTouches[0].clientY - startTouch.clientY;
    startTouch = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.6)
      move(step + (dx < 0 ? 1 : -1));
  });
  draw();
}

// Image autonome, sans dépendance aux droits de lecture des affiches distantes.
function saveTicket(period, rows, score) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1500;
  const pen = canvas.getContext("2d");
  const paper = "#fff0cf",
    ink = "#191726",
    gold = "#fac767";
  pen.fillStyle = ink;
  pen.fillRect(0, 0, 1080, 1500);
  pen.fillStyle = paper;
  pen.beginPath();
  pen.roundRect(52, 54, 976, 1392, 48);
  pen.fill();
  pen.fillStyle = ink;
  for (const x of [52, 1028]) {
    pen.beginPath();
    pen.arc(x, 1128, 40, 0, Math.PI * 2);
    pen.fill();
  }
  function line(text, y, size, align = "left", width = 840) {
    pen.textAlign = align;
    pen.font = `800 ${size}px Montserrat,sans-serif`;
    pen.fillText(text, align === "left" ? 118 : 962, y, width);
  }
  line("L O U N I S   /   F I L M   V A U L T", 170, 34);
  line(tr("Ticket cinéma", "Cinema ticket"), 310, 98);
  pen.fillStyle = gold;
  pen.fillRect(118, 350, 844, 94);
  pen.fillStyle = ink;
  line(period, 413, 44);
  if (score) line("Quiz   " + score, 413, 43, "right");
  rows.forEach(([key, value], i) => {
    const y = 544 + 98 * i;
    line(key, y, 30, "left", 300);
    line(value, y, 39, "right", 534);
    pen.fillRect(118, y + 24, 844, 1);
  });
  for (let i = 122; i < 950; i += 34) pen.fillRect(i, 1126, 19, 4);
  for (let i = 118; i < 951; i += 13) pen.fillRect(i, 1204, 3 + (i % 8), 104);
  line("Lounis OUAMRI", 1380, 30);
  line("FILM VAULT", 1380, 30, "right");
  const link = document.createElement("a");
  link.download = "Film-Vault-" + period.replaceAll(" ", "-") + ".png";
  link.href = canvas.toDataURL("image/png");
  link.click();
}
