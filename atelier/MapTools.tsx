import { useState } from "react";
import { ListFilter, SkipBack, SkipForward, BookmarkPlus } from "lucide-react";
import {
  id,
  mapView,
  presets,
  ranks,
  type MapView,
  type Props,
  type Book,
} from "./model";
import { Combo, NumberBox, Modal, Remove, Text, options } from "./ui";

export function Period({
  item,
  set,
}: {
  item: { since?: number; until?: number };
  set: (delta: { since?: number; until?: number }) => void;
}) {
  return (
    <>
      <div className="grid">
        <NumberBox
          label="Premier chapitre"
          value={item.since || 0}
          max={item.until || 1000000}
          set={(since) => set({ since })}
        />
        <NumberBox
          label="Dernier chapitre inclus"
          value={item.until || 0}
          set={(until) =>
            set({ until: until ? Math.max(until, item.since || 0) : 0 })
          }
        />
      </div>
      <small>
        0 laisse la borne ouverte. Pour faire évoluer un lien, terminez-le puis
        créez sa suite.
      </small>
    </>
  );
}
type Link = Book["links"][number];
export function LinkOptions({
  book,
  item,
  set,
}: {
  book: Book;
  item: Link;
  set: (v: Partial<Link>) => void;
}) {
  return (
    <>
      <Period item={item} set={set} />
      <label className="check">
        <input
          type="checkbox"
          checked={!!item.secret}
          onChange={(e) => set({ secret: e.target.checked })}
        />
        Relation secrète
      </label>
      {item.secret && (
        <fieldset>
          <legend>Qui connaît cette relation ?</legend>
          <p>Seuls les points de vue cochés et l’auteur verront ce lien.</p>
          {book.cards.map((c) => (
            <label key={c.id} className="check">
              <input
                type="checkbox"
                checked={!!item.witnesses?.includes(c.id)}
                onChange={(e) =>
                  set({
                    witnesses: e.target.checked
                      ? [...(item.witnesses || []), c.id]
                      : item.witnesses?.filter((k) => k !== c.id),
                  })
                }
              />
              {c.name}
            </label>
          ))}
        </fieldset>
      )}
    </>
  );
}
export function MapTools({
  book,
  edit,
  view: v,
  change,
  selected,
  count,
  scene,
}: Props & {
  view: MapView;
  change: (v: MapView) => void;
  selected: string;
  count: string;
  scene?: string;
}) {
  const [open, show] = useState(false),
    [name, rename] = useState("");
  const set = (a: Partial<MapView>) => change({ ...v, ...a });
  const kinds = [...new Set(book.cards.map((c) => c.kind))],
    labels = [
      ...new Set(
        book.links
          .filter((l) => !v.pov || !l.secret || l.witnesses?.includes(v.pov))
          .map((l) => l.label),
      ),
    ];
  const last = Math.max(
    15,
    v.period,
    ...[...book.cards, ...book.links].map((a) =>
      Math.max(a.since || 0, (a.until || 0) + 1),
    ),
    ...book.scenes.map((s) => s.chapter),
  );
  const choose = (k: string) => {
    const saved = book.views.find((s) => "saved-" + s.id === k);
    if (saved) return change(saved.view);
    set({
      preset: k as MapView["preset"],
      types: k === "Personnalisée" ? kinds : [],
      focus: k === "Proximité" ? selected : "",
      scene: ["Intrigue", "Quête"].includes(k)
        ? scene || book.scenes[0]?.id || ""
        : "",
      relation: "",
    });
    if (["Personnalisée", "Intrigue", "Quête", "Proximité"].includes(k))
      show(true);
  };
  return (
    <div className="mapTools">
      <select
        aria-label="Vue de la carte"
        value={v.preset}
        onChange={(e) => choose(e.target.value)}
      >
        {presets.map((k) => (
          <option key={k}>{k}</option>
        ))}
        {!!book.views.length && (
          <optgroup label="Mes vues">
            {book.views.map((s) => (
              <option key={s.id} value={"saved-" + s.id}>
                {s.name}
              </option>
            ))}
          </optgroup>
        )}
      </select>
      <button onClick={() => show(true)}>
        <ListFilter />
        Filtres
        {v.pov ? " · " + book.cards.find((c) => c.id === v.pov)?.name : ""}
      </button>
      <div className="timeline">
        <button
          aria-label="Chapitre précédent"
          disabled={!v.period}
          onClick={() => set({ period: v.period - 1 })}
        >
          <SkipBack />
        </button>
        <label>
          {v.period ? "Ch. " + v.period : "Toute époque"}
          <input
            aria-label="Chronologie"
            type="range"
            min={0}
            max={last}
            value={v.period}
            onChange={(e) => set({ period: +e.target.value })}
          />
        </label>
        <button
          aria-label="Chapitre suivant"
          onClick={() => set({ period: v.period + 1 })}
        >
          <SkipForward />
        </button>
      </div>
      <small>{count}</small>
      <button className="subtle" onClick={() => change(mapView.parse({}))}>
        Réinitialiser
      </button>
      {open && (
        <Modal title="Filtres et vues" close={() => show(false)}>
          <div className="grid">
            <Combo
              label="Vue"
              options={presets.map((k) => [k, k])}
              value={v.preset}
              set={choose}
            />
            <Combo
              label="Point de vue des relations"
              blank="Auteur"
              options={options(book.cards)}
              value={v.pov}
              set={(pov) => set({ pov, relation: "" })}
            />
            <Combo
              label="Relation"
              blank="Toutes"
              options={labels.map((k) => [k, k])}
              value={v.relation}
              set={(relation) => set({ relation })}
            />
            <NumberBox
              label="Chapitre · 0 pour tous"
              value={v.period}
              set={(period) => set({ period })}
            />
          </div>
          {v.preset === "Proximité" && (
            <Combo
              label="Entourage de"
              options={options(book.cards)}
              value={v.focus}
              set={(focus) => set({ focus })}
            />
          )}
          {["Intrigue", "Quête"].includes(v.preset) && (
            <>
              <Combo
                label="Scène de départ"
                options={book.scenes.map((s) => [s.id, s.title])}
                value={v.scene}
                set={(scene) => set({ scene })}
              />
              <small>
                {v.preset === "Intrigue"
                  ? "Inclut les scènes reliées par un choix ou une suite."
                  : "Participants, intervenants et destinataires de la scène."}
              </small>
            </>
          )}
          <fieldset>
            <legend>Personnages</legend>
            <div className="row wrap">
              {ranks.map((r) => (
                <label className="check" key={r}>
                  <input
                    type="checkbox"
                    checked={v.ranks.includes(r)}
                    onChange={(e) =>
                      set({
                        ranks: e.target.checked
                          ? [...v.ranks, r]
                          : v.ranks.filter((q) => q !== r),
                      })
                    }
                  />
                  {r}
                </label>
              ))}
            </div>
          </fieldset>
          {v.preset === "Personnalisée" && (
            <fieldset>
              <legend>Types de fiches</legend>
              <div className="row wrap">
                {kinds.map((k) => (
                  <label className="check" key={k}>
                    <input
                      type="checkbox"
                      checked={v.types.includes(k)}
                      onChange={(e) =>
                        set({
                          types: e.target.checked
                            ? [...v.types, k]
                            : v.types.filter((q) => q !== k),
                        })
                      }
                    />
                    {k}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <p>
            Les chapitres se règlent sur chaque fiche et chaque lien. Le point
            de vue filtre les liens secrets. L’éditeur reste accessible à
            l’auteur.
          </p>
          <div className="row wrap end">
            <Text label="Nom de la vue" value={name} set={rename} />
            <button
              disabled={!name.trim()}
              onClick={() => {
                edit((b) =>
                  b.views.push({ id: id(), name: name.trim(), view: v }),
                );
                rename("");
              }}
            >
              <BookmarkPlus />
              Enregistrer la vue
            </button>
          </div>
          {book.views.map((s) => (
            <div key={s.id} className="row">
              <button className="fill" onClick={() => change(s.view)}>
                {s.name}
              </button>
              <Remove
                label={"Retirer " + s.name}
                action={() =>
                  edit((b) => (b.views = b.views.filter((a) => a.id !== s.id)))
                }
              />
            </div>
          ))}
          <button className="primary" onClick={() => show(false)}>
            Voir la carte · {count}
          </button>
        </Modal>
      )}
    </div>
  );
}
