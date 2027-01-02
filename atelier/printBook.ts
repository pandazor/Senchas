import type { Snapshot, Section } from "./pressModel";
import type { Manuscript } from "./manuscriptModel";
import { leaf } from "./manuscriptModel";
import { ancestors, outline, lines, sequence } from "./manuscriptCore";
import { archive, wordBlocks, styled, xml } from "./publication";
import { uid } from "./continuity";

export function freeze(m: Manuscript, only = false): Snapshot {
  const x = m.press,
    pages = outline(m);
  const keep = new Set<string>();
  for (const p of pages)
    if (leaf(p) && p.text.trim() && (!only || p.status === "Validée")) {
      keep.add(p.id);
      for (const a of ancestors(m, p)) keep.add(a.id);
    }
  return {
    id: uid(),
    time: Date.now(),
    meta: { ...x.meta },
    layout: structuredClone(
      x.layout.map((i) => (i.enabled ? i : { ...i, text: "", image: "" })),
    ),
    sections: pages
      .filter((p) => keep.has(p.id))
      .map((p) => ({
        id: p.id,
        tome: [...ancestors(m, p), p].find((a) => a.kind === "Tome")?.id || "",
        kind: p.kind,
        title: p.kind === "Scène" ? "" : p.title,
        text: leaf(p) ? p.text : "",
      })),
  };
}
export function compare(before: Snapshot, after: Snapshot) {
  const changed: string[] = [];
  const other = new Map(after.sections.map((s, i) => [s.id, { s, i }]));
  for (const [i, s] of before.sections.entries()) {
    const now = other.get(s.id);
    const key = s.title || "Scène " + (i + 1);
    if (!now) changed.push("Retiré · " + key);
    else if (JSON.stringify(s) !== JSON.stringify(now.s))
      changed.push("Modifié · " + key);
    else if (now.i !== i) changed.push("Déplacé · " + key);
    other.delete(s.id);
  }
  other.forEach(({ s, i }) =>
    changed.push("Ajouté · " + (s.title || "Scène " + (i + 1))),
  );
  if (JSON.stringify(before.layout) !== JSON.stringify(after.layout))
    changed.push("Composition du livre");
  if (JSON.stringify(before.meta) !== JSON.stringify(after.meta))
    changed.push("Informations éditoriales");
  return changed;
}
export function preflight(m: Manuscript) {
  const seq = sequence(m),
    x = m.press,
    checks: string[] = [];
  const count = (phrase: string, n: number) => {
    if (n) checks.push(n + " " + phrase);
  };
  count("scène(s) sans texte", seq.filter((p) => !p.text.trim()).length);
  count("scène(s) à valider", seq.filter((p) => p.status !== "Validée").length);
  count(
    "proposition(s) en attente, exclues de l’export",
    seq.filter((p) => p.draft).length +
      m.edition.drafts.filter((d) => d.decision === "En attente").length +
      m.studio.edits.length,
  );
  count(
    "travail(s) en attente",
    m.pending.length +
      m.studio.jobs.length +
      m.edition.queue.length +
      x.queue.length,
  );
  if (!x.meta.title.trim()) checks.push("Titre à renseigner");
  if (!x.meta.author.trim()) checks.push("Auteur à renseigner");
  if (!x.layout.some((i) => i.name === "Chapitres" && i.enabled))
    checks.push("Chapitres désactivés");
  const phrases = [
    ...seq.flatMap((p) => [p.notes, ...lines(p.hidden)]),
    ...m.studio.entries
      .filter((e) => e.status === "Secret d’auteur")
      .map((e) => e.detail),
  ]
    .map((s) => s.trim())
    .filter((s) => s.length >= 8);
  const publicText = [
    ...seq.map((p) => p.text),
    ...x.layout.filter((i) => i.enabled).map((i) => i.text),
  ].join("\n");
  count(
    "passage(s) à contrôler, texte identique à une note ou un secret",
    phrases.filter((t) => publicText.includes(t)).length,
  );
  return checks;
}
type Block = {
  level: number;
  text: string;
  id?: string;
  image?: string;
  link?: string;
};
export function prepareVolume(s: Snapshot, tome = "") {
  const a = s.meta,
    vol = s.sections.find((p) => p.id === tome);
  const title = [a.title || "Sans titre", vol?.title]
    .filter(Boolean)
    .join(" · ");
  const body = s.sections.filter((q) => !tome || q.tome === tome);
  const blocks: Block[] = [],
    nav: Block[] = [];
  const enabled = (key: string) =>
    s.layout.some((i) => i.name === key && i.enabled);
  const slot = (p: Section) =>
    p.kind === "Prologue" || p.kind === "Épilogue" ? p.kind : "Chapitres";
  const heading = (name: string) => {
    const entry = { level: 2, text: name, id: "h" + blocks.length };
    blocks.push(entry);
    nav.push(entry);
  };
  const paras = (text: string) =>
    lines(text).forEach((t) => blocks.push({ text: t, level: 0 }));
  let toc = -1;
  for (const item of s.layout) {
    if (!item.enabled) continue;
    switch (item.name) {
      case "Couverture":
        blocks.push({ level: 1, text: title, image: item.image || undefined });
        if (!item.image)
          paras([a.subtitle, a.author].filter(Boolean).join("\n"));
        break;
      case "Page de titre":
        blocks.push({ level: 1, text: title });
        paras(
          [
            a.subtitle,
            a.series,
            a.volume && "Tome " + a.volume,
            a.author,
            a.edition,
          ]
            .filter(Boolean)
            .join("\n"),
        );
        break;
      case "Mentions éditoriales":
        if (a.rights || a.isbn || item.text) {
          heading(item.name);
          paras(
            [a.rights, a.isbn && "ISBN " + a.isbn, item.text]
              .filter(Boolean)
              .join("\n"),
          );
        }
        break;
      case "Sommaire":
        blocks.push({ level: 2, text: item.name });
        toc = blocks.length;
        break;
      case "Prologue":
      case "Épilogue":
      case "Chapitres": {
        let last = false;
        for (const q of body.filter((q) => slot(q) === item.name)) {
          if (q.kind !== "Scène") {
            const entry = {
              level: q.kind === "Tome" ? 2 : q.kind === "Partie" ? 3 : 4,
              text: q.title || q.kind,
              id: "s" + q.id,
            };
            blocks.push(entry);
            nav.push(entry);
            last = false;
          }
          if (q.text) {
            if (last) paras("⁂");
            paras(q.text);
            last = true;
          }
        }
        break;
      }
      default:
        if (item.text || item.image) {
          heading(item.name);
          if (item.image)
            blocks.push({ level: 0, text: item.name, image: item.image });
          paras(item.text);
        }
    }
  }
  if (toc >= 0)
    blocks.splice(
      toc,
      0,
      ...nav.map((v) => ({ text: v.text, level: 0, link: v.id })),
    );
  const lang = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(a.lang) ? a.lang : "fr";
  return {
    title,
    lang,
    blocks,
    nav,
    meta: a,
    uid: s.id + (tome ? "-" + tome : ""),
    time: s.time,
    hasText: body.some((q) => q.text && enabled(slot(q))),
  };
}
export type Volume = ReturnType<typeof prepareVolume>;
const design =
  "body{font:1.15em/1.65 Georgia,serif;max-width:38em;padding:5%;margin:auto;color:#242124;background:#fffefb}h1,h2,h3,h4{text-align:center;break-after:avoid;line-height:1.3;margin:2em 0 1.4em}h1,h2,h4{break-before:page}body>:first-child{break-before:auto}p{margin:.4em 0;orphans:3;widows:3}a{color:inherit}img{max-width:100%;max-height:90vh}";
const inline = (text: string) =>
  styled(text)
    .map((s) =>
      s.mark === 1
        ? "<em>" + xml(s.text) + "</em>"
        : s.mark === 2
          ? "<strong>" + xml(s.text) + "</strong>"
          : xml(s.text),
    )
    .join("");
function markup(v: Volume, sources?: Map<string, string>) {
  return v.blocks
    .map((b) => {
      const tag = b.level ? "h" + b.level : "p",
        start = "<" + tag + (b.id ? ' id="' + b.id + '"' : "") + ">";
      const content = b.image
        ? '<img alt="' +
          xml(b.text).replaceAll('"', "&quot;") +
          '" src="' +
          (sources?.get(b.image) || b.image) +
          '" />'
        : b.link
          ? '<a href="#' + b.link + '">' + inline(b.text) + "</a>"
          : inline(b.text);
      return start + content + "</" + tag + ">";
    })
    .join("\n");
}
export function renderHTML(v: Volume) {
  return (
    '<!doctype html><html lang="' +
    v.lang +
    '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
    xml(v.title) +
    "</title><style>" +
    design +
    "</style></head><body>" +
    markup(v) +
    "</body></html>"
  );
}
function binary(url: string) {
  return Uint8Array.from(atob(url.split(",")[1]), (s) => s.charCodeAt(0));
}
export function epub(v: Volume) {
  const map = new Map<string, string>(),
    entries: Record<string, string | Uint8Array> = {
      mimetype: "application/epub+zip",
    };
  entries["META-INF/container.xml"] =
    '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>';
  const pics: string[] = [];
  for (const b of v.blocks)
    if (b.image && !map.has(b.image)) {
      const ext = b.image.startsWith("data:image/png;")
        ? "png"
        : b.image.startsWith("data:image/webp;")
          ? "webp"
          : "jpeg";
      const id = "image" + map.size,
        name = id + "." + ext;
      pics.push(
        '<item id="' +
          id +
          '" href="' +
          name +
          '" media-type="image/' +
          ext +
          '"' +
          (b.level === 1 ? ' properties="cover-image"' : "") +
          "/>",
      );
      map.set(b.image, name);
      entries["EPUB/" + name] = binary(b.image);
    }
  const html =
    '<?xml version="1.0" encoding="UTF-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="' +
    v.lang +
    '" xml:lang="' +
    v.lang +
    '"><head><title>' +
    xml(v.title) +
    '</title><link rel="stylesheet" type="text/css" href="book.css"/></head><body>';
  entries["EPUB/book.xhtml"] = html + markup(v, map) + "</body></html>";
  entries["EPUB/book.css"] = design;
  entries["EPUB/nav.xhtml"] =
    html +
    '<nav epub:type="toc" id="toc"><h1>Sommaire</h1><ol>' +
    (v.nav.length
      ? v.nav
          .map(
            (b) =>
              '<li><a href="book.xhtml#' +
              b.id +
              '">' +
              xml(b.text) +
              "</a></li>",
          )
          .join("")
      : '<li><a href="book.xhtml">' + xml(v.title) + "</a></li>") +
    "</ol></nav></body></html>";
  entries["EPUB/package.opf"] =
    '<?xml version="1.0" encoding="UTF-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="bookid">urn:senchas:' +
    v.uid +
    "</dc:identifier><dc:title>" +
    xml(v.title) +
    "</dc:title><dc:language>" +
    v.lang +
    "</dc:language>" +
    (v.meta.author
      ? "<dc:creator>" + xml(v.meta.author) + "</dc:creator>"
      : "") +
    (v.meta.rights ? "<dc:rights>" + xml(v.meta.rights) + "</dc:rights>" : "") +
    (v.meta.genre ? "<dc:subject>" + xml(v.meta.genre) + "</dc:subject>" : "") +
    '<meta property="dcterms:modified">' +
    new Date(v.time).toISOString().slice(0, 19) +
    'Z</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="book" href="book.xhtml" media-type="application/xhtml+xml"/><item id="css" href="book.css" media-type="text/css"/>' +
    pics.join("") +
    '</manifest><spine><itemref idref="book"/></spine></package>';
  return archive(entries);
}
export const formats = [
  "EPUB",
  "DOCX",
  "HTML",
  "Markdown",
  "TXT",
  "ZIP",
] as const;
export function fileOf(v: Volume, format: string): string | Uint8Array {
  if (format === "EPUB") return epub(v);
  if (format === "HTML") return renderHTML(v);
  if (format === "DOCX") return wordBlocks(v.blocks);
  return (
    v.blocks
      .map((b) =>
        format === "Markdown"
          ? (b.level ? "#".repeat(b.level) + " " : "") + b.text
          : styled(b.text)
              .map((s) => s.text)
              .join(""),
      )
      .join("\n\n") + "\n"
  );
}
export const extension = (fmt: string) =>
  fmt === "Markdown" ? "md" : fmt.toLowerCase();
export function bundle(s: Snapshot) {
  const output: Record<string, string | Uint8Array> = {};
  const add = (name: string, v: Volume) => {
    if (!v.hasText) return;
    for (const fmt of formats.slice(0, -1))
      output[name + "." + extension(fmt)] = fileOf(v, fmt);
  };
  add("integrale", prepareVolume(s));
  s.sections
    .filter((p) => p.kind === "Tome")
    .forEach((t, i) => add("tome-" + (i + 1), prepareVolume(s, t.id)));
  output["notice.txt"] = [
    s.meta.title,
    s.meta.subtitle,
    s.meta.series,
    s.meta.author,
    s.meta.edition,
    s.meta.lang,
    s.meta.genre,
    s.meta.audience,
    s.meta.isbn,
    s.meta.rights,
  ]
    .filter(Boolean)
    .join("\n");
  return archive(output);
}
