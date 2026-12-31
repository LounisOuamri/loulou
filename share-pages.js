"use strict";

// Les robots de partage lisent le HTML avant l'exécution du catalogue.
function sharePage(film) {
  const { id, title, year, director, cast } = film;
  if (!/^(tt\d{7,10}|bond|dz-[a-z0-9]+(?:-[a-z0-9]+)*)$/.test(id))
    throw Error("Identifiant de film invalide.");
  const escape = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const root = "https://lounisouamri.github.io/loulou/";
  const path = "film/" + id + ".html";
  const heading = escape(
    year
      ? title + " (" + year + ")"
      : id === "bond"
        ? title + " · James Bond"
        : title,
  );
  const caption = escape(
    [film.titleEn !== title && film.titleEn, director, cast]
      .filter(Boolean)
      .join(" · ") || "Lounis Film Vault",
  );
  const image = escape(
    film.still ||
      (id === "bond"
        ? root + "assets/app-512.png"
        : "https://images.metahub.space/poster/medium/" + id + "/img.jpg"),
  );
  const content = `<!doctype html>
<html lang="fr">
<meta charset="utf-8">
<title>${heading} · Lounis Film Vault</title>
<meta property="og:title" content="${heading}">
<meta property="og:type" content="${film.type === "series" ? "video.tv_show" : film.type ? "website" : "video.movie"}">
<meta property="og:url" content="${root}${path}">
<meta property="og:site_name" content="Lounis Film Vault">
<meta property="og:description" content="${caption}">
<meta property="og:image" content="${image}">
<meta property="og:image:alt" content="${heading}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${image}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#09090e">
<script>location.replace("../?lang="+(new URLSearchParams(location.search).get("lang")==="en"?"en":"fr")+"#film/${id}")</script>
<body style="background:#09090e;color:#f2cc78;font:1.2rem system-ui;text-align:center;padding:15vh 1rem">
<a style="color:inherit" href="../#film/${id}">${heading} · Lounis Film Vault</a>
</body>
</html>
`;
  return { path, content };
}

// Génération hors ligne après une modification manuelle de data/films.js.
if (typeof module !== "undefined" && require.main === module) {
  const fs = require("node:fs");
  const path = require("node:path");
  const source = fs.readFileSync(path.join(__dirname, "data/films.js"), "utf8");
  const rows = JSON.parse(
    source.slice(source.indexOf("["), source.lastIndexOf("]") + 1),
  );
  fs.mkdirSync(path.join(__dirname, "film"), { recursive: true });
  for (const row of rows) {
    const page = sharePage(row);
    const file = path.join(__dirname, page.path);
    if (process.argv.includes("--check")) {
      if (
        fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n") !== page.content
      )
        throw Error("Aperçu à actualiser pour " + row.id);
    } else fs.writeFileSync(file, page.content);
  }
  console.log(rows.length + " aperçus");
}
