import console from "node:console";
import { URL } from "node:url";
import { build } from "vite";
import { fileURLToPath } from "node:url";
import { mkdir, writeFile } from "node:fs/promises";

const here = fileURLToPath(new URL(".", import.meta.url));
const dest = new URL("../build/atelier/", import.meta.url);
const [bundle] = await build({
  root: here,
  configFile: false,
  publicDir: false,
  build: {
    lib: { entry: here + "App.tsx", formats: ["iife"], name: "Sillage" },
    write: false,
    target: "es2022",
  },
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
});
const js = bundle.output.find((a) => a.type === "chunk").code;
const css = bundle.output.find((a) => a.fileName.endsWith(".css")).source;
const html = `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src http: https:; base-uri 'none'; form-action 'none'">
<title>Sillage 0.13.0 · Atelier narratif</title>
<style>${css}</style></head>
<body><div id="app">Ouverture de l’atelier…</div>
<script>${js.replace(/<\/script/gi, "<\\/script")}</script></body></html>`;
await mkdir(dest, { recursive: true });
const url = new URL("Sillage.html", dest);
await writeFile(url, html);
console.log(fileURLToPath(url));
