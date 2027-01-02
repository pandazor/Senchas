import { useState, useRef } from "react";
import { outline } from "./integral";
export function ChapterPlan({
  raw,
  update,
}: {
  raw: string;
  update: (s: string) => void;
}) {
  const chapters = outline(raw);
  const [index, show] = useState(0);
  const i = Math.min(chapters.length - 1, index);
  const current = chapters[i];
  const field = useRef<HTMLTextAreaElement>(null);
  if (!current) return null;
  function change(text: string, next = i) {
    const parts = chapters.map((c) => c.text);
    parts[i] = text;
    update(parts.join("\n\n"));
    show(next);
  }
  return (
    <details>
      <summary>Vérifier le découpage · {chapters.length} sections</summary>
      <p>
        Les titres sur une ligne commençant par # ouvrent une section. Placez le
        curseur au début du passage à séparer.
      </p>
      <select
        aria-label="Section à corriger"
        value={i}
        onChange={(e) => show(Number(e.target.value))}
      >
        {chapters.map((c, j) => (
          <option key={j} value={j}>
            {j + 1} · {c.title}
          </option>
        ))}
      </select>
      <textarea
        aria-label="Contenu de la section"
        rows={6}
        ref={field}
        key={i + raw.length}
        defaultValue={current.text}
      />
      <div className="row wrap">
        <button onClick={() => change(field.current!.value)}>
          Appliquer le texte
        </button>
        <button
          onClick={() => {
            const t = field.current!,
              n = t.selectionStart;
            if (n > 0 && n < t.value.length)
              change(
                t.value.slice(0, n).trimEnd() +
                  "\n\n# Nouvelle section\n" +
                  t.value.slice(n).trimStart(),
                i + 1,
              );
          }}
        >
          Scinder ici
        </button>
        <button
          disabled={!i}
          onClick={() =>
            change("— " + current.text.replace(/^#+\s*/, ""), i - 1)
          }
        >
          Joindre à la précédente
        </button>
      </div>
    </details>
  );
}
