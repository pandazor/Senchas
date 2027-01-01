import { TimeField } from "./Time";
import { Plus } from "lucide-react";
import {
  type Book,
  type Knowledge,
  type Discovery,
  paragraphs,
  id,
  levels,
  permissions,
  interests,
  stances,
} from "./model";
import { Text, Combo, Remove, options } from "./ui";

export function Account({
  a,
  update,
}: {
  a: Knowledge;
  update: (value: Partial<Knowledge>) => void;
}) {
  const knows = a.level !== "Ignore" && a.level !== "Incapable de l’imaginer";
  return (
    <>
      <Combo
        label="Intérêt"
        options={interests.map((k) => [k, k])}
        value={a.interest || "Normal"}
        set={(v) => update({ interest: v as Knowledge["interest"] })}
      />
      {knows && (
        <>
          <TimeField
            label="Appris au repère (nombre ou AAAAMMJJ)"
            value={a.learned}
            set={(learned) => update({ learned })}
          />
          {a.level !== "Totalement" && a.stance !== "Se trompe" && (
            <>
              <Text
                label={
                  a.level === "Rumeur" ? "Rumeur entendue" : "Version connue"
                }
                multi
                value={a.version}
                set={(version) => update({ version })}
              />
              {!a.version.trim() && (
                <small className="alert">
                  Sans version rédigée, le personnage garde le silence.
                </small>
              )}
            </>
          )}
          <div className="grid">
            <Combo
              label="Croyance et récit"
              options={stances.map((k) => [k, k])}
              value={a.stance || "Sincère"}
              set={(v) => update({ stance: v as Knowledge["stance"] })}
            />
            <Combo
              label="Droit de parole"
              value={a.share || "Par défaut"}
              options={permissions.map((v) => [v, v])}
              set={(v) => update({ share: v as Knowledge["share"] })}
            />
          </div>
          {a.stance && a.stance !== "Sincère" && (
            <>
              <Text
                label={
                  a.stance === "Ment"
                    ? "Mensonge à raconter"
                    : "Ce que le personnage croit à tort"
                }
                multi
                value={a.story || ""}
                set={(story) => update({ story })}
              />
              <small>
                Laissez vide pour imposer le silence. Les réponses exigeant la
                vérité sont bloquées.
              </small>
            </>
          )}
          {a.share === "Sous condition" && (
            <Text
              label="Condition à confirmer dans Agents"
              placeholder="Le témoin est protégé"
              value={a.condition || ""}
              set={(condition) => update({ condition })}
            />
          )}
          {a.share === "Sur demande" && (
            <small>
              Uniquement si la question nomme le sujet ou un de ses synonymes.
            </small>
          )}
          <Text
            label="Source à citer"
            value={a.source || ""}
            placeholder="Carnet de quart, témoin…"
            set={(source) => update({ source })}
          />
          <label className="check">
            <input
              type="checkbox"
              checked={!!a.hideSource}
              onChange={(e) => update({ hideSource: e.target.checked })}
            />
            Protéger l’identité de la source
          </label>
          <details>
            <summary>Origine et fiabilité</summary>
            <Text
              label="Quand a-t-il appris la nouvelle ?"
              value={a.when || ""}
              set={(when) => update({ when })}
            />
            <Text
              label="Comment et par qui ? (notes privées)"
              multi
              value={a.via || ""}
              set={(via) => update({ via })}
            />
            <label>
              Confiance dans la source · {a.trust ?? 3}/5
              <input
                type="range"
                min="0"
                max="5"
                value={a.trust ?? 3}
                onChange={(e) => update({ trust: +e.target.value })}
              />
            </label>
          </details>
        </>
      )}
    </>
  );
}
export function Discoveries({
  b,
  items,
  set,
}: {
  b: Book;
  items: Discovery[];
  set: (items: Discovery[], key?: string) => void;
}) {
  const all = paragraphs(b),
    ready = !!(all.length && b.cards.length);
  return (
    <section>
      <div className="row wrap">
        <h3 className="fill">Qui apprend quoi ?</h3>
        <button
          disabled={!ready}
          onClick={() =>
            set([
              ...items,
              {
                fact: all[0].id,
                who: b.cards[0].id,
                id: id(),
                level: "Rumeur",
                version: "",
              },
            ])
          }
        >
          <Plus />
          Transmission
        </button>
      </div>
      <p>
        {ready
          ? "Après ce choix, l’aperçu actualise les savoirs avant les répliques. Une rumeur ne remplace pas un fait établi."
          : "Ajoutez une fiche et un paragraphe de lore pour transmettre un savoir."}
      </p>
      {items.map((a) => {
        function update(patch: Partial<Discovery>) {
          set(
            items.map((v) => (v === a ? { ...a, ...patch } : v)),
            a.id,
          );
        }
        return (
          <article key={a.id}>
            <div className="row wrap end">
              <Combo
                label="Destinataire"
                options={options(b.cards)}
                value={a.who}
                set={(who) => update({ who })}
              />
              <Combo
                label="Paragraphe"
                options={all.map((p) => [p.id, p.title])}
                value={a.fact}
                set={(fact) => update({ fact })}
              />
              <Remove
                label="Retirer la transmission"
                action={() => set(items.filter((v) => v !== a))}
              />
            </div>
            <Combo
              label="Ce qui est appris"
              options={levels.slice(2).map((l) => [l, l])}
              value={a.level}
              set={(level) => update({ level: level as Knowledge["level"] })}
            />
            <Account a={a} update={update} />
          </article>
        );
      })}
    </section>
  );
}
