"use strict";

// Chaque ouverture part des données du carnet ou de l’année sélectionnée.
function openRecap(year = "") {
  const list = year
    ? dated.filter((f) => f.watched.startsWith(year + "-"))
    : moviesOnly;
  if (!list.length) return;
  const period = year || tr("Toutes les années", "All years");
  const count = (n) => n + (n === 1 ? " film" : " films");
  const pad = (n) => String(n).padStart(2, "0");
  const esc = escapeText;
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
  const shuffle = (items) => {
    const mixed = [...items];
    for (let i = mixed.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
    }
    return mixed;
  };
  const cover = [
    ...new Set([
      ...featured.filter((f) => list.includes(f)),
      ...rated,
      ...list,
    ]),
  ];
  const scenes = [],
    answers = new Map();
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
    return `<span class="art"><span>${esc(filmTitle(f))}</span><img alt="${esc(filmTitle(f))}" decoding="async" src="https://images.metahub.space/poster/small/${f.id}/img"></span>`;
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
  const allTime = tr("Mon cinéma", "My cinema");
  add(
    "opening",
    allTime,
    () => `<div class="cut-copy">${tag(tr("Le cinéma de Lounis", "Lounis at the movies"))}
 ${heading(`<strong class="cut-number">${list.length}</strong> <em>${list.length === 1 ? "film" : "films"}.</em>`)}
 ${sub(questions ? tr("Tu connais mon cinéma ? À toi de jouer !", "Think you know my films? Let’s play!") : tr("Retour sur mes séances de cinéma.", "A look back at my movie nights."))}
 </div>${fan(cover)}`,
  );
  if (minutes) {
    const units = [
      tr(
        hours + " h " + pad(minutes % 60),
        hours + "h " + pad(minutes % 60) + "m",
      ),
      (minutes / 1440).toLocaleString(language, { maximumFractionDigits: 2 }) +
        tr(" j", " d"),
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
  function quiz(
    theme,
    label,
    question,
    choices,
    answer,
    explain,
    illustration,
  ) {
    const options = shuffle(choices);
    const slot = scenes.length;
    add(
      theme,
      label,
      () => {
        const selected = answers.get(slot),
          done = selected !== undefined;
        return `<div class="cut-copy quiz-copy">${tag(label)}
        ${heading(done ? esc(answer) : question)}
        ${done ? sub((selected === answer ? tr("Bien joué ! ", "You got it! ") : tr("Raté ! ", "Not quite! ")) + explain) : ""}
        <div class="choices">${options
          .map((name, i) => {
            const state = done
              ? name === answer
                ? "right"
                : name === selected
                  ? "wrong"
                  : ""
              : "";
            return `<button class="${state}" data-choice="${i}" ${done ? "disabled" : ""}><b>${String.fromCharCode(65 + i)}</b><span>${esc(name)}</span>${state === "right" ? "✓" : state === "wrong" ? "✕" : ""}</button>`;
          })
          .join("")}</div></div>
        ${done ? illustration() : `<div class="mystery" aria-hidden="true"><span>?</span></div>`}`;
      },
      true,
    );
    Object.assign(scenes.at(-1), { answer, options });
  }
  function people(theme, which, rows, label, question) {
    if (!rows.length) return;
    const [winner, n] = rows[0];
    const samples = list
      .filter((f) => namesOf(f[which]).includes(winner))
      .sort((a, b) => b.rating - a.rating);
    const others = rows.filter((row) => row[1] < n).slice(0, 8);
    const picks = shuffle(others)
      .slice(0, 2)
      .map((row) => row[0]);
    const description = tr(
      "Au générique de " + count(n) + " du carnet.",
      "Credited in " + count(n) + " in this journal.",
    );
    if (picks.length === 2)
      quiz(
        theme,
        label,
        question,
        [winner, ...picks],
        winner,
        description,
        () => fan(samples),
      );
    else
      add(
        theme,
        label,
        () =>
          `<div class="cut-copy">${tag(label)}${heading(esc(winner))}${sub(description)}</div>${fan(samples)}`,
      );
  }
  people(
    "cast",
    "cast",
    actors,
    tr("Casting", "Cast"),
    tr("Qui apparaît le plus souvent ?", "Who appears most often?"),
  );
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
  people(
    "director",
    "director",
    directors,
    tr("Réalisation", "Directors"),
    tr("Qui a réalisé le plus de films ?", "Who directed the most films?"),
  );
  if (best) {
    const label = tr("Le sommet du classement", "Top of the charts");
    const lower = rated
      .filter((f) => f.rating < best.rating && filmTitle(f) !== filmTitle(best))
      .slice(0, 18);
    const distractors = [...new Set(shuffle(lower).map(filmTitle))].slice(0, 2);
    if (distractors.length === 2)
      quiz(
        "award",
        label,
        tr(
          "Quel film a la meilleure note ?",
          "Which film has the highest rating?",
        ),
        [filmTitle(best), ...distractors],
        filmTitle(best),
        tr("Sa note dans le carnet est de ", "Its journal rating is ") +
          rating(best) +
          "/10.",
        () => fan(rated),
      );
    else
      add(
        "award",
        label,
        () =>
          `<div class="cut-copy">${tag(label)}${heading(esc(filmTitle(best)))}${sub("★ " + rating(best) + "/10")}</div>${fan(rated)}`,
      );
  }
  const questions = scenes.filter((s) => s.quiz).length;
  const score = () =>
    [...answers].filter(([slot, v]) => scenes[slot].answer === v).length;
  const ticketRows = () => [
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
   <div class="cut-copy">${tag(questions ? tr("Ton score au quiz", "Your quiz score") : tr("Dernière séance", "Final screening"))}
   ${heading(questions ? `<strong class="cut-number">${score()}<em>/${questions}</em></strong>` : tr("Fin.", "The end."))}
   ${sub(questions ? (answers.size < questions ? tr("Il te reste des questions à jouer.", "You have unanswered questions.") : score() === questions ? tr("Sans faute. Tu connais le carnet par cœur !", "Perfect. You know this journal by heart!") : tr("Une autre partie pour améliorer ton score ?", "Play again to beat your score?")) : tr("Garde un souvenir de cette sélection.", "Keep a souvenir of this selection."))}
   <div class="ticket-actions"><button class="pill primary" id="downloadTicket">${tr("Télécharger le ticket", "Save ticket")} ↓</button><button class="pill glass" id="repeatCut">↻ ${tr("Rejouer", "Play again")}</button></div>
   </div><div class="stub"><strong>Lounis Film Vault</strong><small>${period}</small>
   ${ticketRows()
     .map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`)
     .join("")}
   <div class="barcode"></div></div>`,
  );

  const total = scenes.length;
  openDialog(`<div id="cut">
    <div class="cut-top">
      <div class="cut-brand"><img src="assets/logo.svg?v=iris" alt=""> Lounis Film Vault</div>
      <span class="cut-period">${period}</span>
      <button id="autoCut" class="round glass"></button>
    </div>
    <div id="cutStage" aria-live="polite" aria-atomic="true"></div>
    <div class="cut-bottom">
     <div class="cut-progress">${scenes.map((scene, i) => `<button data-scene="${i}" aria-label="${i + 1} · ${scene.label}" title="${scene.label}"></button>`).join("")}</div>
     <div class="cut-controls">
       <button id="before" class="round glass" aria-label="${tr("Précédent", "Previous")}">${icon("chevron-left")}</button>
       <span id="cutPosition"></span><small>${tr("Glisse ou utilise les flèches", "Swipe or use the arrow keys")}</small>
       <button id="after" class="pill primary"></button>
     </div>
    </div></div>`);
  const root = $("cut"),
    stage = $("cutStage");
  const stop = () => {
    clearTimeout(timer);
    lifetime.abort();
  };
  on(dialog, "close", () => {
    stop();
    if (location.hash.startsWith("#bilan") && location.protocol !== "file:")
      history.replaceState(null, "", "#statistiques");
  });
  function schedule() {
    clearTimeout(timer);
    const auto = $("autoCut");
    if (step === total - 1) playing = false;
    auto.hidden = step === total - 1;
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
      (!scenes[step].quiz || answers.has(step))
    ) {
      if (!reduceMotion.matches)
        progress.animate([{ opacity: 0.25 }, { opacity: 1 }], {
          duration: 8500,
          fill: "forwards",
        });
      timer = setTimeout(() => move(step + 1), 8500);
    }
  }
  function draw(focus = "#after") {
    const scene = scenes[step];
    root.dataset.theme = scene.theme;
    stage.innerHTML = `<div class="cut-layout">${scene.view()}</div>`;
    $("before").disabled = !step;
    $("cutPosition").textContent = pad(step + 1) + " / " + pad(total);
    $("after").innerHTML =
      step === total - 1
        ? tr("Terminer", "Done")
        : (scene.quiz && !answers.has(step)
            ? tr("Passer", "Skip")
            : step === 0
              ? tr("Action !", "Let's go!")
              : tr("Suite", "Next")) + icon("chevron-right");
    root.querySelectorAll("[data-scene]").forEach((b, i) => {
      b.classList.toggle("lit", i <= step);
      b.setAttribute("aria-current", i === step ? "step" : "false");
    });
    stage.scrollTop = 0;
    const target =
      scene.quiz && !answers.has(step) && focus === "#after"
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
    if (choice != null && !answers.has(step)) {
      const quiz = scenes[step];
      const guess = quiz.options[Number(choice)];
      answers.set(step, guess);
      draw();
      if (guess === quiz.answer) celebrate();
      return;
    }
    switch (button.id) {
      case "after":
        move(step + 1);
        break;
      case "before":
        move(step - 1);
        break;
      case "autoCut":
        playing = !playing;
        schedule();
        break;
      case "repeatCut":
        stop();
        openRecap(year);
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
  on(document, "visibilitychange", schedule);
  on(dialog, "keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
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
    pen.font = `800 ${size}px Manrope,sans-serif`;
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
