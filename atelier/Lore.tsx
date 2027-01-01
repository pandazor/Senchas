import { Account } from "./Knowledge";
import { type Knowledge } from "./model";
import { useState } from "react";
import { Plus, AlignLeft, BookOpen } from "lucide-react";
import {
  type Props,
  type Paragraph,
  levels,
  paragraphs,
  id,
  dependents,
  visibleFact,
} from "./model";
import { Combo, Library, Text, Remove, matches, options, Avatar } from "./ui";
const paragraph = (): Paragraph => ({
  id: id(),
  title: "Nouveau paragraphe",
  text: "",
  known: [],
});
const chapter = () => ({
  id: id(),
  title: "Nouveau chapitre",
  paragraphs: [paragraph()],
});
export function Lore({ book: b, edit }: Props) {
  const [selected, pick] = useState(""),
    [q, filter] = useState(""),
    [pov, choose] = useState("");
  const group = paragraphs(b),
    p = group.find((v) => v.id === selected) || group[0];
  const part = b.parts.find((a) =>
    a.chapters.some((c) => c.paragraphs.includes(p)),
  );
  const ch = part?.chapters.find((c) => c.paragraphs.includes(p));
  const readOnly = !!pov;
  function add() {
    const c = chapter();
    edit((d) =>
      d.parts.push({ id: id(), title: "Nouvelle partie", chapters: [c] }),
    );
    pick(c.paragraphs[0].id);
    filter("");
  }
  function patch(v: Partial<Paragraph>, key?: string) {
    edit(
      (d) =>
        Object.assign(
          paragraphs(d).find((a) => a.id === p.id)!,
          v,
        ),
      key && p.id + key,
    );
  }
  return (
    <>
      <Library
        title="Lore"
        query={q}
        set={filter}
        create={readOnly ? undefined : add}
      >
        {!readOnly && (
          <button onClick={add}>
            <Plus />
            Partie
          </button>
        )}
        {readOnly
          ? group
              .filter(
                (a) => visibleFact(a, pov) && matches(visibleFact(a, pov), q),
              )
              .map((a, i) => (
                <button className="item" key={a.id} onClick={() => pick(a.id)}>
                  Extrait {i + 1}
                </button>
              ))
          : b.parts.map((a) => (
              <details open key={a.id}>
                <summary>{a.title}</summary>
                {a.chapters.map((c) => (
                  <div key={c.id}>
                    <strong className="chapter">{c.title}</strong>
                    {c.paragraphs
                      .filter((v) => matches(v.title + " " + v.text, q))
                      .map((v) => (
                        <button
                          key={v.id}
                          className={"item " + (v === p ? "active" : "")}
                          onClick={() => pick(v.id)}
                        >
                          <AlignLeft />
                          {v.title || "Sans titre"}
                        </button>
                      ))}
                    <button
                      className="subtle"
                      onClick={() => {
                        const n = paragraph();
                        edit((d) =>
                          d.parts
                            .find((w) => w.id === a.id)!
                            .chapters.find((t) => t.id === c.id)!
                            .paragraphs.push(n),
                        );
                        pick(n.id);
                      }}
                    >
                      <Plus />
                      Paragraphe
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => {
                    const n = chapter();
                    edit((d) =>
                      d.parts.find((w) => w.id === a.id)!.chapters.push(n),
                    );
                    pick(n.paragraphs[0].id);
                  }}
                >
                  <Plus />
                  Chapitre
                </button>
              </details>
            ))}
      </Library>
      <div className="workspace">
        <div className="bar row wrap">
          <h1 className="fill">Lore</h1>
          <Combo
            label="Point de vue"
            blank="Auteur"
            options={options(b.cards)}
            value={pov}
            set={(v) => {
              choose(v);
              filter("");
              if (v) pick(group.find((a) => visibleFact(a, v))?.id || "");
            }}
          />
        </div>
        <div className="content" key={p?.id}>
          {readOnly ? (
            <div className="sheet">
              <h2>Version connue</h2>
              <p className="story">
                {(p && visibleFact(p, pov)) || "Aucun extrait connu."}
              </p>
            </div>
          ) : !p || !part || !ch ? (
            <div className="empty">
              <BookOpen />
              <button onClick={add}>Commencer le lore</button>
            </div>
          ) : (
            <div className="sheet">
              <div className="grid">
                <Text
                  label="Partie"
                  value={part.title}
                  set={(title) =>
                    edit(
                      (d) =>
                        (d.parts.find((a) => a.id === part.id)!.title = title),
                      part.id,
                    )
                  }
                />
                <Text
                  label="Chapitre"
                  value={ch.title}
                  set={(title) =>
                    edit(
                      (d) =>
                        (d.parts
                          .find((a) => a.id === part.id)!
                          .chapters.find((c) => c.id === ch.id)!.title = title),
                      ch.id,
                    )
                  }
                />
              </div>
              <Text
                label="Paragraphe"
                value={p.title}
                set={(title) => patch({ title }, "title")}
              />
              <Text
                label="Vérité de l’auteur"
                multi
                value={p.text}
                set={(text) => patch({ text }, "text")}
              />
              <section>
                <h3>Qui sait quoi ?</h3>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={!!p.secret}
                    onChange={(e) => patch({ secret: e.target.checked })}
                  />
                  Secret · réservé par défaut aux confidents
                </label>
                <Text
                  label="Autres mots pour ce sujet"
                  value={p.keywords || ""}
                  placeholder="Synonymes ou surnoms"
                  set={(keywords) => patch({ keywords }, "keywords")}
                />
                <p>
                  Seul le niveau « Totalement » donne accès au texte intégral.
                  Pour une rumeur, un soupçon ou un savoir partiel, écrivez la
                  version que le témoin peut raconter. Dans Agents, le droit de
                  parole détermine si la source et le récit peuvent être
                  partagés. « Non concerné » retire le sujet des réponses
                  spontanées. Un secret sur demande ou sous condition reste
                  réservé aux confidents.
                </p>
                {b.cards.map((c) => {
                  const a: Knowledge = p.known.find((o) => o.who === c.id) || {
                    who: c.id,
                    level: levels[0],
                    version: "",
                  };
                  function update(v: Partial<typeof a>) {
                    patch(
                      {
                        known: [
                          ...p.known.filter((o) => o.who !== c.id),
                          { ...a, ...v },
                        ],
                      },
                      c.id,
                    );
                  }
                  return (
                    <article key={c.id}>
                      <div className="row wrap">
                        <Avatar c={c} />
                        <b className="fill">{c.name}</b>
                        <Combo
                          label="Connaissance"
                          options={levels.map((v) => [v, v])}
                          value={a.level}
                          set={(level) =>
                            update({ level: level as typeof a.level })
                          }
                        />
                      </div>
                      <Account a={a} update={update} />{" "}
                    </article>
                  );
                })}
              </section>
              <div className="row">
                <Remove
                  label="Supprimer le paragraphe"
                  action={() => {
                    if (dependents(b).some((l) => l.fact === p.id)) {
                      alert(
                        "Retirez les transmissions et les conditions de dialogue ou de réponse liées à ce paragraphe.",
                      );
                      return;
                    }
                    if (
                      confirm(
                        "Supprimer le paragraphe et ses connaissances ? Les chapitres et parties vides seront retirés.",
                      )
                    )
                      edit((d) => {
                        for (const a of d.parts) {
                          for (const c of a.chapters)
                            c.paragraphs = c.paragraphs.filter(
                              (v) => v.id !== p.id,
                            );
                          a.chapters = a.chapters.filter(
                            (c) => c.paragraphs.length,
                          );
                        }
                        d.parts = d.parts.filter((a) => a.chapters.length);
                      });
                  }}
                />{" "}
                Supprimer le paragraphe
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
