import console from "node:console";
import { URL } from "node:url";
import { build } from "vite";
import { fileURLToPath } from "node:url";
import { mkdir, writeFile, readFile } from "node:fs/promises";

const here = fileURLToPath(new URL(".", import.meta.url));
const version = JSON.parse(
  await readFile(new URL("../package.json", import.meta.url), "utf8"),
).version;
const [worker] = await build({
  root: here,
  configFile: false,
  publicDir: false,
  build: {
    lib: {
      entry: here + "voyage.worker.ts",
      formats: ["iife"],
      name: "Voyage",
    },
    write: false,
    target: "es2022",
  },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
const workerCode = worker.output.find((a) => a.type === "chunk").code;
for (const channel of ["atelier", "public"]) {
  const dest = new URL("../build/" + channel + "/", import.meta.url);
  const [bundle] = await build({
    root: here,
    configFile: false,
    resolve: {
      alias:
        channel === "public"
          ? [{ find: /^\.\/example$/, replacement: here + "publicExample.ts" }]
          : [],
    },
    publicDir: false,
    build: {
      lib: { entry: here + "App.tsx", formats: ["iife"], name: "Sillage" },
      write: false,
      target: "es2022",
    },
    define: {
      __SILLAGE_WORKER__: JSON.stringify(workerCode),
      "process.env.NODE_ENV": JSON.stringify("production"),
    },
  });
  const js = bundle.output.find((a) => a.type === "chunk").code;
  const css = bundle.output.find((a) => a.fileName.endsWith(".css")).source;
  const html = `<!doctype html>
<html lang="fr" data-channel="${channel}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; worker-src blob:; connect-src http: https:; base-uri 'none'; form-action 'none'">
<title>Sillage ${version} · Atelier narratif</title>
<style>${css}</style></head>
<body><div id="app">Ouverture de l’atelier…</div>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
  await mkdir(dest, { recursive: true });
  const url = new URL("Sillage.html", dest);
  await writeFile(url, html);
  console.log(fileURLToPath(url));
  if (channel === "public") {
    const desktop = new URL("../desktop-dist/", import.meta.url);
    await mkdir(desktop, { recursive: true });
    const page = html
      .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, "")
      .replace(
        /<style>[\s\S]*?<\/style>/,
        '<link rel="stylesheet" href="style.css">',
      )
      .replace(/<script>[\s\S]*<\/script>/, '<script src="app.js"></script>');
    await Promise.all(
      [
        ["index.html", page],
        ["style.css", css],
        ["app.js", js],
      ].map(([name, value]) => writeFile(new URL(name, desktop), value)),
    );
  }
}
