import {
  Archive,
  MessagesSquare,
  ChevronRight,
  Clock3,
  EyeOff,
  CornerDownRight,
  LockKeyhole,
  Plus,
  GitFork,
  ArrowRight,
  Check,
  BookOpen,
} from "lucide-react";
import { type Scene, type Book, who, nextScene, effects } from "./model";
import { Canvas } from "./Canvas";
import { picture } from "./example";
import { gate } from "./gates";
const palette = ["#78d1b4", "#a6affd", "#edac91", "#a5d6ef", "#edabbc"];
export function Tree({
  s,
  book,
  focus,
  add,
  select,
}: {
  s: Scene;
  book: Book;
  focus: (k: string) => void;
  add: () => void;
  select: (k: string) => void;
}) {
  const count = s.choices.length,
    h = Math.max(410, count * 181 + 20),
    y = h / 2;
  return (
    <Canvas
      w={954}
      h={h}
      tools={
        <button className="outline" onClick={add}>
          <Plus />
          Ajouter un choix
        </button>
      }
    >
      <svg width="954" height={h} className="wires" aria-hidden="true">
        {s.choices.map((c, i) => {
          const mid = y + (i - (count - 1) / 2) * 181,
            color = palette[i % 5];
          return (
            <g key={c.id} stroke={color} fill="none" strokeWidth="1.7">
              <path
                d={
                  "M254 " +
                  y +
                  " C314 " +
                  y +
                  " 286 " +
                  mid +
                  " 348 " +
                  mid +
                  " M593 " +
                  mid +
                  " H666"
                }
                opacity=".68"
              />
              <path
                d={
                  "M340 " +
                  (mid - 5) +
                  " l7 5 -7 5 M658 " +
                  (mid - 5) +
                  " l7 5 -7 5"
                }
              />
              <circle cx="593" cy={mid} r="4" fill="#19222e" />
            </g>
          );
        })}
        <circle fill="#f3c580" cx="254" cy={y} r="5" />
      </svg>
      <button className="rootNode" style={{ top: y }} onClick={() => focus("")}>
        {s.image && <img src={picture(s.image)} alt="" />}
        <div>
          <small>
            <BookOpen />
            Scène{" "}
            {s.duration > 0 && (
              <span>
                <Clock3 />
                {s.duration}s
              </span>
            )}
          </small>
          <strong>{s.title || "Sans titre"}</strong>
          <p>{s.body}</p>
          <span className="readScene">
            <MessagesSquare />{" "}
            {s.lines.length ? "Lire le dialogue" : "Lire le texte intégral"}
          </span>
          <div className="row cast">
            {s.participants.slice(0, 6).map((k) => (
              <span
                key={k}
                title={who(book, k)}
                style={{ color: book.cards.find((c) => c.id === k)?.color }}
              >
                {who(book, k)[0]}
              </span>
            ))}
          </div>
        </div>
      </button>
      {s.choices.map((c, i) => {
        const mid = y + (i - (count - 1) / 2) * 181,
          color = palette[i % 5],
          n = nextScene(book, s, c);
        const condition = c.need
          .map((a) => a.map(gate).join(" et "))
          .join(" ou ");
        return (
          <div key={c.id} style={{ "--branch": color } as React.CSSProperties}>
            <button
              style={{ top: mid }}
              className="choiceNode"
              onClick={() => focus(c.id)}
            >
              <small>
                <GitFork />
                Choix {String(i + 1).padStart(2, "0")} <ChevronRight />
              </small>
              <b>{c.label || "Sans titre"}</b>
              <span title={condition}>
                {c.hidden ? (
                  <>
                    <EyeOff />
                    Choix caché
                  </>
                ) : condition || c.cost ? (
                  <>
                    <LockKeyhole />
                    {c.cost ? c.cost + " biens · " : ""}Sous condition
                  </>
                ) : (
                  <>
                    <Check />
                    Libre
                  </>
                )}
              </span>
            </button>
            <div className="outcome" style={{ top: mid }}>
              <button onClick={() => focus(c.id)}>
                <small>
                  <CornerDownRight />
                  Conséquence
                </small>
                <span>{c.result || "Résultat à écrire"}</span>
                <em>{effects(c) || c.later}</em>
              </button>
              {c.end && (
                <button className="follow" onClick={() => focus(c.id)}>
                  Fin du parcours
                </button>
              )}
              {n && (
                <button className="follow" onClick={() => select(n.id)}>
                  <ArrowRight />
                  {n.title}
                </button>
              )}
            </div>
          </div>
        );
      })}
      {!count && (
        <button
          style={{ position: "absolute", left: 350, top: y - 20 }}
          onClick={add}
        >
          <Plus />
          Créer une branche
        </button>
      )}
    </Canvas>
  );
}
export function BranchIndex({
  b,
  select,
}: {
  b: Book;
  select: (k: string) => void;
}) {
  return (
    <div className="sheet">
      {b.scenes.map((s) => (
        <article key={s.id}>
          <button className="subtle" onClick={() => select(s.id)}>
            <Archive />
            {s.title}
          </button>
          {s.after && (
            <p>Après {b.scenes.find((n) => n.id === s.after)?.title}</p>
          )}
          {s.choices.map((c) => (
            <div key={c.id} className="row wrap">
              <span>{c.label}</span>
              <ArrowRight />
              {nextScene(b, s, c) ? (
                <button onClick={() => select(nextScene(b, s, c)!.id)}>
                  {nextScene(b, s, c)?.title}
                </button>
              ) : (
                "Fin"
              )}
            </div>
          ))}
        </article>
      ))}
    </div>
  );
}
