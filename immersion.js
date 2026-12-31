"use strict";

function setupBrowsing() {
  $("immersive").onclick = () => {
    const home = $("catalogue").classList.contains("discover");
    const films = home ? featured : results.filter((f) => !f.type);
    if (films.length) openScreen(films, home ? current : 0);
  };

  // Suivre la grille réelle, y compris après rotation de la tablette.
  document.addEventListener("keydown", (e) => {
    if (
      e.defaultPrevented ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.isComposing
    )
      return;
    if (
      ![
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Home",
        "End",
      ].includes(e.key)
    )
      return;
    const card = e.target.closest(
      "#results > .card, #results > .category-card, .selection-grid > .card",
    );
    if (!card) return;
    const grid = card.parentNode;
    const items = grid.children;
    const i = Array.prototype.indexOf.call(items, card);
    const horizontal =
      grid.id === "results" && $("catalogue").classList.contains("discover");
    const vertical = e.key === "ArrowUp" || e.key === "ArrowDown";
    if (horizontal && vertical) return;
    const columns = vertical
      ? getComputedStyle(grid).gridTemplateColumns.split(" ").length
      : 1;
    const step = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -columns,
      ArrowDown: columns,
      Home: -i,
      End: items.length - i - 1,
    };
    const target = items[i + step[e.key]];
    if (!target) return;
    e.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
  });

  // Les flèches restent disponibles depuis le bouton de fermeture de la fiche.
  dialog.addEventListener("keydown", (e) => {
    if (
      e.defaultPrevented ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      !e.target.closest("form") ||
      !["ArrowLeft", "ArrowRight"].includes(e.key)
    )
      return;
    const direction = e.key === "ArrowLeft" ? -1 : 1;
    dialog.querySelector(`.sheet-nav [data-step="${direction}"]`)?.click();
  });
  $("panel").addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      toggleFilters(false);
      $("filters").focus();
    }
  });
  // La mise au point au clavier suspend la rotation pour laisser le temps de lire.
  hero.addEventListener("focusin", (event) => {
    if (
      event.target.matches(":focus-visible") &&
      event.target.id !== "rotation" &&
      !paused
    ) {
      paused = true;
      scheduleSlides();
    }
  });
}

// Un seul lecteur isolé. Aucun script YouTube n'est exécuté par la page du catalogue.
function screenTrailers(panel, bind, onStart, onStop) {
  const host = "https://www.youtube-nocookie.com";
  const holder = panel.querySelector(".screen-film");
  const toggle = $("screenTrailers");
  const audio = $("screenSound");
  const saveData = matchMedia("(prefers-reduced-data: reduce)");
  const name = tr("Bandes-annonces", "Trailers");
  let enabled = !motion.matches && read("trailers", true) !== false;
  let film, player, prepare, start, deadline, handshake;
  let playing = false,
    muted = true,
    blocked;

  const active = () => panel.open && !dialog.open && !document.hidden;
  function sound(value) {
    muted = value;
    const label = muted
      ? tr("Activer le son", "Unmute")
      : tr("Couper le son", "Mute");
    audio.title = label;
    audio.setAttribute("aria-label", label);
    audio.innerHTML = icon(muted ? "muted" : "sound");
  }
  function clear() {
    clearTimeout(prepare);
    clearTimeout(start);
    clearTimeout(deadline);
    clearInterval(handshake);
    if (
      panel.open &&
      (document.activeElement === audio || document.activeElement === player)
    )
      $("exitScreen").focus({ preventScroll: true });
    player?.remove();
    player = null;
    playing = false;
    audio.hidden = true;
    panel.classList.remove("show-trailer");
  }
  function finish(ended = false) {
    const resume = playing && active();
    clear();
    if (resume) onStop(ended);
  }
  function send(event, func, args = []) {
    player?.contentWindow?.postMessage(
      JSON.stringify({ event, func, args, id: 1, channel: "widget" }),
      host,
    );
  }
  function command(func, ...args) {
    send("command", func, args);
  }
  audio.onclick = () => {
    if (!player || !playing) return;
    command(muted ? "unMute" : "mute");
    sound(!muted);
  };
  // Seuls les événements du lecteur courant sont acceptés, même en navigation rapide.
  bind(window, "message", (e) => {
    if (
      !player ||
      e.origin !== host ||
      e.source !== player.contentWindow ||
      !active()
    )
      return;
    let data;
    try {
      data = JSON.parse(e.data);
    } catch {
      return;
    }
    const { event, info } = data || {};
    if (event === "onError" || event === "onAutoplayBlocked") return finish();
    if (event === "onReady" && !player.dataset.ready) {
      clearInterval(handshake);
      player.dataset.ready = "true";
      for (const name of ["onStateChange", "onError", "onAutoplayBlocked"])
        command("addEventListener", name);
      command("mute");
      if (player.dataset.start) command("playVideo");
      return;
    }
    if (
      event === "infoDelivery" &&
      typeof info?.muted === "boolean" &&
      muted !== info.muted
    )
      sound(info.muted);
    const state =
      event === "onStateChange"
        ? info
        : event === "infoDelivery"
          ? info?.playerState
          : null;
    if (state === 0) return finish(true);
    if (state === 1 && !playing) {
      clearTimeout(deadline);
      playing = true;
      player.tabIndex = 0;
      player.removeAttribute("aria-hidden");
      panel.classList.add("show-trailer");
      audio.hidden = false;
      onStart();
    }
    if (playing && [1, 2, 3].includes(state)) {
      clearTimeout(deadline);
      if (state === 3) deadline = setTimeout(finish, 10000);
    }
  });

  function mount() {
    if (!active() || !enabled || blocked || player) return;
    const params = new URLSearchParams({
      enablejsapi: "1",
      origin: location.origin,
      playsinline: "1",
      mute: "1",
      autoplay: "0",
      rel: "0",
      hl: language,
    });
    const frame = document.createElement("iframe");
    frame.title = tr("Bande-annonce de ", "Trailer for ") + filmTitle(film);
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = host + "/embed/" + film.trailer + "?" + params;
    frame.onerror = () => {
      if (player === frame) finish();
    };
    player = frame;
    sound(true);
    holder.append(frame);
    // Protocole du lecteur intégré. L'initialisation s'arrête dès onReady.
    handshake = setInterval(() => send("listening"), 200);
    deadline = setTimeout(finish, 10000);
  }
  function select(next) {
    clear();
    film = next;
    if (
      !active() ||
      !enabled ||
      blocked ||
      !/^[\w-]{11}$/.test(film?.trailer || "")
    )
      return;
    // Ne pas charger le lecteur si l'on ne fait que passer sur un film.
    prepare = setTimeout(mount, 1400);
    start = setTimeout(() => {
      if (!player || !active()) return;
      player.dataset.start = "true";
      if (player.dataset.ready) command("playVideo");
    }, 3000);
  }
  function update() {
    const reason =
      location.protocol === "file:" || !navigator.onLine
        ? tr("Disponible sur le site en ligne", "Available on the live site")
        : saveData.matches || lightConnection()
          ? tr(
              "Connexion limitée ou économie de données",
              "Limited connection or data saver",
            )
          : "";
    const wasBlocked = blocked;
    blocked = !!reason;
    toggle.disabled = blocked;
    toggle.setAttribute("aria-pressed", enabled && !blocked);
    toggle.title =
      reason ||
      (enabled
        ? tr("Désactiver les bandes-annonces", "Turn off trailers")
        : tr("Activer les bandes-annonces", "Turn on trailers"));
    toggle.setAttribute("aria-label", reason ? name + " · " + reason : name);
    if (blocked || !enabled) finish();
    else if (film && wasBlocked) select(film);
  }
  toggle.onclick = () => {
    enabled = !enabled;
    save("trailers", enabled);
    update();
    if (enabled) select(film);
  };
  bind(motion, "change", () => {
    if (motion.matches) {
      enabled = false;
      update();
    }
  });
  bind(window, "offline", update);
  bind(window, "online", update);
  bind(saveData, "change", update);
  if (navigator.connection?.addEventListener)
    bind(navigator.connection, "change", update);
  update();
  return {
    select,
    clear,
    get playing() {
      return playing;
    },
  };
}

function openScreen(list, initial) {
  if ($("screen")) return;
  const panel = document.createElement("dialog");
  panel.id = "screen";
  panel.setAttribute("aria-label", tr("Mode immersion", "Immersive mode"));
  const previous = tr("Film précédent", "Previous movie"),
    next = tr("Film suivant", "Next movie");
  const total = list.length,
    many = total > 1;
  const format = (n) => String(n).padStart(2, "0");
  panel.innerHTML = `
    <div class="screen-photo" aria-hidden="true"></div>
    <div class="screen-bar">
      <span class="screen-mark"><img src="assets/logo.svg?v=iris" alt=""><span>${tr("Immersion", "Immersive mode")}</span></span>
      <button id="screenTrailers" class="pill" aria-pressed="false">${icon("clapperboard")}<span>${tr("Bandes-annonces", "Trailers")}</span><i aria-hidden="true"></i></button>
      <button id="screenSound" hidden class="round" aria-label="${tr("Activer le son", "Unmute")}"></button>
      <span class="screen-count"><b></b> / ${format(total)}</span>
      <button id="exitScreen" class="round" aria-label="${tr("Quitter le mode immersion", "Exit immersive mode")}" autofocus>${icon("x")}</button>
    </div>
    <div class="screen-film"></div>
    <div class="screen-copy">
      <div id="nowShowing" aria-live="polite" aria-atomic="true">
        <p class="screen-meta"></p>
        <h2 id="screenTitle"></h2>
        <p class="screen-credit"></p>
      </div>
      <div class="screen-actions">
        <button id="screenDetails" class="pill primary">${icon("info")}${tr("Voir la fiche", "View details")}</button>
        <button id="screenAuto" class="pill" aria-pressed="false" ${many ? "" : "hidden"}>${icon("play")}${tr("Défilement auto", "Auto advance")}</button>
      </div>
    </div>
    <div class="screen-deck" ${many ? "" : "hidden"}>
      <button id="screenPrev" class="round" aria-label="${previous}" aria-keyshortcuts="ArrowLeft">${icon("chevron-left")}</button>
      <div class="screen-strip"></div>
      <button id="screenNext" class="round" aria-label="${next}" aria-keyshortcuts="ArrowRight">${icon("chevron-right")}</button>
    </div>
    <div class="screen-progress" aria-hidden="true"></div>`;
  document.body.append(panel);
  const life = new AbortController();
  const bind = (target, event, fn) =>
    target.addEventListener(event, fn, { signal: life.signal });
  const wall = panel.querySelector(".screen-photo");
  const strip = panel.querySelector(".screen-strip");
  let index = initial,
    auto = false,
    clock,
    token = 0,
    warm,
    frame,
    touch;
  const root = document.documentElement;
  const ownFullscreen =
    !document.fullscreenElement &&
    document.fullscreenEnabled &&
    typeof root.requestFullscreen === "function";
  panel.showModal();
  // Un dialogue plein cadre reste utilisable sur les navigateurs sans Fullscreen API.
  if (ownFullscreen) {
    bind(document, "fullscreenchange", () => {
      if (!document.fullscreenElement && panel.open) panel.close();
    });
    root
      .requestFullscreen()
      .then(() => {
        if (!panel.open && document.fullscreenElement === root)
          document.exitFullscreen().catch(() => {});
      })
      .catch(() => {});
  }
  scheduleSlides();
  const wrap = (n) => (n + total) % total;
  const previews = screenTrailers(
    panel,
    bind,
    () => clearTimeout(clock),
    (ended) => {
      if (ended && auto && many) show(index + 1);
      else schedule();
    },
  );
  function schedule() {
    clearTimeout(clock);
    clearTimeout(warm);
    if (!panel.open || document.hidden || dialog.open || !many) return;
    if (auto && !previews.playing)
      clock = setTimeout(() => show(index + 1), slideInterval);
    if (!lightConnection())
      warm = setTimeout(() => {
        if (!panel.open || document.hidden || dialog.open || lightConnection())
          return;
        loadVisual(hdBackground(list[wrap(index + 1)].id));
      }, 100);
  }
  function backdropFor(f) {
    const version = token;
    const hd = hdBackground(f.id);
    const low = landscapeURL(f.id, true);
    const latest = () => version === token && panel.open;
    const previous = wall.firstChild;
    function paint(img) {
      if (!latest() || !img) return;
      if (wall.firstChild?.src === img.src) return;
      const entering = previous && previous === wall.firstChild;
      const copy = img.cloneNode();
      copy.alt = "";
      wall.replaceChildren(copy);
      if (!motion.matches && entering)
        copy.animate([{ opacity: 0.2 }, { opacity: 1 }], {
          duration: 250,
          easing: "ease-out",
        });
    }
    presentBackdrop(f, latest, paint, () => {
      loadVisual(posterURL(f, 320)).ready.then(paint);
    });
    // Ne pas conserver le décor du film précédent en cas de panne réseau.
    if (previous && previous.src !== low && previous.src !== hd)
      setTimeout(() => {
        if (latest() && wall.firstChild === previous) previous.remove();
      }, 380);
  }
  function show(n) {
    index = wrap(n);
    const f = list[index];
    previews.select(f);
    const title = filmTitle(f);
    panel.querySelector(".screen-count b").textContent = format(index + 1);
    panel.querySelector(".screen-progress").style.transform =
      "scaleX(" + (index + 1) / total + ")";
    $("screenTitle").textContent = title;
    $("screenTitle").classList.toggle("long", title.length > 30);
    panel.querySelector(".screen-meta").textContent = [
      f.rating == null ? "" : "★ " + rating(f),
      description(f),
    ]
      .filter(Boolean)
      .join("   ·   ");
    panel.querySelector(".screen-credit").textContent = f.director
      ? tr("Un film de ", "Directed by ") + f.director
      : countries(f).join(" · ");
    // Cinq vignettes au maximum. Conserver les nœuds communs entre deux positions.
    const count = Math.min(total, 5);
    const focusStrip = strip.contains(document.activeElement);
    const targets = Array.from({ length: count }, (_, i) =>
      wrap(index + i - Math.floor(count / 2)),
    );
    for (const button of Array.from(strip.children))
      if (!targets.includes(+button.dataset.pos)) button.remove();
    for (const [place, pos] of targets.entries()) {
      let button = strip.querySelector(`[data-pos="${pos}"]`);
      if (!button) {
        button = document.createElement("button");
        button.dataset.pos = pos;
        button.setAttribute("aria-label", filmTitle(list[pos]));
        button.innerHTML = poster(list[pos], false, false, 70);
      }
      button.tabIndex = pos === index ? 0 : -1;
      button.setAttribute("aria-current", String(pos === index));
      button.classList.toggle(
        "edge",
        Math.abs(place - Math.floor(count / 2)) > 1,
      );
      if (strip.children[place] !== button)
        strip.insertBefore(button, strip.children[place] || null);
    }
    if (focusStrip)
      strip
        .querySelector('[aria-current="true"]')
        ?.focus({ preventScroll: true });
    if (!motion.matches) {
      const copy = $("nowShowing");
      copy.getAnimations().forEach((a) => a.cancel());
      copy.animate(
        [
          { opacity: 0.55, transform: "translateY(5px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 175 },
      );
    }
    cancelAnimationFrame(frame);
    token++;
    frame = requestAnimationFrame(() => backdropFor(f));
    schedule();
  }
  function setAuto(value) {
    auto = value;
    $("screenAuto").setAttribute("aria-pressed", String(auto));
    $("screenAuto").innerHTML =
      icon(auto ? "pause" : "play") +
      (auto ? "Pause" : tr("Défilement auto", "Auto advance"));
    $("nowShowing").setAttribute("aria-live", auto ? "off" : "polite");
    schedule();
  }
  function move(n) {
    if (!many) return;
    if (auto) setAuto(false);
    show(n);
  }
  $("exitScreen").onclick = () => panel.close();
  $("screenNext").onclick = () => move(index + 1);
  $("screenPrev").onclick = () => move(index - 1);
  $("screenAuto").onclick = () => setAuto(!auto);
  $("screenDetails").onclick = () => {
    setAuto(false);
    previews.clear();
    detail(list[index], null, list);
    schedule();
  };
  strip.onclick = (e) => {
    const choice = e.target.closest("[data-pos]");
    if (!choice) return;
    if (+choice.dataset.pos === index) $("screenDetails").click();
    else move(+choice.dataset.pos);
  };
  bind(panel, "keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const actions = {
      ArrowLeft: index - 1,
      ArrowRight: index + 1,
      Home: 0,
      End: total - 1,
    };
    if (Object.hasOwn(actions, e.key)) {
      e.preventDefault();
      move(actions[e.key]);
    }
  });
  bind(panel, "touchstart", (e) => {
    const start = e.touches[0];
    touch =
      e.touches.length === 1 &&
      start.clientX > 24 &&
      start.clientX < innerWidth - 24 &&
      (window.visualViewport?.scale || 1) <= 1.01
        ? start
        : null;
  });
  bind(panel, "touchcancel", () => (touch = null));
  bind(panel, "touchend", (e) => {
    if (!touch || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - touch.clientX,
      dy = e.changedTouches[0].clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.65)
      move(index + (dx < 0 ? 1 : -1));
  });
  bind(dialog, "close", () => {
    const id = dialog.querySelector(".sheet")?.dataset.film;
    const position = id ? list.findIndex((f) => f.id === id) : -1;
    if (position >= 0 && position !== index) show(position);
    else resume();
  });
  function resume() {
    previews.select(list[index]);
    schedule();
  }
  bind(document, "visibilitychange", resume);
  bind(window, "pagehide", previews.clear);
  bind(window, "pageshow", (e) => {
    if (e.persisted) resume();
  });
  bind(motion, "change", () => setAuto(false));
  panel.addEventListener(
    "close",
    () => {
      life.abort();
      previews.clear();
      clearTimeout(clock);
      clearTimeout(warm);
      cancelAnimationFrame(frame);
      if (ownFullscreen && document.fullscreenElement === root)
        document.exitFullscreen().catch(() => {});
      panel.remove();
      if (!dialog.open && !$("catalogue").hidden)
        $("immersive").focus({ preventScroll: true });
      scheduleSlides();
    },
    { once: true },
  );
  show(index);
}
