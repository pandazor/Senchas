import { dayAt } from "./worldModel";
import { useState } from "react";
import {
  visibleFact,
  paragraphs,
  type Book,
  type Card,
  type Frame,
  type Props,
  calendars,
  policies,
  freedoms,
  emotions,
  id,
  type Witness,
  type Source,
} from "./model";
import {
  actorAt,
  asOf,
  contextFor,
  dayOf,
  dateLabel,
  orderOf,
  unitOf,
  occasions,
  type Milestone,
} from "./story";
import { Combo, Text, Remove } from "./ui";
import { BookOpen, CalendarPlus, LockKeyhole, Eye } from "lucide-react";

export const items = (names: readonly string[]) =>
  names.map((n): [string, string] => [n, n]);
export function Tick({
  label,
  value,
  set,
}: {
  label: string;
  value: boolean;
  set: (v: boolean) => void;
}) {
  return (
    <label className="check">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
      {label}
    </label>
  );
}
export function TimeField({
  book,
  label,
  value,
  set,
  required = false,
}: {
  book?: Book;
  label: string;
  value?: number;
  set: (v?: number) => void;
  required?: boolean;
}) {
  const date = book?.clock === "Date";
  const format = (n?: number) =>
    n === undefined
      ? ""
      : date && String(n).length === 8
        ? String(n).replace(/^(....)(..)(..)$/, "$1-$2-$3")
        : String(n);
  return (
    <label>
      {label}
      <input
        type={date ? "date" : "number"}
        key={value}
        defaultValue={format(value)}
        placeholder={required ? "0" : "Non renseigné"}
        step={1}
        onBlur={(e) => {
          const field = e.currentTarget;
          const n = field.value
            ? Number(date ? field.value.replaceAll("-", "") : field.value)
            : undefined;
          if (
            (n !== undefined && !Number.isSafeInteger(n)) ||
            (required && n === undefined) ||
            field.validity.badInput
          ) {
            field.value = format(value);
            return;
          }
          if (n !== value) set(n);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}
export function FrameControls({
  book,
  frame,
  set,
}: {
  book: Book;
  frame: Frame;
  set: (v: Frame) => void;
}) {
  const current = book.worlds.find((w) => w.path === frame.path);
  const dates = orderOf(book).filter(
    (e) => current?.source !== "dur" || dayOf(e) <= 10,
  );
  const match = dates.find((e) => dayOf(e) === frame.at);
  return (
    <>
      <div className="row wrap evoOptions">
        <Combo
          label="Parcours"
          value={frame.path || "main"}
          options={book.tracks.map((t) => [t.id, t.name])}
          set={(path) =>
            set({
              ...frame,
              path,
              at: book.worlds.some((w) => w.path === path)
                ? undefined
                : frame.at,
            })
          }
        />
        <Combo
          label="Évolution des personnages"
          value={frame.policy || "Auteur"}
          options={items(policies)}
          set={(v) => set({ ...frame, policy: v as Frame["policy"] })}
        />
      </div>
      <small>
        {frame.freedom === "Documentaire" || frame.freedom === "Uchronie"
          ? "Aucune évolution proposée dans cet essai."
          : frame.policy === "Bac à sable"
            ? "Les échanges ne créent aucun souvenir ni changement durable."
            : frame.policy === "Autonome"
              ? "Les effets mineurs sont retenus automatiquement et restent réversibles. Les autres attendent votre accord."
              : "Les changements attendent votre accord dans Évolution."}
      </small>
      <div className="row wrap timeRow">
        <Combo
          label="Moment du récit"
          value={frame.at === undefined ? "" : match?.id || "custom"}
          blank={
            current
              ? "Simulation · " + dateLabel(book, dayAt(current))
              : "Fin de la chronologie"
          }
          options={[
            ...dates.map((e): [string, string] => [
              e.id,
              dateLabel(book, dayOf(e)) + " · " + e.title,
            ]),
            ...(frame.at !== undefined && !match
              ? [["custom", dateLabel(book, frame.at)] as [string, string]]
              : []),
          ]}
          set={(v) => {
            const e = dates.find((x) => x.id === v);
            set({ ...frame, at: e ? dayOf(e) : undefined });
          }}
        />
        <TimeField
          book={book}
          label={unitOf(book) + " du récit"}
          value={frame.at}
          set={(at) => set({ ...frame, at })}
        />
        <Combo
          label="Liberté du récit"
          value={frame.freedom || "Interprétation"}
          options={items(freedoms)}
          set={(v) => set({ ...frame, freedom: v as Frame["freedom"] })}
        />
      </div>
      <Combo
        label="Circonstances"
        value={frame.occasion || ""}
        options={items(occasions)}
        blank="Discussion libre"
        set={(occasion) => set({ ...frame, occasion })}
      />
      {frame.freedom === "Documentaire" ? (
        <small>
          Lecture locale des extraits autorisés, avec leurs références. Sans
          appel à l’IA.
        </small>
      ) : frame.freedom === "Uchronie" ? (
        <small>
          En improvisation IA, les divergences sont permises à titre
          d’hypothèses. Elles restent dans l’essai.
        </small>
      ) : null}
    </>
  );
}
export function Viewpoint({
  book,
  c,
  frame,
  audience = [],
  open = false,
}: {
  book: Book;
  c: Card;
  frame: Frame;
  audience?: string[];
  open?: boolean;
}) {
  const { known, spoken } = contextFor(book, c, frame, audience);
  const lore = paragraphs(asOf(book, frame.at)).flatMap((p) => {
    const k = p.known.find((x) => x.who === c.id),
      text = visibleFact(p, c.id);
    return k && text
      ? [
          {
            key: p.id,
            text,
            info: [
              k.level,
              k.learned !== undefined ? dateLabel(book, k.learned) : "",
              k.via,
              k.source,
              k.share,
            ]
              .filter(Boolean)
              .join(" · "),
          },
        ]
      : [];
  });
  const mem = actorAt(c, frame.at).identity.memories;

  return (
    <details className="viewpoint" open={open || undefined}>
      <summary>
        Ce que sait {c.name} · {known.length + mem.length + lore.length}{" "}
        éléments
      </summary>
      <small>
        {dateLabel(book, frame.at)} · {spoken.length} extraits proposés avant la
        question. Les termes du dialogue affinent la sélection.
      </small>
      {(mem.length > 0 || lore.length > 0) && (
        <details>
          <summary>
            Pourquoi sait-il cela ? · Lore et souvenirs de la fiche ·{" "}
            {lore.length + mem.length}
          </summary>
          <small>
            Vue de l’auteur. La diffusion dépend du droit de parole et de la
            question. En documentaire, seuls les documents sont cités.
          </small>
          {lore.map(({ key, text, info }) => (
            <div className="evidence" key={key}>
              <small>{info}</small>
              <strong>Lore · version connue</strong>
              <p>{text}</p>
            </div>
          ))}
          {mem.map((m) => (
            <div className="evidence" key={m.id}>
              <strong>Souvenir · {m.share}</strong>
              <p>{m.text}</p>
            </div>
          ))}
        </details>
      )}
      {!known.length && !mem.length && !lore.length && (
        <p>
          Ajoutez une biographie, un contexte ou un témoignage pour donner des
          repères à ce personnage.
        </p>
      )}
      {known.map((x, i) => (
        <div className="evidence" key={i}>
          <strong>
            {x.allowed && (frame.freedom !== "Documentaire" || x.document) ? (
              <Eye />
            ) : (
              <LockKeyhole />
            )}{" "}
            {x.reason}
          </strong>
          <small>
            {x.allowed
              ? frame.freedom === "Documentaire" && !x.document
                ? "Hors documents"
                : "Communicable"
              : "Connu, gardé sous silence"}
            {x.source && " · " + x.source}
            {x.confidence !== undefined &&
              " · certitude " + x.confidence + "/5"}
          </small>
          <p>
            {x.text.slice(0, 320)}
            {x.text.length > 320 ? "…" : ""}
          </p>
        </div>
      ))}
    </details>
  );
}
export function Chronicle({
  book,
  edit,
  at,
  onDate,
}: Props & { at?: number; onDate?: (n: number) => void }) {
  const [selected, select] = useState(""),
    [reader, read] = useState(false),
    [cursor, seek] = useState<number>();
  const dates = orderOf(book);
  const moment =
    dates.find((e) => e.id === selected) ||
    dates.find((e) => dayOf(e) === at) ||
    dates.at(-1);
  function add() {
    const last = dates.at(-1);
    const at =
      book.clock === "Date"
        ? Number(new Date().toISOString().slice(0, 10).replaceAll("-", ""))
        : last
          ? dayOf(last) + 1
          : 1;
    const e: Milestone = {
      id: id(),
      title: "Nouvel événement",
      text: "",
      at,
      period: book.clock === "Chapitre" ? Math.max(0, at) : 0,
      place: "",
      moment: "",
    };
    edit((b) => b.timeline.push(e));
    select(e.id);
    read(false);
  }
  return (
    <div className="storyStack">
      <div className="row wrap">
        <Combo
          label="Unité de la chronologie"
          value={book.clock}
          options={items(calendars)}
          set={(clock) => edit((b) => (b.clock = clock as Book["clock"]))}
        />
        {book.clock === "Calendrier imaginaire" && (
          <Text
            label="Nom de l’unité"
            value={book.unit}
            set={(v) => edit((b) => (b.unit = v), "unit")}
          />
        )}
        <button onClick={add}>
          <CalendarPlus />
          Ajouter un événement
        </button>
      </div>
      <small>
        Unité commune au projet. Changer d’unité conserve les nombres. Pour une
        date complète, le nombre est au format AAAAMMJJ.
      </small>
      {dates.length > 0 && (
        <>
          <div className="row wrap">
            <button aria-pressed={!reader} onClick={() => read(false)}>
              Auteur
            </button>
            <button aria-pressed={reader} onClick={() => read(true)}>
              Lecteur
            </button>
            {reader && (
              <TimeField
                book={book}
                label="Lecture jusqu’au repère"
                value={cursor}
                set={seek}
              />
            )}
          </div>
          {reader ? (
            <>
              {!dates.some(
                (e) =>
                  e.reveal !== undefined && e.reveal <= (cursor ?? Infinity),
              ) && <p>Aucune révélation au lecteur à ce stade.</p>}
              {dates
                .filter(
                  (e) =>
                    e.reveal !== undefined && e.reveal <= (cursor ?? Infinity),
                )
                .sort((a, b) => a.reveal! - b.reveal!)
                .map((e) => (
                  <article key={e.id}>
                    <small>{dateLabel(book, e.reveal)}</small>
                    <h3>{e.title}</h3>
                    <p>{e.text}</p>
                  </article>
                ))}
            </>
          ) : (
            <>
              <div className="moments">
                {dates.map((e) => (
                  <button
                    key={e.id}
                    aria-pressed={moment === e}
                    onClick={() => select(e.id)}
                  >
                    <small>{dateLabel(book, dayOf(e))}</small>
                    {e.title || "Sans titre"}
                  </button>
                ))}
              </div>
              {moment && onDate && (
                <button
                  className="dateChoice"
                  disabled={dayOf(moment) === at}
                  onClick={() => onDate(dayOf(moment))}
                >
                  {dayOf(moment) === at
                    ? "Moment retenu pour l’essai"
                    : "Placer l’essai à ce moment"}{" "}
                  · {dateLabel(book, dayOf(moment))}
                </button>
              )}
              {moment && (
                <EventEditor key={moment.id} {...{ book, edit }} e={moment} />
              )}
            </>
          )}
        </>
      )}
      {!dates.length && (
        <p>
          Les événements de l’auteur et ceux retenus dans le bilan des
          rencontres apparaîtront ici.
        </p>
      )}
    </div>
  );
}
function EventEditor({ book, edit, e }: Props & { e: Milestone }) {
  const patch = (delta: Partial<Milestone>) =>
    edit(
      (b) =>
        Object.assign(
          b.timeline.find((x) => x.id === e.id)!,
          delta,
        ),
      e.id + Object.keys(delta)[0],
    );
  const rows = e.witnesses || [];
  const at = dayOf(e);
  return (
    <article>
      <div className="row wrap">
        <Text
          label="Événement"
          value={e.title}
          set={(title) => patch({ title })}
        />
        <TimeField
          book={book}
          label="Quand le fait se produit"
          required
          value={at}
          set={(n) =>
            patch({
              at: n,
              ...(book.clock === "Chapitre"
                ? { period: Math.max(n || 0, 0) }
                : {}),
            })
          }
        />
        <Remove
          label="Retirer de la chronologie"
          action={() =>
            edit((b) => (b.timeline = b.timeline.filter((x) => x.id !== e.id)))
          }
        />
      </div>
      <div className="row wrap">
        <Text label="Lieu" value={e.place} set={(place) => patch({ place })} />
        <Text
          label="Moment"
          value={e.moment}
          set={(moment) => patch({ moment })}
        />
      </div>
      <Text
        label="Fait de référence · auteur"
        multi
        value={e.text}
        set={(text) => patch({ text })}
      />
      <div className="row wrap">
        <TimeField
          book={book}
          label="Révélation au lecteur"
          value={e.reveal}
          set={(reveal) => patch({ reveal })}
        />
        <TimeField
          book={book}
          label="Diffusion publique du fait"
          value={e.published}
          set={(published) => patch({ published })}
        />
      </div>
      <small>
        Une date vide garde le texte privé. La révélation au lecteur ne donne
        aucun savoir aux personnages. La diffusion publique partage le fait au
        plus tôt le jour où il se produit.
      </small>
      <h3>Mémoires individuelles</h3>
      {rows.map((w) => {
        const set = (v: Partial<Witness>) =>
          patch({ witnesses: rows.map((x) => (x === w ? { ...w, ...v } : x)) });
        return (
          <section key={w.who}>
            <div className="row wrap">
              <b className="fill">
                {book.cards.find((c) => c.id === w.who)?.name}
              </b>
              <TimeField
                book={book}
                required
                label="Appris au repère"
                value={w.learned}
                set={(learned) => set({ learned })}
              />
              <Remove
                label="Retirer ce témoignage"
                action={() => patch({ witnesses: rows.filter((x) => x !== w) })}
              />
            </div>
            {w.learned < at && (
              <small className="alert">
                Ce souvenir ne sera disponible qu’à partir de l’événement.
              </small>
            )}
            <Text
              label="Sa version des faits"
              multi
              value={w.text}
              set={(text) => set({ text })}
            />
            <div className="row wrap">
              <Text
                label="Sa source"
                value={w.source}
                set={(source) => set({ source })}
              />
              <Combo
                label="Émotion associée"
                value={w.emotion}
                options={items(emotions)}
                set={(emotion) =>
                  set({ emotion: emotion as Witness["emotion"] })
                }
              />
              <label>
                Certitude · {w.confidence}/5
                <input
                  type="range"
                  min="0"
                  max="5"
                  value={w.confidence}
                  onChange={(event) => set({ confidence: +event.target.value })}
                />
              </label>
            </div>
            <Tick
              label="Peut en parler et citer sa source"
              value={w.share}
              set={(share) => set({ share })}
            />
          </section>
        );
      })}
      <Combo
        label="Ajouter un témoin"
        blank="Choisir le personnage…"
        value=""
        options={book.cards
          .filter((c) => c.agent && !rows.some((w) => w.who === c.id))
          .map((c) => [c.id, c.name])}
        set={(who) => {
          if (who)
            patch({
              witnesses: [
                ...rows,
                {
                  who,
                  text: "",
                  learned: at,
                  source: "",
                  confidence: 3,
                  emotion: "Calme",
                  share: false,
                },
              ],
            });
        }}
      />
    </article>
  );
}
export function Sources({ book, edit }: Props) {
  const [selected, select] = useState("");
  const d = book.sources.find((x) => x.id === selected) || book.sources[0];
  function add() {
    const s: Source = {
      id: id(),
      title: "Nouvelle source",
      author: "",
      origin: "",
      text: "",
      readers: [],
      everyone: false,
      share: false,
    };
    edit((b) => b.sources.push(s));
    select(s.id);
  }
  const patch = (v: Partial<Source>) =>
    edit(
      (b) =>
        Object.assign(
          b.sources.find((x) => x.id === d.id)!,
          v,
        ),
      d.id + Object.keys(v)[0],
    );
  return (
    <div className="storyStack">
      <div className="row wrap">
        {d && (
          <Combo
            label="Bibliothèque"
            options={book.sources.map((x) => [x.id, x.title])}
            value={d.id}
            set={select}
          />
        )}
        <button onClick={add}>
          <BookOpen />
          Ajouter une source
        </button>
      </div>
      {d ? (
        <article key={d.id}>
          <div className="row wrap">
            <Text
              label="Titre du document"
              value={d.title}
              set={(title) => patch({ title })}
            />
            <Text
              label="Auteur du document"
              value={d.author}
              set={(author) => patch({ author })}
            />
            <Remove
              label="Supprimer la source"
              action={() =>
                edit(
                  (b) => (b.sources = b.sources.filter((x) => x.id !== d.id)),
                )
              }
            />
          </div>
          <div className="row wrap">
            <Text
              label="Provenance, page ou cote"
              value={d.origin}
              set={(origin) => patch({ origin })}
            />
            <TimeField
              book={book}
              label="Disponible à partir de"
              value={d.at}
              set={(at) => patch({ at })}
            />
          </div>
          <Text
            label="Extraits du document"
            multi
            value={d.text}
            set={(text) => patch({ text })}
          />
          <small>
            Séparez les passages par une ligne vide. La recherche locale
            sélectionne les extraits liés à la question.
          </small>
          <Tick
            label="Accessible à tous les personnages"
            value={d.everyone}
            set={(everyone) => patch({ everyone })}
          />
          {!d.everyone && (
            <div className="row wrap">
              {book.cards
                .filter((c) => c.agent)
                .map((c) => (
                  <Tick
                    key={c.id}
                    label={c.name}
                    value={d.readers.includes(c.id)}
                    set={(on) =>
                      patch({
                        readers: on
                          ? [...d.readers, c.id]
                          : d.readers.filter((x) => x !== c.id),
                      })
                    }
                  />
                ))}
            </div>
          )}
          <Tick
            label="Autoriser les lecteurs à citer ce texte et à le transmettre au modèle"
            value={d.share}
            set={(share) => patch({ share })}
          />
        </article>
      ) : (
        <p>
          Ajoutez un extrait de livre, une lettre ou un registre. Chaque
          personnage pourra citer les documents qui lui sont accessibles à la
          date choisie.
        </p>
      )}
    </div>
  );
}
