import { type Book, type Scene, id, newCard, paragraphs } from "./model";

export function canAddWitness(b: Book, s: Scene) {
  return (
    s.id === "keeper" &&
    b.cards.some((c) => c.id === "desk") &&
    !s.lines.length &&
    !s.choices.some((c) => c.lines.length) &&
    ["shelter", "listen", "introduce", "name"].every((k) =>
      s.choices.some((c) => c.id === k),
    )
  );
}

// Extension proposée à l’auteur pour les copies du catalogue déjà enregistrées.
export function addWitness(b: Book) {
  const s = b.scenes.find((n) => n.id === "keeper");
  if (!s || !canAddWitness(b, s)) return;
  const witness = newCard(
    "Le manutentionnaire",
    "Personnage",
    380,
    620,
    "#a7c7eb",
  );
  witness.id = b.cards.some((c) => c.id === "witnessPort")
    ? id()
    : "witnessPort";
  witness.traits.Méfiance = 5;
  witness.traits.Loyauté = 4;
  witness.fields.forEach((f) => (f.hidden = f.name !== "Rôle"));
  witness.fields.find((f) => f.name === "Rôle")!.value = "Témoin du dépôt";
  witness.voice = "Avant de commencer, vous pouvez couper l’enregistrement ?";
  b.cards.push(witness);
  const w = witness.id;
  const fact = paragraphs(b).some((p) => p.id === "depotLedger")
    ? id()
    : "depotLedger";
  b.parts.push({
    id: id(),
    title: "Les archives du clan",
    chapters: [
      {
        id: id(),
        title: "Au dépôt",
        paragraphs: [
          {
            id: fact,
            title: "Le registre des témoins",
            keywords:
              "manutentionnaire, matricule, peur, stress, stressé, crains, inquiet, angoisse, nerveux, signature, Direction",
            secret: true,
            text: "La Direction financière a proposé de racheter le droit de consulter le registre des témoins. Le manutentionnaire y a signé la dernière ligne.",
            known: [
              {
                who: w,
                level: "En partie",
                source: "mon quart au dépôt",
                version:
                  "Je reconnais le numéro du dépôt. Mon matricule figure à côté de ma signature. Si vous le faites circuler, la Direction saura qui vous a parlé.",
                share: "Libre",
              },
              {
                who: "desk",
                level: "Rumeur",
                source: "une conversation sur le quai",
                version:
                  "Un employé du dépôt aurait reconnu le numéro. Personne n’a confirmé son nom.",
                share: "Confident seulement",
              },
            ],
          },
        ],
      },
    ],
  });
  const line = (speaker: string, line: string, required = "") => ({
    speaker,
    line,
    id: id(),
    fact: required,
  });
  s.participants = [...new Set([...s.participants, w, "desk"])];
  s.lines = [
    line(
      w,
      "Vous pouvez retourner votre écran ? De la porte, on voit tout ce que vous tapez.",
    ),
    line("desk", "C’est le numéro de dépôt qui vous a fait venir ?"),
    line(
      w,
      "Oui. Je l’ai recopié à la fin de mon quart. Sur la dernière ligne, juste à côté de ma signature.",
    ),
    line(
      "desk",
      "La Direction financière nous a proposé de racheter l’accès au registre. Vous le saviez ?",
    ),
    line(
      w,
      "Non… Alors surtout, ne notez pas mon matricule. Avec ce numéro, ils sauront qui vous a parlé. Même si vous effacez mon nom.",
    ),
  ];
  const choice = (k: string) => s.choices.find((c) => c.id === k)!;
  choice("shelter").lines = [
    line("desk", "Sous quel nom voulez-vous déposer ?"),
    line(
      w,
      "Écrivez « Quart de nuit ». Ça ira. Vous pouvez rallumer l’enregistreur.",
    ),
  ];
  choice("listen").learn.push({
    id: id(),
    fact,
    who: "desk",
    level: "Totalement",
    version: "",
    source: "la dernière ligne du registre",
    share: "Confident seulement",
  });
  choice("listen").lines = [
    line(
      "desk",
      "L’écriture concorde. Je peux attester la concordance sans joindre la page.",
    ),
    line(w, "D’accord. L’original reste ici."),
    line(
      "desk",
      "Je vous le confirme en privé. C’est lui qui a signé la dernière ligne du registre que la Direction voulait racheter.",
      fact,
    ),
  ];
  choice("introduce").lines = [
    line("", "Une voix du premier équipage passe sur le canal."),
    line(
      "",
      "« Ils nous ont prévenus à temps. Tu peux leur laisser le carnet. »",
    ),
    line(
      w,
      "Il est dans ma veste. La page cornée, c’est le soir du chargement.",
    ),
  ];
  choice("name").lines = [
    line("desk", "La Direction accuse réception du matricule."),
    line(
      "",
      "Le canal du manutentionnaire se ferme. Le voyant d’appel reste éteint.",
    ),
  ];
}
