import { relate } from "./evolutionCore";
import { numberLabel } from "./ChangeForm";
import { useState } from "react";
import {
  type Book,
  type Card,
  type Props,
  type Story,
  type Feeling,
  type Frame,
  newCard,
  sentiments,
  temperaments,
  styles,
} from "./model";
import { Combo, Text, Photo, Avatar, Remove } from "./ui";
import { Tick, TimeField, items } from "./Time";
import { bioFields, newFeeling, youth, type BioKey } from "./story";
import { Plus, Users, LockKeyhole } from "lucide-react";
export function ContextEditor({
  book,
  edit,
  c,
  select,
}: Props & { c: Card; select: (v: string) => void }) {
  const [filter, choose] = useState("");
  const [groupName, rename] = useState(""),
    [groupKind, changeKind] = useState("Clan");
  function createGroup() {
    const i = book.cards.length;
    const row = newCard(
      groupName.trim(),
      groupKind.trim(),
      60 + (i % 3) * 310,
      70 + Math.floor(i / 3) * 205,
      "#a4a1ef",
    );
    edit((b) => b.cards.push(row));
    choose(row.kind);
    select(row.id);
    rename("");
  }
  const kind = filter === c.kind ? filter : "";
  const groups = [
    ...new Set(book.cards.map((x) => x.kind).filter(Boolean)),
  ].sort((a, b) => a.localeCompare(b, "fr"));
  const group = c.story;
  function change(delta: Partial<Story>) {
    edit(
      (b) => Object.assign(b.cards.find((x) => x.id === c.id)!.story, delta),
      c.id + Object.keys(delta)[0],
    );
  }
  const linked = book.cards.filter((x) =>
    x.story.members.some((m) => m.who === c.id),
  );
  return (
    <div className="storyStack">
      <details className="storyFrame">
        <summary>Créer un groupe ou une autre fiche</summary>
        <div className="row wrap">
          <Text
            label="Type de groupe"
            placeholder="Clan, famille, clunk…"
            value={groupKind}
            set={changeKind}
          />
          <Text label="Nom de la fiche" value={groupName} set={rename} />
          <button
            disabled={!groupName.trim() || !groupKind.trim()}
            onClick={createGroup}
          >
            <Plus />
            Créer la fiche
          </button>
        </div>
      </details>
      <fieldset className="filters">
        <legend>Type de fiche</legend>
        {["", ...groups].map((k) => (
          <label key={k} className="check">
            <input
              type="radio"
              name="context-kind"
              checked={kind === k}
              onChange={() => {
                choose(k);
                if (k) select(book.cards.find((x) => x.kind === k)!.id);
              }}
            />
            {k || "Toutes"}
          </label>
        ))}
      </fieldset>
      <Combo
        label="Histoire de la fiche"
        value={c.id}
        set={select}
        options={book.cards
          .filter((x) => !kind || x.kind === kind)
          .map((x) => [x.id, x.name + " · " + x.kind])}
      />
      {linked.length > 0 && (
        <div className="row wrap">
          <small>Membre de</small>
          {linked.map((x) => (
            <button
              key={x.id}
              onClick={() => {
                choose("");
                select(x.id);
              }}
            >
              {x.name}
            </button>
          ))}
        </div>
      )}
      <article key={c.id}>
        <div className="row">
          <Avatar c={c} />
          <h2>{c.name}</h2>
        </div>
        <Text
          label="Histoire publique"
          multi
          value={group.public}
          set={(v) => change({ public: v })}
          placeholder="Ce que tout le monde sait…"
        />
        <Text
          label="Histoire interne"
          multi
          value={group.inside}
          set={(inside) => change({ inside })}
          placeholder="Ce que les membres apprennent entre eux…"
        />
        <Text
          label="Cercle restreint"
          multi
          value={group.restricted}
          set={(restricted) => change({ restricted })}
          placeholder="Réservé aux membres désignés ci-dessous"
        />
        <TimeField
          book={book}
          label="Version interne et restreinte connue depuis"
          value={group.since}
          set={(since) => change({ since })}
        />
        <div className="row">
          <LockKeyhole />
          <h3>Notes privées</h3>
        </div>
        <Text
          label="Vérité de l’auteur"
          multi
          value={group.secret}
          set={(secret) => change({ secret })}
        />
        <small>
          Cette vérité reste dans le projet et son export. Elle est exclue des
          répliques et du modèle.
        </small>
      </article>
      <article>
        <h3 className="row">
          <Users />
          Membres · {group.members.length}
        </h3>
        <small>
          Les dates sont incluses. Un ancien membre garde ce qu’il savait à sa
          sortie. Un sujet interne est communicable seulement entre membres
          actifs habilités. Les liens de la carte ne donnent aucun droit.
        </small>
        <Combo
          label="Ajouter un membre"
          blank="Choisir le personnage…"
          value=""
          options={book.cards
            .filter(
              (x) =>
                x.id !== c.id &&
                (x.agent || x.kind === "Personnage") &&
                !group.members.some((m) => m.who === x.id),
            )
            .map((x) => [x.id, x.name])}
          set={(who) => {
            if (who)
              change({
                members: [...group.members, { who, privileged: false }],
              });
          }}
        />
        {group.members.map((m) => {
          const a = book.cards.find((x) => x.id === m.who)!;
          const update = (v: Partial<typeof m>) =>
            change({
              members: group.members.map((item) =>
                item === m ? { ...m, ...v } : item,
              ),
            });
          return (
            <section key={m.who}>
              <div className="row wrap">
                <Avatar c={a} />
                <b className="fill">{a.name}</b>
                <Tick
                  label="Cercle restreint"
                  value={m.privileged}
                  set={(privileged) => update({ privileged })}
                />
                <Remove
                  label={"Retirer " + a.name}
                  action={() =>
                    change({ members: group.members.filter((x) => x !== m) })
                  }
                />
              </div>
              <div className="row wrap">
                <TimeField
                  book={book}
                  label="Entrée"
                  value={m.start}
                  set={(start) =>
                    update({
                      start,
                      end:
                        start !== undefined &&
                        m.end !== undefined &&
                        start > m.end
                          ? start
                          : m.end,
                    })
                  }
                />
                <TimeField
                  book={book}
                  label="Sortie"
                  value={m.end}
                  set={(end) =>
                    update({
                      end,
                      start:
                        end !== undefined &&
                        m.start !== undefined &&
                        m.start > end
                          ? end
                          : m.start,
                    })
                  }
                />
              </div>
            </section>
          );
        })}
      </article>
    </div>
  );
}
type Personal = {
  c: Card;
  book: Book;
  patch: (v: Partial<Card>, key?: string) => void;
};
export function Biography({ book, c, patch }: Personal) {
  const [idea, pick] = useState("");
  const profile = c.story;
  const change = (v: Partial<Story>) =>
    patch({ story: { ...profile, ...v } }, Object.keys(v)[0]);
  const role = c.fields.find((x) => x.name.trim().toLowerCase() === "rôle");
  const chosen = idea ? youth[Number(idea)] : null;
  const aspect = (key: BioKey) => (
    <div className="bioPart" key={key}>
      <Text
        label={bioFields[key]}
        multi
        value={profile[key]}
        set={(v) => change({ [key]: v })}
      />
      <Tick
        label={"Partager · " + bioFields[key]}
        value={profile.shared.includes(key)}
        set={(on) =>
          change({
            shared: on
              ? [...profile.shared, key]
              : profile.shared.filter((k) => k !== key),
          })
        }
      />
    </div>
  );
  return (
    <div className="storyStack">
      <article>
        <div className="row wrap">
          <Avatar c={c} />
          <h2 className="fill">Portrait</h2>
          <Photo value={c.image} set={(image) => patch({ image })} />
        </div>
        <div className="grid">
          <Text
            label="Nom du personnage"
            value={c.name}
            set={(name) => patch({ name }, "name")}
          />
          <Text
            label="Rôle public"
            value={role?.hidden ? "" : role?.value || ""}
            set={(value) =>
              patch(
                {
                  fields: role
                    ? c.fields.map((x) =>
                        x === role ? { ...x, value, hidden: false } : x,
                      )
                    : [
                        ...c.fields,
                        {
                          name: "Rôle",
                          id: crypto.randomUUID(),
                          hidden: false,
                          value,
                        },
                      ],
                },
                "role",
              )
            }
          />
          <Combo
            label="Style"
            value={c.identity.style}
            options={items(styles)}
            set={(style) =>
              patch({
                identity: {
                  ...c.identity,
                  style: style as Card["identity"]["style"],
                },
              })
            }
          />
          <Combo
            label="Tempérament"
            value={c.identity.temperament}
            options={items(temperaments)}
            set={(temperament) =>
              patch({
                identity: {
                  ...c.identity,
                  temperament: temperament as Card["identity"]["temperament"],
                },
              })
            }
          />
        </div>
        <Text
          label="Salutation"
          value={c.voice}
          set={(voice) => patch({ voice }, "voice")}
        />
        <small>
          Les textes cochés pourront être dits et envoyés au modèle. Les autres
          restent dans les coulisses.
        </small>
        {aspect("appearance")}
      </article>
      <article>
        <h2>Parcours</h2>
        <Combo
          label="Inspiration pour la jeunesse"
          value={idea}
          blank="Écrire librement"
          options={youth.map(([n], i) => [String(i), n])}
          set={pick}
        />
        {chosen && (
          <div className="excerpt">
            <p>{chosen[1]}</p>
            <div className="row wrap">
              <button
                onClick={() =>
                  change({
                    youth: [profile.youth, chosen[1]].filter(Boolean).join(" "),
                  })
                }
              >
                <Plus />
                Ajouter ce souvenir
              </button>
              <button
                disabled={c.traits[chosen[2]] >= 5}
                onClick={() =>
                  patch({
                    traits: {
                      ...c.traits,
                      [chosen[2]]: c.traits[chosen[2]] + 1,
                    },
                  })
                }
              >
                Suggestion · {chosen[2]} +1
              </button>
            </div>
          </div>
        )}
        {aspect("youth")}
        <TimeField
          book={book}
          label="Biographie adulte disponible à partir de"
          value={profile.adultFrom}
          set={(adultFrom) => change({ adultFrom })}
        />
        <small>
          Avant ce repère, seule la jeunesse est accessible parmi les textes
          biographiques.
        </small>
        {(
          ["education", "life", "hire", "values", "joy", "regret"] as BioKey[]
        ).map(aspect)}
      </article>
    </div>
  );
}
export function Sentiments({
  frame,
  c,
  book,
  edit,
  target,
  setTarget,
}: Props & {
  frame: Frame;
  c: Card;
  target: string;
  setTarget: (k: string) => void;
}) {
  const people = book.cards.filter((x) => x.id !== c.id && x.agent);
  const other = people.find((p) => p.id === target) || people[0];
  if (!other) return <p>Créez un second personnage pour définir un lien.</p>;
  const from = c.id,
    to = other.id;
  const link = book.feelings.find((x) => x.from === from && x.to === to);
  const reverse = book.feelings.find((x) => x.to === from && x.from === to);
  const f = link || newFeeling(from, to);
  const current = relate(book, from, to, frame);
  function patch(delta: Partial<Feeling>, key?: string) {
    edit(
      (b) => {
        const row = b.feelings.find((x) => x.from === from && x.to === to);
        if (row) Object.assign(row, delta);
        else b.feelings.push({ ...f, ...delta });
      },
      key && from + to + key,
    );
  }
  return (
    <div className="storyStack">
      <Combo
        label="Sentiments envers"
        options={people.map((x) => [x.id, x.name])}
        value={to}
        set={setTarget}
      />
      <article>
        <div className="row wrap">
          <Avatar c={c} />
          <h2 className="fill">
            {c.name} → {other.name}
          </h2>
          {link ? (
            <Remove
              label="Effacer ces sentiments"
              action={() =>
                edit(
                  (b) =>
                    (b.feelings = b.feelings.filter(
                      (x) => !(x.from === from && x.to === to),
                    )),
                )
              }
            />
          ) : (
            <button onClick={() => patch({})}>Créer le lien</button>
          )}
        </div>
        <small>
          {link
            ? "Ces sentiments agissent dans ce sens uniquement. Les intensités sont communiquées au modèle quand ces personnages se parlent."
            : "Valeurs proposées. Le lien sera enregistré à la première modification."}
        </small>
        <Text
          label="Histoire de leur relation"
          multi
          value={f.context}
          set={(context) => patch({ context }, "context")}
        />
        <Tick
          label="Autoriser ce récit dans les dialogues avec cette personne"
          value={f.share}
          set={(share) => patch({ share })}
        />
        <TimeField
          book={book}
          label="Lien actif à partir de"
          value={f.since}
          set={(since) => patch({ since })}
        />
        <small>
          Les curseurs règlent le point de départ. La flèche indique la valeur
          après les changements retenus à la date choisie.
        </small>
        <div className="feelings">
          {sentiments.map((k) => (
            <label key={k}>
              <span>
                {k}
                <b>
                  {f.values[k]} / 5
                  {current[k] !== f.values[k]
                    ? " → " + numberLabel(current[k])
                    : ""}
                </b>
              </span>
              <input
                aria-label={k}
                type="range"
                min={0}
                max={5}
                value={f.values[k]}
                onChange={(e) =>
                  patch({ values: { ...f.values, [k]: +e.target.value } }, k)
                }
              />
            </label>
          ))}
        </div>
      </article>
      <article>
        <h3>
          {other.name} → {c.name}
        </h3>
        <small>
          {reverse
            ? sentiments.map((k) => k + " " + reverse.values[k]).join(" · ")
            : "Aucun sentiment défini dans ce sens."}
        </small>
      </article>
    </div>
  );
}
