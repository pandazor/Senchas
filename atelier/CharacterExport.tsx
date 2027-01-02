import { useMemo, useRef, useState } from "react";
import { Copy, Download, FileText } from "lucide-react";
import { type Book, type Card, type Frame } from "./model";
import {
  characterSheet,
  renderSheet,
  type SheetFormat,
} from "./characterSheet";
import { unitOf } from "./story";
import { downloadText } from "./storage";
import { Combo, Modal } from "./ui";
import { Tick, TimeField } from "./Time";

type Props = { book: Book; c: Card; frame?: Frame };

export function CharacterExport(props: Props) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={trigger}
        onClick={() => setOpen(true)}
        title="Préparer la fiche du personnage pour un modèle de langage"
      >
        <FileText />
        Fiche LLM
      </button>
      {open && (
        <ExportDialog
          key={props.c.id}
          {...props}
          close={() => {
            setOpen(false);
            requestAnimationFrame(() => trigger.current?.focus());
          }}
        />
      )}
    </>
  );
}

function ExportDialog({
  book,
  c,
  frame: initial,
  close,
}: Props & { close: () => void }) {
  const [frame, setFrame] = useState<Frame>(initial ?? {});
  const [format, setFormat] = useState<SheetFormat>("md");
  const [roleplay, setRoleplay] = useState(true);
  const [checks, toggle] = useState<Record<string, boolean>>({});
  const sheet = useMemo(() => characterSheet(book, c, frame), [book, c, frame]);
  const checked = (s: (typeof sheet.sections)[number]) =>
    checks[s.title] ?? !s.optional;
  const included = sheet.sections.filter(checked).map((s) => s.title);
  const body = renderSheet(sheet, format, included, roleplay);
  const name = [
    sheet.personnage.slice(0, 70),
    frame.at !== undefined && sheet.moment,
  ]
    .filter(Boolean)
    .join(" - ");
  const preview = useRef<HTMLTextAreaElement>(null);
  const [status, notify] = useState({ text: "", body: "" });
  async function copy() {
    try {
      await navigator.clipboard.writeText(body);
      notify({ body, text: "Fiche copiée." });
    } catch {
      if (preview.current?.value !== body) return;
      preview.current.focus();
      preview.current.select();
      notify({
        body,
        text: "Copie automatique indisponible. Le texte est sélectionné, utilise Ctrl+C ou ⌘C.",
      });
    }
  }
  return (
    <Modal title={"Fiche LLM · " + sheet.personnage} close={close}>
      <div className="exportSheet">
        <small>
          Tout reste sur cet appareil. Vérifie l’aperçu avant de partager la
          fiche. Les notes d’auteur, les secrets et les souvenirs privés sont
          exclus.
        </small>
        <div className="row wrap">
          <Combo
            label="Parcours"
            value={frame.path || "main"}
            options={book.tracks.map((t) => [t.id, t.name])}
            set={(path) => setFrame({ path, at: frame.at })}
          />
          <TimeField
            book={book}
            label={unitOf(book) + " de la fiche"}
            value={frame.at}
            set={(at) => setFrame({ path: frame.path, at })}
          />
          <Combo
            label="Format"
            value={format}
            options={[
              ["md", "Markdown (.md)"],
              ["json", "JSON (.json)"],
            ]}
            set={(v) => setFormat(v as SheetFormat)}
          />
        </div>
        <fieldset>
          <legend>Inclure dans la fiche</legend>
          <div className="exportChoices">
            {sheet.sections.map((s) => (
              <Tick
                key={s.title}
                label={s.title}
                value={checked(s)}
                set={(on) => toggle({ ...checks, [s.title]: on })}
              />
            ))}
            <Tick
              label="Consigne pour jouer le rôle"
              value={roleplay}
              set={setRoleplay}
            />
          </div>
        </fieldset>
        <label>
          <span className="row wrap">
            <strong className="fill">Aperçu</strong>
            <small>
              {sheet.moment} · {body.length.toLocaleString("fr-FR")} caractères
            </small>
          </span>
          <textarea
            aria-label="Aperçu de la fiche LLM"
            ref={preview}
            readOnly
            spellCheck={false}
            value={body}
          />
        </label>
        <div className="row wrap">
          <small className="fill" role="status">
            {status.body === body ? status.text : ""}
          </small>
          <button onClick={copy}>
            <Copy />
            Copier
          </button>
          <button
            className="primary"
            onClick={() => {
              downloadText(name, body, format);
              notify({ body, text: "Téléchargement demandé." });
            }}
          >
            <Download />
            Télécharger .{format}
          </button>
        </div>
      </div>
    </Modal>
  );
}
