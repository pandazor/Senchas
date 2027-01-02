import { type ReactNode, useEffect, useRef, useState } from "react";
import { X, Search, ImagePlus, Trash2, Plus } from "lucide-react";
import { picture } from "./example";
import { type Card } from "./model";
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    d.querySelector<HTMLElement>("[data-initial-focus]")?.focus();
    return () => d.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialogBody">
        <div className="row dialogTitle">
          <h2 className="fill">{title}</h2>
          <button aria-label="Fermer" title="Fermer (Échap)" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Text({
  label,
  value,
  set,
  multi = false,
  placeholder = "",
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  multi?: boolean;
  placeholder?: string;
}) {
  const props = {
    value,
    placeholder,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      set(e.target.value),
  };
  return (
    <label>
      {label}
      {multi ? <textarea rows={3} {...props} /> : <input {...props} />}
    </label>
  );
}
export function NumberBox({
  label,
  value,
  set,
  min = 0,
  max = 1000000,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  min?: number;
  max?: number;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        key={value}
        defaultValue={value}
        onBlur={(e) => {
          const n = Math.min(max, Math.max(min, Math.trunc(+e.target.value)));
          e.target.value = String(n);
          if (value !== n) set(n);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
      />
    </label>
  );
}
export function Combo({
  label,
  value,
  set,
  options,
  blank,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  options: [string, string][];
  blank?: string;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {blank !== undefined && <option value="">{blank}</option>}
        {options.map(([k, t]) => (
          <option key={k} value={k}>
            {t || "Sans titre"}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Remove({
  action,
  label = "Supprimer",
}: {
  action: () => void;
  label?: string;
}) {
  return (
    <button
      title={label}
      aria-label={label}
      className="subtle danger"
      onClick={action}
    >
      <Trash2 />
    </button>
  );
}
export function Photo({
  value,
  set,
}: {
  value: string;
  set: (v: string) => void;
}) {
  const [error, warn] = useState("");
  const [busy, mark] = useState(false);
  const apply = useRef(set);
  apply.current = set;
  const key = useRef(0);
  useEffect(
    () => () => {
      key.current++;
    },
    [],
  );
  return (
    <div className="row wrap">
      {value && (
        <img className="thumb" src={picture(value)} alt="Illustration" />
      )}
      <label className="button upload">
        <ImagePlus />
        {busy ? "Lecture…" : value ? "Changer l’image" : "Ajouter une image"}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const token = ++key.current;
            warn("");
            mark(true);
            try {
              if (
                file.size > 5000000 ||
                !["image/png", "image/jpeg", "image/webp"].includes(file.type)
              )
                throw Error();
              const url = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onerror = reject;
                reader.onload = () => resolve(String(reader.result));
                reader.readAsDataURL(file);
              });
              const im = new Image();
              im.src = url;
              await im.decode();
              if (token === key.current) apply.current(url);
            } catch {
              warn(
                "Image illisible. Utilisez un PNG, JPEG ou WebP de 5 Mo maximum.",
              );
            } finally {
              mark(false);
            }
          }}
        />
      </label>
      {value && !busy && (
        <Remove label="Retirer l’image" action={() => set("")} />
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
export function Library({
  title,
  create,
  children,
  query,
  set,
}: {
  title: string;
  create?: () => void;
  children: ReactNode;
  query: string;
  set: (q: string) => void;
}) {
  return (
    <aside>
      <div className="row">
        <h2 className="fill">{title}</h2>
        {create && (
          <button
            className="quiet"
            title="Ajouter"
            aria-label="Ajouter"
            onClick={create}
          >
            <Plus />
          </button>
        )}
      </div>
      <div className="find">
        <Search />
        <input
          aria-label="Rechercher"
          value={query}
          type="search"
          placeholder="Rechercher…"
          onChange={(e) => set(e.target.value)}
        />
      </div>
      <div className="stack">{children}</div>
    </aside>
  );
}
export const matches = (a: string, q: string) =>
  searchKey(a).includes(searchKey(q.trim()));
function searchKey(s: string) {
  return s
    .toLocaleLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("’", "'");
}
export function Avatar({ c }: { c: Card }) {
  return c.image ? (
    <img className="avatar" alt="" src={picture(c.image)} />
  ) : (
    <span
      className="avatar"
      style={{ color: c.color, background: c.color + "20" }}
    >
      {c.name.slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}
export const options = (cards: Card[]): [string, string][] =>
  cards.map((c) => [c.id, c.name]);
