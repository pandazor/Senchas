import { TimeField } from "./Time";
import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import {
  backgrounds,
  traits,
  triggers,
  id,
  type Card,
  type Identity,
  type Props,
  paragraphs,
  levels,
  type Knowledge,
  visibleFact,
  emotions,
} from "./model";
import { Combo, Text, Remove, Modal } from "./ui";
import { Account } from "./Knowledge";
type Aspect = (typeof backgrounds)[number];
const examples: Record<Aspect, string[]> = {
  Passé: [
    "A grandi sur une station minière",
    "A survécu au siège de sa ville",
    "Ancien contrebandier",
  ],
  Éducation: [
    "Autodidacte",
    "Académie militaire",
    "Élevé dans une communauté religieuse",
  ],
  Convictions: [
    "Très croyant",
    "Aime l’argent",
    "Déteste la politique",
    "Place la vie avant les lois",
    "Ne jure que par la science",
  ],
  Expertise: [
    "Médecine d’urgence",
    "Diplomatie",
    "Marché noir",
    "Réparation de moteurs",
  ],
  Ambitions: [
    "Fonder sa propre guilde",
    "Retrouver sa famille",
    "Rembourser ses dettes",
  ],
  Priorité: [
    "Sauver les patients",
    "Protéger l’équipage",
    "S’enrichir à tout prix",
  ],
  Préoccupation: [
    "Le manque de médicaments",
    "Une trahison possible",
    "Un proche disparu",
  ],
  Peurs: ["Perdre le contrôle", "Être abandonné", "Ne plus être utile"],
  Contradictions: [
    "Prêche la sobriété mais adore le luxe",
    "Courageux en public, anxieux en privé",
  ],
  "Limites morales": [
    "Refuse de livrer un innocent",
    "Ne rompt jamais un serment",
  ],
  "Sources habituelles": [
    "Registres de réception",
    "Personnel médical",
    "Informateurs de la guilde",
    "Rumeurs des quais",
  ],
  Inspirations: [
    "Kant · primauté du devoir",
    "Platon · quête du juste",
    "Freud · conflits intérieurs",
    "Keynes · intervention publique",
    "Adam Smith · échanges et spécialisation",
  ],
  "Exemples de dialogue": [
    "Patron… on va avoir un problème.",
    "Gardons-nous de conclure trop vite.",
    "Je vous écoute. Faites vite, les blessés attendent.",
  ],
};
type Person = Props & {
  c: Card;
  patch: (v: Partial<Card>, key?: string) => void;
};
type SetIdentity = (v: Partial<Identity>) => void;
export function Foundations({
  c,
  book,
  edit,
  patch,
  inspection,
}: Person & { inspection?: { fact: string } }) {
  const bio = useRef<HTMLDetailsElement>(null),
    sources = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!inspection) return;
    const panel = inspection.fact ? sources.current : bio.current;
    if (panel) {
      panel.open = true;
      if (inspection.fact)
        choose(inspection.fact === "first" ? "" : inspection.fact);
      panel.querySelector("summary")?.focus();
      panel.scrollIntoView({ block: "start" });
    }
  }, [inspection]);
  const [aspect, select] = useState<Aspect>("Priorité");
  const [fact, choose] = useState("");
  const p = c.identity,
    facts = paragraphs(book),
    current =
      facts.find((k) => k.id === fact) ||
      facts.find((k) => visibleFact(k, c.id)) ||
      facts[0];
  const known = facts.filter((x) => visibleFact(x, c.id));
  const row: Knowledge = current?.known.find((k) => k.who === c.id) || {
    who: c.id,
    level: "Ignore",
    version: "",
  };
  const set = (v: Partial<Identity>, key?: string) =>
    patch({ identity: { ...p, ...v } }, key);
  function write(value: string) {
    set({ background: { ...p.background, [aspect]: value } }, aspect);
  }
  function update(delta: Partial<Knowledge>) {
    edit((b) => {
      const target = paragraphs(b).find((k) => k.id === current.id)!;
      target.known = target.known
        .filter((k) => k.who !== c.id)
        .concat({ ...row, ...delta });
    }, c.id + current.id);
  }
  const value = p.background[aspect] || "";
  const ready = backgrounds.filter((k) => p.background[k]?.trim());
  const hints = (
    ["Priorité", "Sources habituelles", "Exemples de dialogue"] as const
  ).filter((k) => !ready.includes(k));
  return (
    <>
      <details className="foundation" ref={bio}>
        <summary>
          Fondements · {ready.length}{" "}
          {ready.length === 1 ? "rubrique renseignée" : "rubriques renseignées"}
        </summary>
        <p>
          Choisissez une piste, cumulez les exemples ou rédigez votre propre
          texte. Tout est facultatif.
        </p>
        {hints.length > 0 && (
          <div className="row wrap">
            <small>À explorer</small>
            {hints.map((k) => (
              <button className="chip" key={k} onClick={() => select(k)}>
                {k}
              </button>
            ))}
          </div>
        )}
        <Combo
          label="Rubrique"
          options={backgrounds.map((k) => [
            k,
            (ready.includes(k) ? "✓ " : "") + k,
          ])}
          value={aspect}
          set={(v) => select(v as Aspect)}
        />
        <Examples key={aspect} {...{ aspect, book, edit, c }} />
        <Text label={aspect} multi value={value} set={write} />
        <label className="check">
          <input
            type="checkbox"
            checked={p.publicNotes.includes(aspect)}
            onChange={(e) =>
              set({
                publicNotes: e.target.checked
                  ? [...p.publicNotes, aspect]
                  : p.publicNotes.filter((k) => k !== aspect),
              })
            }
          />
          Utiliser cette rubrique en discussion et la partager avec le modèle
        </label>
        <small>
          Les rubriques privées restent des notes d’auteur. Les secrets et leurs
          conditions se règlent dans Lore.
        </small>
      </details>
      <details ref={sources}>
        <summary>
          Savoirs et sources · {known.length}{" "}
          {known.length === 1 ? "sujet connu" : "sujets connus"}
        </summary>
        {current ? (
          <>
            <p>
              {!known.length
                ? "Aucun savoir attribué. "
                : known.length === 1
                  ? "Une seule piste disponible. "
                  : ""}
              {
                known.filter(
                  (k) => !k.known.find((x) => x.who === c.id)?.source,
                ).length
              }{" "}
              sans source renseignée. Les sources habituelles ne donnent aucun
              savoir automatiquement.
            </p>
            <Combo
              label="Paragraphe à documenter"
              value={current.id}
              options={facts.map((k) => [k.id, k.title])}
              set={choose}
            />
            <Combo
              label="Connaissance"
              value={row.level}
              options={levels.map((k) => [k, k])}
              set={(v) => update({ level: v as Knowledge["level"] })}
            />
            <Account a={row} update={update} />
          </>
        ) : (
          <p>Créez un premier paragraphe dans Lore.</p>
        )}
      </details>
      <details>
        <summary>Souvenirs · {p.memories.length}</summary>
        <p>
          Un souvenir privé reste dans la fiche. Les autres peuvent être
          utilisés en discussion selon leur audience.
        </p>
        {p.memories.map((m, i) => {
          const change = (v: Partial<typeof m>) =>
            set(
              {
                memories: p.memories.map((a) =>
                  a.id === m.id ? { ...a, ...v } : a,
                ),
              },
              m.id,
            );
          return (
            <article key={m.id}>
              <Text
                multi
                label={"Souvenir " + (i + 1)}
                value={m.text}
                set={(text) => change({ text })}
              />
              <TimeField
                book={book}
                label="Souvenir accessible à partir de"
                value={m.learned}
                set={(learned) => change({ learned })}
              />
              <Combo
                label="Émotion associée"
                value={m.emotion}
                options={emotions.map((k) => [k, k])}
                set={(v) => change({ emotion: v as typeof m.emotion })}
              />
              <div className="row end">
                <Combo
                  label="Audience"
                  value={m.share}
                  options={["Privé", "Public", "Confident"].map((k) => [k, k])}
                  set={(v) => change({ share: v as typeof m.share })}
                />
                <Remove
                  label="Oublier ce souvenir"
                  action={() =>
                    set({ memories: p.memories.filter((k) => k.id !== m.id) })
                  }
                />
              </div>
            </article>
          );
        })}
        <button
          onClick={() =>
            set({
              memories: [
                ...p.memories,
                { id: id(), text: "", share: "Privé", emotion: "Calme" },
              ],
            })
          }
        >
          <Plus /> Souvenir
        </button>
      </details>
    </>
  );
}
export function CharacterTraits({
  c,
  patch,
  set,
}: {
  c: Card;
  patch: Person["patch"];
  set: SetIdentity;
}) {
  const off = c.identity.disabled;
  return (
    <details>
      <summary>
        Traits de caractère · {traits.length - off.length} actifs
      </summary>
      <p>
        Décochez un trait pour neutraliser son influence en conservant sa
        valeur.
      </p>
      <div className="traits">
        {traits.map((t) => (
          <div key={t} className="traitLine">
            <input
              aria-label={"Activer " + t}
              type="checkbox"
              checked={!off.includes(t)}
              onChange={(e) =>
                set({
                  disabled: e.target.checked
                    ? off.filter((k) => k !== t)
                    : [...off, t],
                })
              }
            />
            <label>
              {t}
              <input
                type="range"
                min={0}
                max={5}
                disabled={off.includes(t)}
                value={c.traits[t]}
                onChange={(e) =>
                  patch({ traits: { ...c.traits, [t]: +e.target.value } }, t)
                }
              />
              <output>{off.includes(t) ? "—" : c.traits[t] + "/5"}</output>
            </label>
          </div>
        ))}
      </div>
    </details>
  );
}
export function Expression({ p, set }: { p: Identity; set: SetIdentity }) {
  return (
    <details>
      <summary>Expression et émotions</summary>
      <Combo
        label="Adresse"
        options={["Vouvoiement", "Tutoiement"].map((k) => [k, k])}
        value={p.pronoun}
        set={(v) => set({ pronoun: v as Identity["pronoun"] })}
      />
      {(
        [
          ["creativity", "Créativité de l’IA"],
          ["length", "Longueur des répliques IA"],
          ["familiarity", "Familiarité"],
          ["intensity", "Intensité émotionnelle"],
        ] as const
      ).map(([k, label]) => (
        <label key={k}>
          {label} · {p[k]} %
          <input
            type="range"
            value={p[k]}
            onChange={(e) => set({ [k]: +e.target.value })}
          />
        </label>
      ))}
      {(
        [
          ["variety", "Éviter les répétitions"],
          ["greet", "Afficher la salutation à l’ouverture"],
          ["adaptive", "Adapter l’émotion à la situation"],
        ] as const
      ).map(([k, label]) => (
        <label key={k} className="check">
          <input
            type="checkbox"
            checked={p[k]}
            onChange={(e) => set({ [k]: e.target.checked })}
          />
          {label}
        </label>
      ))}
    </details>
  );
}
export function Tics({ p, set }: { p: Identity; set: SetIdentity }) {
  const opts = triggers.map((k): [string, string] => [k, k]);
  return (
    <>
      <Combo
        label="Déclencheur du tic"
        value={p.trigger}
        options={opts}
        set={(v) => set({ trigger: v as Identity["trigger"] })}
      />
      <label>
        Fréquence du tic · {p.chance} %
        <input
          type="range"
          value={p.chance}
          onChange={(e) => set({ chance: +e.target.value })}
        />
      </label>
      {p.rules.map((r, i) => {
        function patch(v: Partial<typeof r>) {
          set({
            rules: p.rules.map((k) => (k.id === r.id ? { ...r, ...v } : k)),
          });
        }
        return (
          <article key={r.id}>
            <div className="row end">
              <Text
                label={"Expression " + (i + 1)}
                value={r.text}
                set={(text) => patch({ text })}
              />
              <Remove
                action={() =>
                  set({ rules: p.rules.filter((k) => k.id !== r.id) })
                }
              />
            </div>
            <div className="settingFields">
              <Combo
                label="Quand"
                value={r.trigger}
                options={opts}
                set={(v) => patch({ trigger: v as typeof r.trigger })}
              />
              <Combo
                label="Position"
                options={["Début", "Fin", "Geste"].map((k) => [k, k])}
                value={r.position}
                set={(v) => patch({ position: v as typeof r.position })}
              />
            </div>
            <label>
              Fréquence · {r.chance} %
              <input
                type="range"
                value={r.chance}
                onChange={(e) => patch({ chance: +e.target.value })}
              />
            </label>
          </article>
        );
      })}
      <button
        onClick={() =>
          set({
            rules: [
              ...p.rules,
              {
                id: id(),
                text: "Patron…",
                position: "Début",
                trigger: "Désaccord",
                chance: 100,
              },
            ],
          })
        }
      >
        <Plus /> Expression ou geste
      </button>
    </>
  );
}

function Examples({
  aspect,
  book,
  edit,
  c,
}: Props & { aspect: Aspect; c: Card }) {
  const [adding, show] = useState(false),
    [draft, set] = useState("");
  const mine = book.examples.filter((x) => x.aspect === aspect);
  function insert(text: string, save = false) {
    edit((b) => {
      if (save) b.examples.push({ id: id(), aspect, text });
      const notes = b.cards.find((x) => x.id === c.id)!.identity.background;
      notes[aspect] = [notes[aspect], text].filter(Boolean).join("\n");
    });
  }
  return (
    <>
      <Combo
        label="Ajouter un exemple"
        blank="Choisir une idée…"
        options={[
          ...examples[aspect].map((k): [string, string] => [k, k]),
          ...mine
            .filter((x) => x.text.trim())
            .map((x): [string, string] => [x.id, "★ " + x.text]),
        ]}
        value=""
        set={(v) => {
          if (v) insert(mine.find((x) => x.id === v)?.text || v);
        }}
      />
      <button onClick={() => show(true)}>
        <Plus />
        Ajouter mon exemple
      </button>
      {adding && (
        <Modal title={"Mon exemple · " + aspect} close={() => show(false)}>
          <Text label="Texte de l’exemple" multi value={draft} set={set} />
          <p>
            Le texte sera ajouté à cette rubrique et disponible pour les autres
            personnages du projet. Les modifications de la bibliothèque ne
            changent pas les passages déjà insérés.
          </p>
          <button
            className="primary"
            disabled={!draft.trim()}
            onClick={() => {
              insert(draft.trim(), true);
              set("");
              show(false);
            }}
          >
            Enregistrer et insérer
          </button>
        </Modal>
      )}
      {mine.length > 0 && (
        <details>
          <summary>Mes exemples · {mine.length}</summary>
          {mine.map((x, i) => (
            <div className="row" key={x.id}>
              <div className="fill">
                <Text
                  label={"Exemple personnel " + (i + 1)}
                  multi
                  value={x.text}
                  set={(v) =>
                    edit(
                      (b) => (b.examples.find((n) => n.id === x.id)!.text = v),
                      x.id,
                    )
                  }
                />
              </div>
              <Remove
                label={"Retirer l’exemple " + (i + 1)}
                action={() =>
                  edit(
                    (b) =>
                      (b.examples = b.examples.filter((n) => n.id !== x.id)),
                  )
                }
              />
            </div>
          ))}
        </details>
      )}
    </>
  );
}
