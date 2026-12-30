"use strict";

// Carte autonome, dessinée sur l’appareil. Aucune image distante à exporter.
const storyStyles = {
  premiere: ["#f5ce85", "#fff8ed", "#e1d3bf", "#f9d49352"],
  neon: ["#5cf1ff", "#fff4ff", "#ded3fb", "#73e5ff66"],
  retro: ["#b83226", "#242230", "#584334", "#362f2f99"],
};
function drawStory(design, list, year, points, total) {
  const [gold, white, muted, hairline] = storyStyles[design];
  const neon = design === "neon",
    retro = design === "retro";
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext("2d");
  const gradient = (from, to, ...colors) => {
    const g = ctx.createLinearGradient(0, from, 0, to);
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
    return g;
  };
  const text = (
    title,
    x,
    y,
    size,
    weight = 700,
    fill = white,
    align = "center",
    width = 930,
  ) => {
    ctx.font = `${weight} ${size}px Montserrat, sans-serif`;
    ctx.fillStyle = fill;
    ctx.textAlign = align;
    ctx.fillText(title, x, y, width);
  };
  function rule(x, y, w) {
    ctx.fillStyle = hairline;
    ctx.fillRect(x, y, w, 2);
  }
  if (design === "premiere") {
    ctx.fillStyle = gradient(
      0,
      1920,
      "#120f18",
      "#231920",
      "#0b0a11",
      "#07070e",
    );
    ctx.fillRect(0, 0, 1080, 1920);
    // Faisceaux et poussières de projection.
    for (const x of [-90, 1170]) {
      const g = ctx.createRadialGradient(x, 20, 0, x, 20, 1380);
      g.addColorStop(0, "#ffd395bd");
      g.addColorStop(0.22, "#ffbd6048");
      g.addColorStop(1, "#f09c4200");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1080, 1920);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x === -90 ? 1010 : 70, 1210);
      ctx.lineTo(x === -90 ? 1540 : -460, 990);
      ctx.closePath();
      ctx.globalAlpha = 0.32;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    const glow = ctx.createRadialGradient(540, 661, 28, 540, 661, 531);
    glow.addColorStop(0, "#f4aa4744");
    glow.addColorStop(1, "#fe9c3d00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 1500);
    for (let i = 0; i < 630; i++) {
      const x = (i * 711.3) % 1080,
        y = (i * i * 113.77) % 1630;
      ctx.fillStyle = i % 6 === 0 ? "#ffe2ab70" : "#ffe2ab34";
      ctx.beginPath();
      ctx.arc(x, y, 0.8 + (i % 5) * 0.45, 0, 2 * Math.PI);
      ctx.fill();
    }
    // Cadre perforé de pellicule.
    for (const x of [21, 1040]) {
      ctx.fillStyle = "#f8ddab2b";
      for (let y = 8; y < 1810; y += 51) {
        ctx.beginPath();
        ctx.roundRect(x, y, 19, 30, 5);
        ctx.fill();
      }
    }
    // Fauteuils en contre-jour, rangée par rangée.
    for (let row = 0; row < 5; row++) {
      const width = 78 + row * 32;
      for (let i = -1; i < 1080 / width + 1; i++) {
        const x = i * width + (row % 2) * (width / 2),
          y = 1682 + row * 41 + row * row * 6 + ((x - 540) / 540) ** 2 * 24;
        ctx.beginPath();
        ctx.roundRect(x, y, width - 4, 250, [width * 0.31, width * 0.31, 0, 0]);
        ctx.fillStyle = gradient(y, y + 80, "#663927", "#291a1d", "#08080c");
        ctx.fill();
        ctx.strokeStyle = gradient(y, y + 50, "#e0a2559e", "#1a1111");
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
  } else if (neon) {
    ctx.fillStyle = gradient(
      0,
      1920,
      "#040521",
      "#351968",
      "#0a0a29",
      "#11082e",
    );
    ctx.fillRect(0, 0, 1080, 1920);
    for (const [x, y, color] of [
      [40, 420, "#ea1bff77"],
      [1070, 1050, "#1568ffbd"],
    ]) {
      const light = ctx.createRadialGradient(x, y, 12, x, y, 730);
      light.addColorStop(0, color);
      light.addColorStop(1, "#17055700");
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 1080, 1920);
    }
    ctx.save();
    ctx.strokeStyle = "#f06cfe85";
    ctx.lineWidth = 2;
    for (let x = -1250; x < 2400; x += 126) {
      ctx.beginPath();
      ctx.moveTo(540 + (x - 540) * 0.145, 1680);
      ctx.lineTo(x, 1920);
      ctx.stroke();
    }
    for (let i = 0; i <= 8; i++) {
      const y = 1680 + i * i * 4;
      ctx.fillStyle = "#ff98fc8c";
      ctx.fillRect(0, y, 1080, 2);
    }
    ctx.shadowColor = "#fc11f2";
    ctx.shadowBlur = 38;
    ctx.fillStyle = "#ee62ff";
    ctx.fillRect(0, 1678, 1080, 5);
    ctx.lineWidth = 5;
    for (const x of [30, 1048]) {
      ctx.strokeStyle = gradient(65, 1660, "#3dbaff", "#ff6ae4", "#58dcff");
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 1670);
      ctx.stroke();
    }
    for (let i = 0; i < 200; i++) {
      ctx.fillStyle = "#f3f0ff9c";
      ctx.fillRect(
        (i * 393.79) % 1080,
        (i * i * 173.3) % 1620,
        (i % 3) + 1,
        (i % 3) + 1,
      );
    }
    ctx.restore();
  } else {
    ctx.fillStyle = "#b83226";
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = "#fff0cd";
    ctx.fillRect(42, 42, 996, 1836);
    ctx.fillStyle = "#c73c2c";
    for (let i = 0; i < 18; i++) {
      for (const y of [96, 1792]) {
        ctx.save();
        ctx.translate(94 + i * 52, y);
        ctx.transform(1, 0, -0.55, 1, 0, 0);
        ctx.fillRect(0, 0, 26, 48);
        ctx.restore();
      }
    }
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(70, 177, 940, 1570);
    ctx.fillStyle = "#64331313";
    for (let i = 0; i < 17000; i++)
      ctx.fillRect(
        42 + ((i * 71.739) % 996),
        42 + ((i * i * 3.717) % 1836),
        2,
        2,
      );
    for (const x of [35, 1045]) {
      ctx.fillStyle = "#b83226";
      ctx.beginPath();
      ctx.arc(x, 1134, 52, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.setLineDash([24, 16]);
    ctx.strokeStyle = "#63231d9e";
    ctx.beginPath();
    ctx.moveTo(90, 1134);
    ctx.lineTo(990, 1134);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = white;
    for (let x = 135; x < 939; x += 15) ctx.fillRect(x, 1660, 3 + (x % 10), 48);
  }
  // Marque et titre.
  ctx.save();
  ctx.translate(316, 252);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(2, -10);
    ctx.lineTo(2, -29);
    ctx.arc(0, 0, 29, -1.5, -0.63);
    ctx.lineTo(10, -4);
    ctx.closePath();
    ctx.fillStyle = gold;
    ctx.fill();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();
  text("Lounis Film Vault", 561, 266, 43, 800);
  if (retro) {
    text("CINÉ REPLAY", 540, 430, 121, 900, gold);
  } else {
    ctx.save();
    if (neon) {
      ctx.shadowColor = "#ff37de";
      ctx.shadowBlur = 26;
    }
    text("Ciné", 494, 432, 144, 800, white, "right");
    ctx.font = "italic 152px Georgia,serif";
    ctx.textAlign = "left";
    ctx.fillStyle = neon ? "#ff7dda" : gold;
    ctx.fillText("Replay", 505, 432);
    ctx.restore();
  }
  text(
    tr("QUIZ CINÉMA", "MOVIE QUIZ") + (year ? " · " + year : ""),
    540,
    520,
    36,
    750,
    gold,
  );
  rule(118, 509, 145);
  rule(817, 509, 145);
  const score = points + "/" + total;
  ctx.save();
  if (neon) {
    ctx.shadowColor = "#2ac9ff";
    ctx.shadowBlur = 55;
  }
  text(
    score,
    540,
    937,
    270,
    820,
    retro
      ? gold
      : neon
        ? gradient(720, 950, "#ffffff", "#65edff", "#cc77ff")
        : gradient(745, 948, "#fff3c9", "#fbd186", "#d09341"),
    "center",
    843,
  );
  ctx.restore();
  const gap = Math.min(88, 850 / total);
  for (let i = 0; i < total; i++) {
    const x = 540 + (i - (total - 1) / 2) * gap;
    ctx.beginPath();
    for (let j = 0; j < 10; j++) {
      const a = (j / 5 - 0.5) * Math.PI,
        r = (j % 2 ? 0.48 : 1) * Math.min(gap * 0.38, 32);
      ctx.lineTo(x + Math.cos(a) * r, 1040 + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = gold;
    ctx.strokeStyle = gold;
    ctx.lineWidth = 3;
    if (i < points) ctx.fill();
    else ctx.stroke();
  }
  if (!retro) rule(108, 1134, 864);
  text(
    tr("LA COLLECTION DE LOUNIS", "LOUNIS’S COLLECTION"),
    540,
    1220,
    32,
    700,
    muted,
  );
  const minutes = list.reduce((sum, f) => sum + (f.minutes || 0), 0);
  const rated = list.filter((f) => f.rating != null);
  const avg = rated.length
    ? rating({ rating: rated.reduce((s, f) => s + f.rating, 0) / rated.length })
    : "—";
  const items = [
    [
      list.length,
      list.length === 1 ? tr("film", "film") : tr("films", "films"),
    ],
    [minutes ? duration(minutes) : "—", tr("durée cumulée", "total runtime")],
    [avg, tr("note sur 10", "rating out of 10")],
  ];
  items.forEach(([n, label], i) => {
    const x = 212 + i * 328;
    text(n, x, 1333, 63, 780, white, "center", 306);
    text(label, x, 1386, 31, 550, muted, "center", 295);
  });
  rule(108, 1440, 864);
  text(tr("À toi de jouer !", "Your turn!"), 540, 1546, 80, 800, gold);
  text("lounisouamri.github.io/loulou", 540, 1620, 34, 600, white);
  return canvas;
}

function openStory(list, year, points, total) {
  if ($("storyDialog") || !total) return;
  const preview = document.createElement("dialog");
  preview.id = "storyDialog";
  preview.setAttribute("aria-labelledby", "storyTitle");
  preview.innerHTML = `<form method="dialog"><button class="round glass" aria-label="${tr("Fermer", "Close")}">${icon("x")}</button></form>
  <h2 id="storyTitle">${tr("Story Instagram", "Instagram story")}</h2>
  <label id="playerLabel" for="storyName">${tr("Ton prénom ou pseudo", "Your name or nickname")}
    <input id="storyName" maxlength="30" dir="auto" placeholder="${tr("Ex. Sam", "e.g. Sam")}" autocomplete="off" enterkeyhint="done" spellcheck="false" required></label>
  <div id="storyThemes" role="group" aria-label="${tr("Style de la carte", "Card design")}">
    <button data-design="premiere" aria-pressed="true">${tr("Première", "Premiere")}</button>
    <button data-design="neon" aria-pressed="false">${tr("Néon", "Neon")}</button>
    <button data-design="retro" aria-pressed="false">${tr("Ticket rétro", "Retro ticket")}</button>
  </div>
  <div class="story-frame"><canvas role="img" width="1080" height="1920"></canvas></div>
  <p id="storyStatus" role="status"></p>
  <div class="story-buttons">
    <button id="sendStory" class="pill primary" hidden>${icon("share-2")}${tr("Partager", "Share")}</button>
    <a id="saveStory" class="pill glass" aria-disabled="true">${tr("Télécharger", "Download")} ↓</a>
  </div>`;
  document.body.append(preview);
  const field = $("storyName"),
    status = $("storyStatus"),
    send = $("sendStory"),
    save = $("saveStory");
  const canvas = preview.querySelector("canvas"),
    ctx = canvas.getContext("2d");
  const fallback = tr(
    "Télécharge ta carte, puis ajoute-la à ta story Instagram.",
    "Save the card and add it to your Instagram story.",
  );
  let design = "premiere",
    base,
    revision = 0,
    delay,
    url;
  function release() {
    clearTimeout(delay);
    if (url) URL.revokeObjectURL(url);
    url = null;
    send.disabled = true;
    send.onclick = null;
    save.removeAttribute("href");
    save.setAttribute("aria-disabled", "true");
  }
  preview.onclose = () => {
    release();
    field.value = "";
    preview.remove();
  };
  function prepare(blob, version) {
    if (!preview.open || version !== revision) return;
    if (!blob) {
      status.textContent = tr(
        "Création impossible. Choisis un autre style.",
        "Cannot create the image. Try another style.",
      );
      return;
    }
    const name = `Film-Vault-Quiz-${design}${year ? "-" + year : ""}-${language}.png`;
    url = URL.createObjectURL(blob);
    save.href = url;
    save.download = name;
    save.setAttribute("aria-disabled", "false");
    status.textContent = fallback;
    if (!navigator.share || !navigator.canShare || typeof File === "undefined")
      return;
    const payload = { files: [new File([blob], name, { type: "image/png" })] };
    try {
      if (!navigator.canShare(payload)) return;
    } catch {
      return;
    }
    status.textContent = tr(
      "Choisis Instagram si l’application est proposée.",
      "Choose Instagram if available.",
    );
    send.hidden = false;
    send.disabled = false;
    send.onclick = async () => {
      send.disabled = true;
      try {
        await navigator.share(payload);
      } catch (e) {
        if (e.name !== "AbortError" && revision === version)
          status.textContent = fallback;
      } finally {
        if (revision === version) send.disabled = false;
      }
    };
  }
  // L’aperçu change à chaque frappe. Encoder seulement la dernière version.
  function update() {
    if (!preview.open) return;
    const version = ++revision;
    release();
    if (!base) base = drawStory(design, list, year, points, total);
    const player = field.value.trim().replace(/\s+/g, " ");
    const label = player || tr("Ton prénom", "Your name");
    ctx.drawImage(base, 0, 0);
    ctx.textAlign = "center";
    ctx.fillStyle = storyStyles[design][1];
    ctx.font = "800 100px Montserrat, sans-serif";
    const size = Math.max(
      44,
      Math.floor(Math.min(100, 85400 / ctx.measureText(label).width)),
    );
    ctx.font = `800 ${size}px Montserrat, sans-serif`;
    ctx.fillText(label, 540, 637 + size * 0.32, 865);
    canvas.setAttribute(
      "aria-label",
      `${label} · ${points}/${total} · Ciné Replay`,
    );
    if (!player) {
      status.textContent = tr(
        "Saisis un nom pour créer ta carte. Il reste sur cet appareil.",
        "Enter a name to create your card. It stays on this device.",
      );
      return;
    }
    status.textContent = tr("Préparation de l’image…", "Preparing the image…");
    delay = setTimeout(
      () => canvas.toBlob((blob) => prepare(blob, version), "image/png"),
      150,
    );
  }
  field.oninput = update;
  field.onkeydown = (e) => {
    if (e.key === "Enter" && !e.isComposing) field.blur();
  };
  $("storyThemes").onclick = (e) => {
    const button = e.target.closest("[data-design]");
    if (!button || design === button.dataset.design) return;
    design = button.dataset.design;
    for (const el of $("storyThemes").children)
      el.setAttribute("aria-pressed", el === button);
    base = null;
    update();
  };
  preview.showModal();
  update();
  if (document.fonts && !document.fonts.check("800 100px Montserrat")) {
    document.fonts.ready.then(() => {
      base = null;
      update();
    });
  }
}
