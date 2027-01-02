import { type Book } from "./model";
import { type World, dayAt } from "./worldModel";
import { type Drive, drive } from "./plotModel";
import { active } from "./evolutionCore";
import { type State } from "./society";

// An unresolved promise or a strong feeling belongs to its holder, never to the whole cast.
export function personalPressures(b: Book, w: World) {
  const rows = active(b, { path: w.path, at: dayAt(w), tick: w.tick });
  const closed = new Set(
    rows.filter((r) => r.kind === "Issue").map((r) => r.ref),
  );
  const ideas: { idea: Drive; cause: string }[] = [];
  for (const r of rows) {
    if (
      r.kind !== "Engagement" ||
      !r.other ||
      closed.has(r.id) ||
      !w.people.some((p) => p.who === r.who)
    )
      continue;
    const late = r.due !== undefined && r.due < dayAt(w);
    const d = drive(
      r.who,
      late ? "Rédemption" : "Protection",
      r.duty === "Dette" ? "Économique" : "Personnelle",
    );
    d.priority = late ? 5 : 3;
    d.title =
      (late ? "Réparer une parole brisée" : "Honorer un engagement") +
      " · " +
      r.text;
    d.target = r.other;
    ideas.push({
      idea: d,
      cause: r.duty + (late ? " en retard" : " en suspens"),
    });
  }
  for (const r of b.feelings) {
    if (
      (r.since ?? -Infinity) > dayAt(w) ||
      !w.people.some((p) => p.who === r.from)
    )
      continue;
    const love = r.values.Amour ?? 0,
      hate = r.values.Haine ?? 0;
    if (Math.max(love, hate) < 4) continue;
    const d = drive(r.from, hate > love ? "Vengeance" : "Amour", "Personnelle");
    d.title =
      hate > love
        ? "Obtenir réparation pour un ancien affront"
        : "Mettre un proche à l’abri";
    d.target = r.to;
    ideas.push({
      idea: d,
      cause: hate > love ? "Rancune persistante" : "Attachement profond",
    });
  }
  return ideas;
}
const traces: Record<Drive["kind"], [string, string, string]> = {
  Personnelle: [
    "Un témoin revient sur sa première déposition.",
    "Comparer les deux témoignages",
    "Entendre le témoin en privé",
  ],
  Familiale: [
    "Un second exemplaire du testament circule.",
    "Vérifier le testament",
    "Retrouver les signataires",
  ],
  Politique: [
    "Des bulletins ont été préparés avant le vote.",
    "Vérifier les procurations",
    "Entendre les délégués écartés",
  ],
  Économique: [
    "Deux offres portent le même sceau.",
    "Remonter la piste des offres",
    "Comparer les sceaux",
  ],
  Enquête: [
    "Une page manque au registre consulté.",
    "Retrouver le feuillet manquant",
    "Reconstituer la liste des lecteurs",
  ],
  Solidarité: [
    "Les rations ne correspondent pas au décompte.",
    "Faire recompter les provisions",
    "Réunir les bénéficiaires",
  ],
};
export function leak(kind: Drive["kind"], betrayal: boolean) {
  return (
    (betrayal ? "Un intermédiaire rompt le silence. " : "") + traces[kind][0]
  );
}
export function investigation(clue: string) {
  const row = Object.values(traces).find(([text]) => clue.endsWith(text));
  return row
    ? {
        title: row[1],
        steps: [
          row[2],
          "Obtenir un témoignage indépendant",
          "Vérifier la chronologie",
          "Interrompre la manœuvre",
        ],
      }
    : {
        title: "Vérifier le signalement",
        steps: [
          "Consigner l’indice",
          "Chercher un témoin",
          "Recouper les versions",
          "Prévenir les personnes visées",
        ],
      };
}
export function naming(
  s: State,
  owner: string,
  target: string,
  kind: Drive["kind"],
  base: string,
) {
  const h = s.houses.find((h) => h.id === owner);
  const name =
    s.houses.find((h) => h.id === target)?.name ||
    s.lives.find((l) => l.who === target)?.name;
  const r = h?.records.find((r) => r.lost);
  if (kind === "Enquête" && r) return "Retrouver " + r.title;
  if (!name) return base;
  const ofName = /^Le /.test(name)
    ? "du " + name.slice(3)
    : /^Les /.test(name)
      ? "des " + name.slice(4)
      : /^[AEIOUYÉÈÀÊÎÔ]/i.test(name)
        ? "d’" + name
        : "de " + name;
  switch (kind) {
    case "Politique":
      return "Obtenir le soutien " + ofName + " au conseil";
    case "Familiale":
      return "Préserver les droits de la lignée face à " + name;
    case "Personnelle":
      return "Obtenir des explications " + ofName;
    case "Solidarité":
      return "Ouvrir un fonds de secours avec " + name;
    default:
      return base + " · " + name;
  }
}
