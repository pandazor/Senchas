import { nativeExport } from "./desktop";
import { RoundEvolution } from "./Evolution";
import { useState } from "react";
import { Download, GitBranch, BookOpen, CalendarPlus } from "lucide-react";
import { type Book, type Props, type Meeting, type Entry, id } from "./model";
import {
  nameOf,
  publicLine,
  transcript,
  bondsNow,
  transcribe,
  remember,
  commitTrust,
  cast,
  speech,
} from "./round";
import { Combo, Modal } from "./ui";

function saveText(title: string, body: string) {
  const url = URL.createObjectURL(
    new Blob([body], { type: "text/plain;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = title.replace(/[^\p{L}\p{N} -]/gu, "_") + ".txt";
  if (!nativeExport(link.download, body)) link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function Changes({
  m,
  apply,
  variant,
}: {
  m: Meeting;
  variant?: boolean;
  apply?: (d: ReturnType<typeof bondsNow>[number]) => void;
}) {
  const changed = bondsNow(m).filter((d) => d.before !== d.trust);
  return (
    <>
      <h3>Confiance · {changed.length} variations</h3>
      {changed.map((d) => (
        <div key={d.from + "." + d.to} className="bond">
          <div className="row wrap">
            <span>
              {nameOf(m, d.from)} → {nameOf(m, d.to)}
            </span>
            <b className={d.trust > d.before ? "gain" : "alert"}>
              {d.before} → {d.trust} %
            </b>
          </div>
          <details>
            <summary>Causes</summary>
            {m.events.map((e, i) => {
              const a =
                e.speaker === d.to && e.reactions.find((a) => a.who === d.from);
              return a && a.change !== 0 ? (
                <p key={e.id}>
                  #{i + 1} · {a.reason} · {a.change > 0 ? "+" : ""}
                  {a.change}
                </p>
              ) : null;
            })}
          </details>
          {apply && (
            <button onClick={() => apply(d)}>
              {variant ? "Reporter sur le parcours" : "Reporter sur la carte"}
            </button>
          )}
        </div>
      ))}
    </>
  );
}
export function Review({
  book,
  m,
  edit,
  openScene,
}: Props & { m: Meeting; openScene: (key: string) => void }) {
  const variant = m.frame?.path && m.frame.path !== "main";
  const [chosen, select] = useState<string[]>([]);
  const [destination, set] = useState("");
  const [entry, inspect] = useState<Entry>();
  const [who, choose] = useState("");
  const [message, tell] = useState("");
  const [result, show] = useState("");
  const items = m.events.filter((e) => publicLine(e) && chosen.includes(e.id));
  const text = transcript(m, items);
  const valid = (k: string) => book.cards.some((c) => c.id === k);
  function retain(dest: "Lore" | "Souvenir") {
    if (!entry || !who) return;
    edit((b) => remember(b, m, entry, who, dest));
    tell(
      (m.frame?.path && m.frame.path !== "main"
        ? "Souvenir du parcours ajouté"
        : dest === "Lore"
          ? "Témoignage privé ajouté au Lore"
          : "Souvenir privé ajouté") +
        " · " +
        nameOf(m, who),
    );
    inspect(undefined);
  }
  return (
    <div className="content">
      <div className="sheet prep">
        {m.frame?.policy === "Bac à sable" ? (
          <p>Bac à sable · cette rencontre ne modifie pas les personnages.</p>
        ) : (
          <RoundEvolution {...{ book, m, edit }} />
        )}
        <div>
          <h2>Passages à retenir</h2>
          <p>
            Choisissez les interventions publiques dans l’ordre du fil. Les
            apartés restent disponibles comme souvenirs ou témoignages privés.
            Les consignes restent en coulisses.
          </p>
        </div>
        <div className="reviewTools">
          <div className="row wrap">
            <button
              onClick={() =>
                select(m.events.filter(publicLine).map((e) => e.id))
              }
            >
              Tout le dialogue public
            </button>
            <button onClick={() => select([])}>Désélectionner</button>
            <strong>{items.length} retenus</strong>
            <button disabled={!text} onClick={() => saveText(m.title, text)}>
              <Download />
              Exporter en texte
            </button>
            <button
              disabled={!text}
              onClick={() => {
                edit((b) =>
                  b.timeline.push({
                    id: id(),
                    title: m.title,
                    place: m.place,
                    moment: m.moment,
                    period: m.period,
                    at: m.frame?.at,
                    text,
                  }),
                );
                tell("Événement ajouté à la chronologie.");
              }}
            >
              <CalendarPlus />
              Ajouter à la chronologie
            </button>
          </div>
          <div className="row wrap end">
            <Combo
              label="Destination"
              value={destination}
              blank="Nouvelle scène en brouillon"
              options={book.scenes.map((s) => [s.id, s.title])}
              set={set}
            />
            <button
              className="primary"
              disabled={
                !text ||
                (!!destination &&
                  !book.scenes.some((s) => s.id === destination))
              }
              onClick={() => {
                edit((b) => show(transcribe(b, m, items, destination) || ""));
                tell("Passage ajouté au dialogue de la scène.");
                select([]);
              }}
            >
              {destination ? "Ajouter à la scène" : "Créer une scène"}
            </button>
            {result && book.scenes.some((s) => s.id === result) && (
              <button onClick={() => openScene(result)}>
                <BookOpen />
                Lire la scène
              </button>
            )}
          </div>
          {message && (
            <strong className="gain" role="status">
              {message}
            </strong>
          )}
        </div>
        {m.events.length === 0 && (
          <p>Jouez quelques répliques pour remplir le bilan.</p>
        )}
        {m.events.map(
          (e, i) =>
            e.kind !== "Direction" && (
              <article key={e.id} className="excerpt">
                <div className="row wrap">
                  {publicLine(e) ? (
                    <label className="check fill">
                      <input
                        type="checkbox"
                        checked={chosen.includes(e.id)}
                        onChange={(v) =>
                          select(
                            v.target.checked
                              ? [...chosen, e.id]
                              : chosen.filter((k) => k !== e.id),
                          )
                        }
                      />
                      #{i + 1} · {speech(e) ? nameOf(m, e.speaker) : e.kind}
                    </label>
                  ) : (
                    <strong className="fill">#{i + 1} · Aparté privé</strong>
                  )}
                  <button
                    disabled={
                      m.frame?.policy === "Bac à sable" ||
                      !e.audience.some(valid)
                    }
                    onClick={() => {
                      choose(e.audience.find(valid) || "");
                      inspect(e);
                    }}
                  >
                    Souvenir ou savoir
                  </button>
                </div>
                <div className="statement">{e.text}</div>
              </article>
            ),
        )}
        <Changes
          variant={!!variant}
          m={m}
          apply={
            m.frame?.policy === "Bac à sable"
              ? undefined
              : (d) => {
                  if (
                    !valid(d.from) ||
                    !valid(d.to) ||
                    (d.link &&
                      !book.links.some(
                        (l) =>
                          l.id === d.link && l.from === d.from && l.to === d.to,
                      ))
                  ) {
                    tell(
                      "Une fiche ou le lien a été supprimé ou modifié. La carte reste inchangée.",
                    );
                    return;
                  }
                  const link =
                    book.links.find((l) => l.id === d.link) ||
                    (!d.link
                      ? book.links.find(
                          (l) =>
                            l.from === d.from &&
                            l.to === d.to &&
                            l.label === "Confiance" &&
                            !l.secret &&
                            l.since === m.period,
                        )
                      : undefined);
                  const label = nameOf(m, d.from) + " → " + nameOf(m, d.to);
                  if (
                    confirm(
                      (variant
                        ? "Retenir dans cette variante"
                        : link
                          ? "Actualiser « " + link.label + " »"
                          : "Créer un lien de confiance") +
                        " · " +
                        label +
                        " à " +
                        d.trust +
                        " % ?",
                    )
                  ) {
                    edit((b) =>
                      commitTrust(b, m, { ...d, link: link?.id || "" }),
                    );
                    tell("Confiance mise à jour · " + label);
                  }
                }
          }
        />
        {entry && (
          <Modal title="Conserver ce passage" close={() => inspect(undefined)}>
            <p>{entry.text}</p>
            <Combo
              label="Qui le retient ?"
              options={entry.audience
                .filter(valid)
                .map((k) => [k, nameOf(m, k)])}
              value={who}
              set={choose}
            />
            <small>
              {variant
                ? "Le souvenir reste privé dans ce parcours. Le Lore est partagé entre les parcours."
                : "Seules les personnes présentes dans l’audience sont proposées. Le Lore conservera un témoignage sous silence. Le souvenir reste privé dans la fiche de l’agent."}
            </small>
            <div className="row wrap">
              <button onClick={() => retain("Souvenir")}>
                Ajouter un souvenir
              </button>
              <button disabled={!!variant} onClick={() => retain("Lore")}>
                Créer un témoignage
              </button>
            </div>
          </Modal>
        )}
      </div>
    </div>
  );
}
export function Compare({
  book,
  m,
  open,
}: {
  book: Book;
  m: Meeting;
  open: (k: string) => void;
}) {
  const choices = book.meetings.filter((n) => n.id !== m.id);
  const [key, pick] = useState(m.origin);
  const second = choices.find((s) => s.id === key) || choices[0];
  if (!second)
    return (
      <div className="empty">
        <GitBranch />
        <h2>Créez une variante</h2>
        <p>
          Dans les coulisses d’une réplique, choisissez « Créer une variante ici
          ».
        </p>
      </div>
    );
  let same = 0;
  while (m.events[same] && m.events[same].id === second.events[same]?.id)
    same++;
  return (
    <div className="content">
      <div className="sheet prep">
        <div className="row wrap end">
          <Combo
            label="Comparer avec"
            value={second.id}
            options={choices.map((s) => [s.id, s.title])}
            set={pick}
          />
          <button onClick={() => open(second.id)}>
            Ouvrir cette rencontre
          </button>
        </div>
        <p>
          {same} interventions communes. Les deux colonnes commencent à la
          première différence. Les apartés et consignes sont visibles ici pour
          l’auteur.
        </p>
        <div className="grid">
          {[m, second].map((n) => (
            <article key={n.id}>
              <h2>{n.title}</h2>
              <small>
                {cast(n)
                  .filter((s) => s.present)
                  .map((s) => s.name)
                  .join(" · ")}
              </small>
              {n.events.slice(same).map((e) => (
                <div key={e.id}>
                  <b>{speech(e) ? nameOf(n, e.speaker) : e.kind}</b>
                  <small>
                    {" "}
                    · {e.aim || e.action} · {e.emotion}
                  </small>
                  <p>{e.text}</p>
                  {!publicLine(e) && (
                    <small>
                      Privé ·{" "}
                      {(e.target ? [e.target] : e.audience)
                        .map((k) => nameOf(n, k))
                        .join(", ")}
                    </small>
                  )}
                </div>
              ))}
              <Changes m={n} />
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
