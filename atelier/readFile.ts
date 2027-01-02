import { unzipSync } from "fflate";
import { getDocument, PDFWorker } from "pdfjs-dist/legacy/build/pdf.mjs";
import workerCode from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?raw";

const limit = 32 * 1024 * 1024;
const decoder = new TextDecoder("utf-8", { fatal: true });
function markup(bytes: Uint8Array) {
  if (!bytes) throw Error("Document incomplet.");
  const xml = decoder.decode(bytes);
  if (/<!ENTITY/i.test(xml)) throw Error("Entités XML non prises en charge.");
  const doc = new DOMParser().parseFromString(
    xml.replace(/&nbsp;/g, " "),
    "application/xml",
  );
  if (doc.getElementsByTagName("parsererror").length)
    throw Error("Structure XML illisible.");
  return doc;
}
const tags = (doc: Element | Document, name: string) =>
  Array.from(doc.getElementsByTagNameNS("*", name));
function zipped(bytes: Uint8Array, epub: boolean) {
  let size = 0;
  const files = unzipSync(bytes, {
    filter: (f) => {
      if (
        !(epub
          ? /\.(xml|opf|x?html?|xht)$/i.test(f.name)
          : f.name === "word/document.xml")
      )
        return false;
      size += f.originalSize;
      if (size > limit * 2) throw Error("Contenu décompressé trop volumineux.");
      return true;
    },
  });
  if (!epub) {
    const doc = markup(files["word/document.xml"]);
    return tags(doc, "p")
      .map((p) => {
        const style = tags(p, "pStyle")[0];
        const heading = style?.getAttribute("w:val") || "";
        const text = tags(p, "t")
          .map((t) => t.textContent)
          .join("")
          .trim();
        return /^(Heading|Titre)[1-3]$/i.test(heading) && text
          ? "# " + text
          : text;
      })
      .filter(Boolean)
      .join("\n\n");
  }
  const root = tags(
    markup(files["META-INF/container.xml"]),
    "rootfile",
  )[0]?.getAttribute("full-path");
  if (!root) throw Error("Sommaire EPUB absent.");
  const doc = markup(files[root]);
  const paths = new Map(
    tags(doc, "item").map((i) => [
      i.getAttribute("id"),
      i.getAttribute("href"),
    ]),
  );
  const pages = tags(doc, "itemref").filter(
    (r) => r.getAttribute("linear") !== "no",
  );
  let total = 0;
  return pages
    .map((r, i) => {
      const href = paths.get(r.getAttribute("idref"));
      if (!href || /^[a-z]+:|^\/\//i.test(href))
        throw Error("Référence EPUB invalide.");
      const path = decodeURIComponent(
        new URL(href, "https://livre.invalid/" + root).pathname.slice(1),
      );
      const f = files[path];
      if (!f || (total += f.length) > limit * 2)
        throw Error("Page EPUB absente ou trop volumineuse.");
      const html = markup(f);
      const body = tags(html, "body")[0];
      if (!body) throw Error("Chapitre EPUB vide.");
      body
        .querySelectorAll("script,style,svg,noscript,nav")
        .forEach((n) => n.remove());
      const blocks = Array.from(
        body.querySelectorAll("p,h1,h2,h3,li,blockquote,pre"),
      )
        .filter((e) => !e.querySelector("p,li"))
        .map((e) => e.textContent?.trim())
        .filter(Boolean);
      const text = blocks.length
        ? blocks.join("\n\n")
        : body.textContent?.trim();
      if (!text) return "";
      return (
        "# " +
        (body.querySelector("h1,h2,h3")?.textContent?.trim() === blocks[0]
          ? text
          : "Section " + (i + 1) + "\n" + text)
      );
    })
    .join("\n\n");
}
async function pdf(bytes: Uint8Array) {
  const url = URL.createObjectURL(
    new Blob([workerCode], { type: "text/javascript" }),
  );
  let port: Worker | undefined, worker: PDFWorker | undefined;
  try {
    port = new Worker(url, { type: "module" });
    worker = PDFWorker.create({ port });
    const task = getDocument({
      data: bytes,
      worker,
      useSystemFonts: false,
      disableFontFace: true,
      useWorkerFetch: false,
    });
    try {
      const doc = await task.promise;
      const out: string[] = [];
      let size = 0;
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const text = (await page.getTextContent()).items
          .map((a) => ("str" in a ? a.str + (a.hasEOL ? "\n" : " ") : ""))
          .join("")
          .trim();
        page.cleanup();
        if ((size += text.length) > limit) throw Error("Texte PDF trop long.");
        if (text) out.push(text);
      }
      if (!out.length)
        throw Error(
          "Ce PDF ne contient aucun texte lisible. Appliquez une reconnaissance de caractères (OCR).",
        );
      return out.join("\n\n");
    } finally {
      await task.destroy();
    }
  } finally {
    worker?.destroy();
    port?.terminate();
    URL.revokeObjectURL(url);
  }
}
export async function readManuscript(file: File) {
  if (file.size > limit) throw Error("Limite de 32 Mio par manuscrit.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = file.name.split(".").pop()?.toLowerCase();
  let text: string;
  if (ext === "pdf") text = await pdf(bytes);
  else if (ext === "docx" || ext === "epub")
    text = zipped(bytes, ext === "epub");
  else text = decoder.decode(bytes);
  if (!text.trim() || text.includes("\u0000"))
    throw Error(
      "Document vide ou illisible. Utilisez un fichier sans protection.",
    );
  if (text.length > limit) throw Error("Texte décompressé trop volumineux.");
  return text.replace(/\r\n?/g, "\n");
}
