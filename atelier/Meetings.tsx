import { atDate } from "./evolution";
import { FrameControls, Chronicle, Viewpoint } from "./Time";
import { asOf } from "./story";
import { useState } from "react";
import {
  CalendarDays,
  GitBranch,
  Drama,
  Plus,
  UsersRound,
  BookOpen,
} from "lucide-react";
import {
  type Book,
  type Meeting,
  type Seat,
  type Props,
  type Scene,
  aims,
  paragraphs,
  canTell,
  visibleFact,
} from "./model";
import { Avatar, Text, NumberBox, Combo, Library, matches } from "./ui";
import { draftMeeting, crate, invitation, baseline } from "./round";
import { Room } from "./Room";

type View =
  | { page: "prep"; draft: Meeting }
  | { page: "timeline" }
  | { page: "live"; key: string };
type Nav = {
  focus: (id: string) => void;
  openScene: (key: string) => void;
  openAgents: () => void;
};
export function Meetings({
  book,
  edit,
  seed,
  initialTrial,
  selected,
  focus,
  openScene,
  openAgents,
}: Props & Nav & { initialTrial?: Meeting; seed?: Scene; selected: string }) {
  const [query, search] = useState("");
  const [view, set] = useState<View>(() =>
    initialTrial
      ? { page: "prep", draft: initialTrial }
      : seed
        ? { page: "prep", draft: draftMeeting(book, seed) }
        : { page: "live", key: selected },
  );
  const m =
    view.page === "live"
      ? book.meetings.find((k) => k.id === view.key) || book.meetings[0]
      : undefined;
  function open(key: string) {
    focus(key);
    set({ page: "live", key });
  }
  const create = () => set({ page: "prep", draft: draftMeeting(book) });
  const launch = (draft: Meeting) => {
    const frame = { ...draft.frame, at: atDate(book, draft.frame) };
    const next = {
      ...draft,
      frame,
      bonds: baseline(book, { ...draft, frame }),
    };
    edit((b) => b.meetings.unshift(next));
    open(next.id);
  };
  const example =
    book.scenes.some((s) => s.id === "eighth_crate_draft") &&
    crate(book).seats.length >= 2;
  const demo = example && (
    <button onClick={() => set({ page: "prep", draft: crate(book) })}>
      <BookOpen />
      Essayer La huitième caisse
    </button>
  );
  return (
    <>
      <Library title="Rencontres" query={query} set={search} create={create}>
        <button className="block" onClick={() => set({ page: "timeline" })}>
          <CalendarDays />
          Chronologie <small>{book.timeline.length}</small>
        </button>
        <hr />
        {book.meetings
          .filter((n) => matches(n.title + " " + n.place, query))
          .map((n) => (
            <button
              key={n.id}
              className={"item" + (m === n ? " active" : "")}
              onClick={() => open(n.id)}
            >
              {n.origin ? <GitBranch /> : <UsersRound />}
              <span>
                {n.title}
                <small>
                  {n.seats.length} invités · {n.events.length} interventions
                </small>
              </span>
            </button>
          ))}
        {book.meetings.length > 0 && demo}
        {!book.meetings.length && (
          <p>
            Les rencontres et leurs variantes seront conservées dans ce projet.
          </p>
        )}
      </Library>
      {view.page === "prep" ? (
        <Setup
          {...{ book, launch, openAgents }}
          initial={view.draft}
          key={view.draft.id}
          close={() => open(selected)}
        />
      ) : view.page === "timeline" ? (
        <Chronology {...{ book, edit }} close={() => open(selected)} />
      ) : m ? (
        <Room key={m.id} {...{ book, edit, m, open, openScene, create }} />
      ) : (
        <div className="empty roomHome">
          <Drama />
          <h1>Table ronde</h1>
          <p>
            Réunissez vos personnages, donnez à chacun une intention et observez
            ce qui se passe. Vous pourrez interrompre la discussion, jouer un
            rôle et essayer une autre issue.
          </p>
          <div className="row wrap">
            <button className="primary" onClick={create}>
              <Plus />
              Nouvelle rencontre
            </button>
            {demo}
          </div>
          <small>
            Les essais restent séparés de votre œuvre jusqu’à votre validation.
          </small>
          <button className="subtle" onClick={() => set({ page: "timeline" })}>
            <CalendarDays />
            Chronologie
          </button>
        </div>
      )}
    </>
  );
}
function Setup({
  book,
  initial,
  launch,
  close,
  openAgents,
}: {
  book: Book;
  initial: Meeting;
  launch: (m: Meeting) => void;
  close: () => void;
  openAgents: () => void;
}) {
  const [m, set] = useState(initial);
  const patch = (delta: Partial<Meeting>) =>
    set((old) => ({ ...old, ...delta }));
  const guests = book.cards.filter((c) => c.agent);
  const here = m.seats.filter((s) => s.present);
  const valid = m.title.trim() && m.topic.trim() && here.length >= 2;
  const facts = paragraphs(asOf(book, m.frame?.at));
  function seat(k: string, v: Partial<Seat>) {
    patch({ seats: m.seats.map((s) => (s.who === k ? { ...s, ...v } : s)) });
  }
  return (
    <div className="workspace round">
      <div className="bar row wrap">
        <div className="fill">
          <div className="eyebrow">Table ronde · Préparation</div>
          <h1>Réunir les personnages</h1>
        </div>
        <button aria-label="Annuler la préparation" onClick={close}>
          Annuler
        </button>
        <button className="primary" disabled={!valid} onClick={() => launch(m)}>
          Commencer
        </button>
      </div>
      <div className="content">
        <div className="sheet prep">
          <div className="row wrap">
            <Combo
              label="Scène liée"
              blank="Discussion indépendante"
              value={m.scene}
              options={book.scenes.map((s) => [s.id, s.title])}
              set={(v) => {
                const linked = book.scenes.find((s) => s.id === v);
                const draft = draftMeeting(book, linked);
                patch({
                  scene: v,
                  period: draft.period,
                  ...(linked
                    ? {
                        title: draft.title,
                        topic: draft.topic,
                        seats: draft.seats.map(
                          (s) => m.seats.find((x) => x.who === s.who) || s,
                        ),
                      }
                    : {}),
                });
              }}
            />
            <Text
              label="Titre de la rencontre"
              value={m.title}
              set={(title) => patch({ title })}
            />
          </div>
          <small>
            Choisir une scène reprend son titre et ses invités. Les notes et le
            dialogue de la scène restent hors de la discussion. La rencontre
            sera enregistrée au démarrage.
          </small>
          <div className="row wrap">
            <Text
              label="Lieu"
              placeholder="Bureau du dispensaire"
              value={m.place}
              set={(place) => patch({ place })}
            />
            <Text
              label="Moment"
              placeholder="À la relève"
              value={m.moment}
              set={(moment) => patch({ moment })}
            />
            <NumberBox
              label="Chapitre (0 si libre)"
              value={m.period}
              set={(period) => patch({ period })}
            />
            <Text
              label="Ambiance"
              value={m.tone}
              set={(tone) => patch({ tone })}
            />
          </div>
          <FrameControls
            book={book}
            frame={m.frame || {}}
            set={(frame) => patch({ frame })}
          />
          <Text
            label="Sujet public"
            multi
            value={m.topic}
            placeholder="Quelle est la question à trancher ?"
            set={(topic) => patch({ topic })}
          />
          <div className="row wrap">
            <h2 className="fill">Distribution</h2>
            <strong>
              {here.length} en salle · {m.seats.length} invités
            </strong>
          </div>
          {guests.length < 2 && (
            <button onClick={openAgents}>Créer des agents</button>
          )}
          <small>
            Une intention guide le jeu. L’objectif privé favorise les sujets
            proches et ne sera pas envoyé au modèle. Décochez la présence pour
            préparer une entrée en cours de séance.
          </small>
          <div className="grid seatGrid">
            {guests.map((c) => {
              const a = m.seats.find((s) => s.who === c.id);
              return (
                <article key={c.id} className={a ? "invited" : ""}>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={!!a}
                      onChange={() =>
                        patch({
                          seats: a
                            ? m.seats.filter((s) => s !== a)
                            : [...m.seats, invitation(c)],
                        })
                      }
                    />
                    <Avatar c={c} />
                    <strong>{c.name}</strong>
                  </label>
                  {a && (
                    <>
                      <Combo
                        label={"Intention · " + c.name}
                        value={a.aim}
                        options={aims.map((x) => [x, x])}
                        set={(v) => seat(c.id, { aim: v as Seat["aim"] })}
                      />
                      <Text
                        multi
                        label={"Objectif privé · " + c.name}
                        value={a.goal}
                        set={(goal) => seat(c.id, { goal })}
                      />
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={a.present}
                          onChange={() => seat(c.id, { present: !a.present })}
                        />
                        Présence au départ
                      </label>
                    </>
                  )}
                </article>
              );
            })}
          </div>
          <details>
            <summary>
              Vérifier les connaissances · {facts.length} sujets du Lore
            </summary>
            <small>
              Point de vue de l’auteur. Les secrets réservés aux confidents
              restent protégés en public.
            </small>
            {m.seats.map((s) => {
              const actor = guests.find((x) => x.id === s.who);
              const list = facts.filter((f) => visibleFact(f, s.who));
              return (
                <div key={s.who}>
                  <b>{s.name}</b>
                  {actor && (
                    <Viewpoint
                      book={book}
                      c={actor}
                      frame={m.frame || {}}
                      audience={here
                        .filter((x) => x.who !== s.who)
                        .map((x) => x.who)}
                    />
                  )}
                  {list.length ? (
                    list.map((f) => (
                      <p key={f.id}>
                        {f.title} ·{" "}
                        {f.known.find((x) => x.who === s.who)?.level} ·{" "}
                        {canTell(f, s.who) ? "Parole publique" : "Restreint"}
                      </p>
                    ))
                  ) : (
                    <p>Aucun savoir renseigné dans Lore.</p>
                  )}
                </div>
              );
            })}
          </details>
          {!valid && (
            <p role="status">
              Indiquez un titre, un sujet et au moins deux personnages présents.
            </p>
          )}
          <button
            className="primary"
            disabled={!valid}
            onClick={() => launch(m)}
          >
            <Drama />
            Ouvrir la séance
          </button>
        </div>
      </div>
    </div>
  );
}
function Chronology({ book, edit, close }: Props & { close: () => void }) {
  return (
    <div className="workspace round">
      <div className="bar row wrap">
        <h1 className="fill">Chronologie</h1>
        <button onClick={close}>Retour aux rencontres</button>
      </div>
      <div className="content">
        <div className="sheet">
          <Chronicle {...{ book, edit }} />
        </div>
      </div>
    </div>
  );
}
