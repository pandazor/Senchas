import { useState } from "react";
import type { Exchange, Destination } from "./inference";
import { Modal, Text } from "./ui";
export function Backstage({
  m,
  variant = false,
  sandbox = false,
  keep,
  inspect,
}: {
  m: Exchange;
  variant?: boolean;
  sandbox?: boolean;
  inspect: (source: boolean) => void;
  keep: (text: string, to: Destination | "Rejeter") => void;
}) {
  const [draft, write] = useState(m.proposal || ""),
    [review, show] = useState(false);
  return (
    <>
      <details className="behind">
        <summary>Dans les coulisses</summary>
        <p>
          {m.mode}
          {m.model ? " · " + m.model : ""}
        </p>
        {m.diagnostics.map((line, i) => (
          <small key={i}>{line}</small>
        ))}
        {m.tic && <small>Expression utilisée · {m.tic}</small>}
        <div className="row wrap">
          <button className="chip" onClick={() => inspect(false)}>
            Modifier les fondements
          </button>
          <button className="chip" onClick={() => inspect(true)}>
            Vérifier les sources
          </button>
        </div>
      </details>
      {m.decision ? (
        <small>{m.decision}</small>
      ) : (
        m.proposal && (
          <div className="row wrap">
            <button
              className="chip"
              disabled={sandbox}
              onClick={() => show(true)}
            >
              Relire et conserver
            </button>
            <button className="subtle" onClick={() => keep("", "Rejeter")}>
              Rejeter
            </button>
          </div>
        )
      )}
      {review && (
        <Modal title="Valider une improvisation" close={() => show(false)}>
          <Text label="Texte à retenir" multi value={draft} set={write} />
          <p>
            {variant &&
              "Seul un souvenir privé du parcours peut être conservé ici. "}
            Relisez les faits avant de valider. La fiche reçoit une propriété,
            le lore un témoignage secret et le souvenir reste privé jusqu’à
            votre autorisation.
          </p>
          <div className="row wrap">
            {(["Fiche", "Lore", "Souvenir"] as const).map((dest, i) => (
              <button
                key={dest}
                disabled={!draft.trim() || (variant && dest !== "Souvenir")}
                onClick={() => {
                  keep(draft.trim(), dest);
                  show(false);
                }}
              >
                {
                  [
                    "Ajouter à la fiche",
                    "Ajouter au lore",
                    "Conserver comme souvenir",
                  ][i]
                }
              </button>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
