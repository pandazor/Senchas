import { chromium, expect } from "@playwright/test";
import { URL } from "node:url";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { unzipSync } from "fflate";
import process from "node:process";
import console from "node:console";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
page.setDefaultTimeout(9500);
const errors = [],
  requests = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, async (route) => {
  const req = route.request();
  if (
    req.url() !== "http://127.0.0.1:1234/v1/chat/completions" ||
    req.method() !== "POST"
  ) {
    errors.push(req.url());
    return route.abort();
  }
  const p = req.postDataJSON();
  requests.push(p);
  const key = p.messages[0].content.match(/avec la clé (\w+) contenant/)[1];
  const item =
    key === "personnages"
      ? [{ id: "lou", nom: "Lou", passage: "Lou", confiance: "Confirmé" }]
      : key === "evenements"
        ? [
            {
              date: 1,
              titre: "Départ",
              texte: "Lou embarque.",
              passage: "Lou",
              confiance: "Confirmé",
            },
          ]
        : [];
  return route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    json: {
      choices: [
        {
          message: { content: JSON.stringify({ [key]: item }) },
          finish_reason: "stop",
        },
      ],
    },
  });
});
const btn = (name, root = page) =>
  root.getByRole("button", { name, exact: typeof name === "string" });
const click = (name, root) => btn(name, root).click();
const saved = () => expect(page.locator(".status")).toContainText("Enregistré");
const shot = async (n) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, n + ".png") });
};
const get = async (name) => {
  const event = page.waitForEvent("download");
  await click(name);
  const file = await event;
  const bytes = await readFile(await file.path());
  if (process.env.SHOTS)
    await writeFile(join(process.env.SHOTS, file.suggestedFilename()), bytes);
  return bytes;
};
const cx = page.locator(".cortex");
const grant = cx.getByRole("checkbox");
try {
  await page.goto(
    new URL("../build/public/Sillage.html", import.meta.url).href,
  );
  await click("Exemples");
  await shot("siecle");
  await page.getByLabel("Lecture du Grand Siècle").selectOption("Documentaire");
  await click("Ouvrir les rencontres");
  await saved();
  await click(/La nuit de Vaux/);
  await click("Une réplique");
  await expect(page.locator(".roomLine").first()).toBeVisible();
  await expect(page.locator(".roomLine").first()).toContainText(
    "Une soirée à Vaux",
  );
  await saved();
  await shot("Vaux");
  await page.reload();
  await expect(
    page.getByText(/Dans l’ombre du Roi-Soleil/).first(),
  ).toBeVisible();
  await click("Bibliothèque d’auteur");
  await click("Exemples");
  await page.getByLabel("Lecture du Grand Siècle").selectOption("Uchronie");
  await click("Jouer les trois quêtes");
  await saved();
  await click("Aperçu");
  await click("Coudre la poche en secret", page.locator(".preview"));
  await click(/Suite · Le ballot/, page.locator(".preview"));
  await click(
    "Dissimuler les lettres dans la doublure",
    page.locator(".preview"),
  );
  await click(/Suite · Le dernier/, page.locator(".preview"));
  await click(
    "Faire appel aux correspondants d’Élie",
    page.locator(".preview"),
  );
  await expect(page.locator(".preview")).toContainText("Fin du parcours");
  await click("Bibliothèque d’auteur");
  await click("Cortex");
  await expect(btn(/B · Assisté/)).toHaveAttribute("aria-pressed", "true");
  const files = unzipSync(await get("Exporter le guide IA"));
  for (const path of [
    "SKILL.md",
    "schema.json",
    "START-HERE.md",
    "exemples/lettre.txt",
    "validation/verifier.py",
    "exemples/grand-siecle.md",
  ])
    expect(files["sillage-ai/" + path]?.length).toBeGreaterThan(30);
  await click(/A · Manuel/);
  await click("Essayer la lettre");
  await click("Lire les annotations hors ligne");
  await expect(cx).toContainText("quetes · 2");
  const file = await get("Enregistrer l’analyse");
  expect(JSON.parse(file.toString()).mode).toBe("A");
  expect(requests.length).toBe(0);
  await click("Créer un nouveau livre", cx);
  await saved();
  await click("Bibliothèque d’auteur");
  await click("Cortex");
  await click("Essayer la lettre");
  await shot("cortex");
  await click("Connexion IA", cx);
  await page.getByLabel("Identifiant du modèle").fill("lecture-test");
  await click("Utiliser ce modèle");
  await expect(btn("Analyser cette passe")).toBeDisabled();
  await grant.check();
  await click("Analyser cette passe");
  await expect(cx).toContainText("Proposition · Repères");
  await shot("relecture");
  const pending = await get("Enregistrer l’analyse");
  expect(requests.length).toBe(1);
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Ouvrir dans Cortex").setInputFiles({
    name: "reprise.cortex.json",
    mimeType: "application/json",
    buffer: pending,
  });
  await expect(grant).not.toBeChecked();
  await click("Valider la passe");
  await click(/C · Autonome/);
  await expect(btn("Lancer la série")).toBeDisabled();
  await grant.check();
  await click("Lancer la série");
  await expect(cx).toContainText("Lecture terminée");
  expect(requests.length).toBe(9);
  expect(JSON.stringify(requests)).not.toContain("Vaux-le-Vicomte");
  const result = JSON.parse((await get("Exporter la proposition")).toString());
  expect(result.personnages).toHaveLength(1);
  expect(result.evenements).toHaveLength(1);
  await click("Créer un nouveau livre", cx);
  await saved();
  expect(errors).toEqual([]);
  console.log(
    "Grand Siècle, parcours caché, guide, A, B, reprise, C et neuf appels simulés validés.",
  );
} catch (e) {
  await shot("erreur");
  console.error(errors, (await page.locator("body").innerText()).slice(0, 440));
  throw e;
} finally {
  await browser.close();
}
