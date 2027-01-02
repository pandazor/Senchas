import { unzipSync } from "fflate";
import { archive } from "./publication";
import { bookSchema, type Book } from "./model";

export const maxBytes = 192 * 1024 * 1024;
const invalid =
  "Archive Sillage incomplète ou endommagée. L’original est conservé.";
const large =
  "Ce projet dépasse 192 Mio. Conservez votre original et réduisez les images.";
const text = new TextDecoder("utf-8", { fatal: true });
const alphabet = new TextEncoder().encode(
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
);
// On older WebViews, spreading large binary arrays into fromCharCode creates
// a costly argument list for every chunk. Produce the ASCII bytes directly.
export function encode(bytes: Uint8Array) {
  const bytes64 = bytes as Uint8Array & { toBase64?: () => string };
  if (bytes64.toBase64) return bytes64.toBase64();
  let data = "";
  const block = 49152;
  const ascii = new Uint8Array(
    Math.min(block / 3, Math.ceil(bytes.length / 3)) * 4,
  );
  for (let offset = 0; offset < bytes.length; offset += block) {
    const end = Math.min(bytes.length, offset + block);
    let pos = 0;
    for (let i = offset; i < end; i += 3) {
      const triple = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      ascii[pos++] = alphabet[triple >>> 18];
      ascii[pos++] = alphabet[(triple >>> 12) & 63];
      ascii[pos++] = alphabet[(triple >>> 6) & 63];
      ascii[pos++] = alphabet[triple & 63];
    }
    const remainder = (end - offset) % 3;
    if (remainder !== 0) ascii[pos - 1] = 61;
    if (remainder === 1) ascii[pos - 2] = 61;
    data += text.decode(ascii.subarray(0, pos));
  }
  return data;
}
export function decode(s: string) {
  const binary = Uint8Array as typeof Uint8Array & {
    fromBase64?: (s: string) => Uint8Array;
  };
  if (binary.fromBase64) return binary.fromBase64(s);
  const raw = atob(s),
    bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
export function packBook(b: Book) {
  const parts: Record<string, string | Uint8Array> = {
    "manifest.json": JSON.stringify({
      application: "Sillage",
      version: 1,
      format: b.format,
    }),
  };
  const refs = new Map<string, string>();
  let size = 0,
    expanded = 0;
  parts["projet.json"] = JSON.stringify(b, (_key, v) => {
    if (typeof v !== "string" || !v.startsWith("data:image/")) return v;
    const picture =
      /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/.exec(v);
    if (!picture || picture[2].length % 4 !== 0 || picture[2].endsWith("==="))
      return v;
    expanded +=
      (picture[2].length / 4) * 3 -
      (picture[2].endsWith("==") ? 2 : picture[2].endsWith("=") ? 1 : 0);
    if (expanded > maxBytes * 2) throw Error(large);
    let name = refs.get(v);
    if (!name) {
      name = "images/" + (refs.size + 1) + "." + picture[1];
      const bytes = decode(picture[2]);
      if (encode(bytes) !== picture[2]) return v;
      size += bytes.length;
      if (size > maxBytes || refs.size >= 5000) throw Error(large);
      parts[name] = bytes;
      refs.set(v, name);
    }
    return { $sillageImage: name };
  });
  const zip = archive(parts);
  if (zip.length > maxBytes) throw Error(large);
  return zip;
}
function identical(a: Uint8Array, b: Uint8Array) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
export function unpackBook(bytes: Uint8Array): Book {
  if (bytes.byteLength > maxBytes) throw Error(large);
  let data: unknown;
  if (bytes[0] === 80 && bytes[1] === 75) {
    try {
      let size = 0,
        count = 0;
      const files = unzipSync(bytes, {
        filter: (f) => {
          size += f.originalSize;
          if (
            ++count > 5002 ||
            size > bytes.length ||
            f.compression !== 0 ||
            f.size !== f.originalSize ||
            !/^(?:manifest\.json|projet\.json|images\/\d+\.(?:png|webp|jpeg))$/.test(
              f.name,
            )
          )
            throw Error(invalid);
          return true;
        },
      });
      // Le format 1 est un ZIP canonique sans compression. Contrôler aussi les CRC et le répertoire.
      const expected = archive(files);
      if (expected.length !== bytes.length || !identical(expected, bytes))
        throw Error(invalid);
      const meta = JSON.parse(text.decode(files["manifest.json"]));
      if (meta.application !== "Sillage" || meta.version !== 1)
        throw Error(invalid);
      const pictures = new Map<string, string>();
      let expanded = 0;
      data = JSON.parse(text.decode(files["projet.json"]), (_k, v) => {
        if (!v || typeof v !== "object" || !Object.hasOwn(v, "$sillageImage"))
          return v;
        const name = v.$sillageImage;
        if (
          typeof name !== "string" ||
          !name.startsWith("images/") ||
          !Object.hasOwn(files, name)
        )
          throw Error(invalid);
        expanded += files[name].length;
        if (expanded > maxBytes * 2) throw Error(large);
        if (!pictures.has(name))
          pictures.set(
            name,
            "data:image/" +
              name.split(".").pop() +
              ";base64," +
              encode(files[name]),
          );
        return pictures.get(name);
      });
      if ((data as Book)?.format !== meta.format || pictures.size + 2 !== count)
        throw Error(invalid);
    } catch (e) {
      throw Error(e instanceof Error && e.message === large ? large : invalid, {
        cause: e,
      });
    }
  } else {
    try {
      data = JSON.parse(text.decode(bytes));
    } catch {
      throw Error("Fichier illisible. Ouvrez un projet .sillage ou JSON.");
    }
  }
  const parsed = bookSchema.safeParse(data);
  if (!parsed.success)
    throw Error(
      "Format de projet incompatible ou incomplet. Gardez une copie du fichier.",
    );
  return parsed.data;
}
export const defaults = {
  minutes: 5,
  recent: 6,
  days: 7,
  weeks: 4,
  months: 12,
};
export function retained(
  records: { at: number; manual: boolean; safeguard?: boolean }[],
  limits: typeof defaults,
) {
  const keep = new Set<number>(),
    day = 86400000;
  const newest = [...records].sort((a, b) => b.at - a.at);
  const used = [new Set<number>(), new Set<number>(), new Set<number>()];
  let n = 0;
  let safe = 0;
  for (const { at, manual, safeguard } of newest) {
    if (safeguard) {
      if (safe++ < 4) keep.add(at);
      continue;
    }
    if (manual) {
      keep.add(at);
      continue;
    }
    if (n++ < limits.recent) keep.add(at);
    const d = new Date(at);
    [
      Math.floor(at / day),
      Math.floor((at + 3 * day) / (7 * day)),
      d.getUTCFullYear() * 12 + d.getUTCMonth(),
    ].forEach((key, i) => {
      if (
        used[i].size < [limits.days, limits.weeks, limits.months][i] &&
        !used[i].has(key)
      ) {
        used[i].add(key);
        keep.add(at);
      }
    });
  }
  return keep;
}
export const profiles: Record<string, number[]> = {
  Romancier: [8, 1, 3, 4, 5],
  "Créateur d’univers": [1, 2, 3, 7],
  "Scénariste de jeux": [0, 1, 2, 3, 4, 5],
  Expérimentateur: [6, 4, 5, 7],
  Historien: [3, 1, 2, 6, 5],
  Interprète: [9, 7, 8],
  Expert: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
};
export const filterTabs = (name: string) => profiles[name] || profiles.Expert;
