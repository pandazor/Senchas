import { useState } from "react";
import { MessagesSquare, PenLine, LockKeyhole } from "lucide-react";
import {
  type Book,
  type Scene,
  type Edit,
  type Line,
  who,
  learn,
  canSpeak,
} from "./model";
import { canAddWitness, addWitness } from "./witness";
import { Avatar } from "./ui";

function Speech({
  book,
  lines,
  trusted,
}: {
  book: Book;
  lines: Line[];
  trusted: boolean;
}) {
  return (
    <>
      {lines.map((l) => {
        const actor = book.cards.find((c) => c.id === l.speaker);
        const visible = canSpeak(book, l, trusted);
        return (
          <div key={l.id} className="talk">
            {actor && <Avatar c={actor} />}
            <div>
              <b style={{ color: actor?.color }}>{who(book, l.speaker)}</b>
              {visible ? (
                <p>{l.line}</p>
              ) : (
                <p className="row">
                  <LockKeyhole />
                  Réplique réservée
                </p>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
export function Dialogue({
  b,
  s,
  edit,
  write,
}: {
  b: Book;
  s: Scene;
  edit: Edit;
  write: (k: string) => void;
}) {
  const [trusted, trust] = useState(false);
  const missing = canAddWitness(b, s);
  return (
    <div className="sheet script">
      <div className="row wrap">
        <h2 className="fill">Dialogue intégral</h2>
        <button onClick={() => write("")}>
          <PenLine />
          Écrire l’ouverture
        </button>
      </div>
      <p className="story">{s.body}</p>
      <label className="check">
        <input
          type="checkbox"
          checked={trusted}
          onChange={(e) => trust(e.target.checked)}
        />
        Lire en tant que confident
      </label>
      {missing && (
        <button className="primary" onClick={() => edit(addWitness)}>
          <MessagesSquare />
          Ajouter le dialogue du manutentionnaire
        </button>
      )}
      {s.lines.length ? (
        <Speech book={b} lines={s.lines} trusted={trusted} />
      ) : (
        <p>
          Cette scène contient un résumé. Aucune réplique d’ouverture n’est
          écrite. Les agents ne complètent pas automatiquement les dialogues.
        </p>
      )}
      <h3>Suites possibles · vue auteur</h3>
      {s.choices.map((c, i) => (
        <article key={c.id}>
          <div className="row wrap">
            <small className="eyebrow fill">
              Choix {i + 1}{" "}
              {c.hidden
                ? "· Caché"
                : c.need.length || c.cost
                  ? "· Sous condition"
                  : ""}
            </small>
            <button onClick={() => write(c.id)}>
              <PenLine />
              Écrire la suite
            </button>
          </div>
          <b>{c.label}</b>
          <p>{c.result}</p>
          {c.lines.length ? (
            <Speech
              book={learn(b, c.learn)}
              lines={c.lines}
              trusted={trusted}
            />
          ) : (
            <small>Suite sans réplique</small>
          )}
        </article>
      ))}
    </div>
  );
}
