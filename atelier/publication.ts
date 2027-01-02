import { ancestors, lines, outline } from "./manuscriptCore";
import { leaf, type Manuscript } from "./manuscriptModel";

export function blocks(m: Manuscript, title: string) {
  const output = [{ level: 1, text: title }],
    parents = new Set<string>();
  for (const p of m.pages)
    if (leaf(p) && p.text.trim())
      for (const h of ancestors(m, p)) parents.add(h.id);
  let last = false;
  for (const p of outline(m)) {
    if (leaf(p) ? !p.text.trim() : !parents.has(p.id)) continue;
    if (p.kind !== "Scène") {
      output.push({
        level: p.kind === "Tome" ? 2 : p.kind === "Partie" ? 3 : 4,
        text: p.title,
      });
      last = false;
    }
    if (leaf(p)) {
      if (last) output.push({ level: 0, text: "⁂" });
      for (const text of lines(p.text)) output.push({ level: 0, text });
      last = true;
    }
  }
  return output;
}
export const publication = (m: Manuscript, title: string) =>
  blocks(m, title)
    .map((b) => (b.level ? "#".repeat(b.level) + " " : "") + b.text)
    .join("\n\n") + "\n";
export function styled(s: string) {
  return s
    .split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g)
    .filter(Boolean)
    .map((t) => {
      const mark =
        t.startsWith("**") && t.endsWith("**") && t.length > 4
          ? 2
          : t.startsWith("*") && t.endsWith("*") && t.length > 2
            ? 1
            : 0;
      return { text: mark ? t.slice(mark, -mark) : t, mark };
    });
}
export const xml = (s: string) =>
  s
    .replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const enc = new TextEncoder();
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let bit = 0; bit < 8; bit++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
  return i;
});
// Archive ZIP non compressée, entrées UTF-8 ou binaires. Le fichier autonome fonctionne hors ligne.
export function archive(entries: Record<string, string | Uint8Array>) {
  const data: Uint8Array[] = [],
    directory: number[] = [];
  let size = 0;
  const ints = (...ns: number[]) =>
    ns.flatMap((n) => [n & 255, (n >>> 8) & 255]);
  const long = (n: number) => ints(n, n >>> 16);
  for (const [name, value] of Object.entries(entries)) {
    const path = enc.encode(name),
      bytes = typeof value === "string" ? enc.encode(value) : value;
    let crc = -1;
    for (let i = 0; i < bytes.length; i++)
      crc = (crc >>> 8) ^ crcTable[(crc ^ bytes[i]) & 255];
    const fields = [
      ...ints(20, 0, 0, 0, 33),
      ...long(~crc),
      ...long(bytes.length),
      ...long(bytes.length),
      ...ints(path.length, 0),
    ];
    directory.push(
      ...long(0x02014b50),
      ...ints(20),
      ...fields,
      ...ints(0, 0, 0, 0, 0),
      ...long(size),
      ...path,
    );
    const header = new Uint8Array([...long(0x04034b50), ...fields, ...path]);
    data.push(header, bytes);
    size += header.length + bytes.length;
  }
  const n = Object.keys(entries).length;
  const footer = new Uint8Array([
    ...long(0x06054b50),
    ...ints(0, 0, n, n),
    ...long(directory.length),
    ...long(size),
    ...ints(0),
  ]);
  const result = new Uint8Array(size + directory.length + footer.length);
  let pos = 0;
  for (const part of data) {
    result.set(part, pos);
    pos += part.length;
  }
  result.set(directory, size);
  result.set(footer, size + directory.length);
  return result;
}
export function docx(m: Manuscript, title: string) {
  return wordBlocks(blocks(m, title));
}
export function wordBlocks(input: { level: number; text: string }[]) {
  const body = input
    .map(({ level, text }, index) => {
      const style = level
        ? "<w:keepNext/>" +
          (index &&
          (level === 2 ||
            level === 1 ||
            (level === 4 && !input[index - 1].level))
            ? "<w:pageBreakBefore/>"
            : "") +
          '<w:spacing w:before="400" w:after="300"/><w:jc w:val="center"/><w:outlineLvl w:val="' +
          (level - 1) +
          '"/>'
        : '<w:spacing w:after="150" w:line="330"/>' +
          (text === "⁂" ? '<w:jc w:val="center"/>' : "");
      const runs = styled(text)
        .map(
          (s) =>
            '<w:r><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/>' +
            (level || s.mark === 2 ? "<w:b/>" : "") +
            (s.mark === 1 ? "<w:i/>" : "") +
            '<w:sz w:val="' +
            [24, 46, 38, 34, 30][level] +
            '"/></w:rPr><w:t xml:space="preserve">' +
            xml(s.text) +
            "</w:t></w:r>",
        )
        .join("");
      return "<w:p><w:pPr>" + style + "</w:pPr>" + runs + "</w:p>";
    })
    .join("");
  return archive({
    "[Content_Types].xml":
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    "_rels/.rels":
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    "word/document.xml":
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr></w:body></w:document>',
  });
}
