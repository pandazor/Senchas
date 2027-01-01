import { chromium, expect } from "@playwright/test";
import { join } from "node:path";
import { URL, pathToFileURL } from "node:url";
import { readFile, mkdtemp, copyFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import process from "node:process";
import console from "node:console";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
page.setDefaultTimeout(7600);
const url = new URL("../build/atelier/Sillage.html", import.meta.url);
const errors = [],
  requests = [];
page.on("pageerror", (err) => errors.push(String(err)));
await page.route(/^https?:/, (r) => {
  if (
    r.request().url() !== "http://127.0.0.1:1234/v1/chat/completions" ||
    r.request().method() !== "POST"
  ) {
    errors.push(r.request().url());
    return r.abort();
  }
  const data = r.request().postDataJSON();
  requests.push(data);
  return r.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    json: {
      choices: [
        {
          message: {
            content: data.messages[0].content.includes("trois solutions")
              ? JSON.stringify(
                  ["Conservatrice", "Narrative", "Audacieuse"].map(
                    (strategie) => ({
                      strategie,
                      texte: "Éline replia le papier. " + strategie,
                      impact: "Le port se souvient du pli.",
                    }),
                  ),
                )
              : "Le reçu portait encore la marque du pli. À vérifier.",
          },
        },
      ],
    },
  });
});
const by = (role, name) => page.getByRole(role, { name, exact: true });
const click = (name) => by("button", name).click();
const dialog = page.getByRole("dialog");
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, label + ".png") });
};
const saved = () => expect(page.locator(".status")).toContainText("Enregistré");
const json = async (name = "Exporter le projet JSON") => {
  await saved();
  const req = page.waitForEvent("download");
  await click(name);
  return JSON.parse(await readFile(await (await req).path(), "utf8"));
};
const opener = () => click("Éditer et publier");
const out =
  process.env.SHOTS || (await mkdtemp(join(tmpdir(), "sillage-livre-")));
const exportFile = async (name, file) => {
  const target = page.waitForEvent("download");
  await click(name);
  await (await target).saveAs(join(out, file));
};
try {
  if (process.env.SILLAGE_PREVIOUS) {
    const oldFile = join(
      await mkdtemp(join(tmpdir(), "sillage-13-")),
      "Sillage.html",
    );
    await copyFile(process.env.SILLAGE_PREVIOUS, oldFile);
    await page.goto(pathToFileURL(oldFile).href + "#deuxieme-edition-de-dur");
    await click("Réviser");
    await by("textbox", "Observation").fill("Éline entend la cloche.");
    await by("combobox", "Mode de révision").selectOption("C");
    await click("Comparaison");
    await click("Préparer la double lecture");
    await click("Fermer");
    const old = await json();
    expect(old.format).toBe(13);
    expect(old.manuscript.edition.queue.length).toBe(2);
    await copyFile(url, oldFile);
    await page.reload();
    const migrated = await json();
    expect(migrated).toMatchObject({ ...old, format: 14 });
    await click("Manuscrit");
    await opener();
    await expect(by("combobox", "Mode éditorial")).toHaveValue("B");
    await click("Épreuve");
    await click("Signet");
    await click("Fermer");
    await saved();
    await page.reload();
    await page.locator("button.project").click();
    expect(await json("Exporter l’original · format 13")).toEqual(old);
    await click("Fermer");
    expect((await json()).manuscript.press.notes.length).toBe(1);
    console.log(
      "Format 13 repris avec variantes, avis, annotations et file C. Original identique.",
    );
  }
  await page.goto(url.href + "#dur-imparfaite");
  await saved();
  await opener();
  await expect(dialog).toContainText("20 à vérifier");
  for (const name of [
    "Cohérence",
    "Mémoire",
    "Intrigues",
    "Correction",
    "Épreuve",
    "Assistants",
    "Composition",
    "Publication",
  ]) {
    await click(name);
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 930 });
      await expect
        .poll(() => dialog.evaluate((d) => d.scrollWidth - d.clientWidth), {
          message: name + " " + width,
          timeout: 1600,
        })
        .toBeLessThan(3);
      if (width !== 390) await shot(name + width);
    }
    await page.setViewportSize({ width: 1440, height: 940 });
  }
  await click("Cohérence");
  await by("textbox", "Justification ou piste de correction").fill(
    "Test strictement privé",
  );
  await by("combobox", "Décision").selectOption("Justifiée");
  await expect(dialog).toContainText("19 à vérifier");
  await click("Épreuve");
  await by("textbox", "Annotation privée").fill("NOTE INTERDITE");
  await click("Consigner l’annotation");
  await click("Lecture seule");
  await click("Suivant");
  await click("Quitter la lecture");
  await click("Composition");
  await by("textbox", "Titre").fill("Les trois témoins");
  await click("Publication");
  await page.getByLabel(/J’ai vérifié/).check();
  await click("Figer une nouvelle édition");
  await expect(dialog).toContainText("Édition figée");
  await click("Composition");
  await by("textbox", "Titre").fill("Après réécriture");
  await click("Publication");
  await by("combobox", "Édition à publier").selectOption({ index: 1 });
  await expect(dialog).toContainText("1 différence(s)");
  await click("Assistants");
  await click("Connexion IA");
  await by("textbox", "Identifiant du modèle").fill("test");
  await by("checkbox", "Vérifier le texte avant chaque envoi").uncheck();
  await click("Utiliser ce modèle");
  await click("Cohérence");
  await click("Proposer trois raccords");
  await click("Envoyer cette étape");
  await click("Examiner les variantes");
  await expect(by("textbox", "Consigne de révision")).toHaveValue(
    /Le port se souvient du pli./,
  );
  await click("Variantes");
  await expect(
    by("combobox", "Montage à examiner").locator("option"),
  ).toHaveCount(3);
  await click("Fermer");
  await opener();
  await click("Assistants");
  await by("combobox", "Mode éditorial").selectOption("C");
  await by("spinbutton", "Pause après").fill("1");
  await by("spinbutton", "Pause après").press("Enter");
  await by("combobox", "Étendue").selectOption("here");
  await click("Préparer la série");
  await click("Lancer la série");
  await expect(dialog).toContainText("2 requête(s) en attente");
  expect(requests).toHaveLength(2);
  expect(JSON.stringify(requests)).not.toMatch(
    /NOTE INTERDITE|Test strictement privé/,
  );
  await click("Fermer");
  await saved();
  await page.reload();
  await click("Manuscrit");
  await opener();
  await expect(dialog).toContainText("En pause");
  await click("Fermer");
  await page.goto("about:blank");
  await page.goto(url.href + "#dur-definitive");
  await saved();
  await opener();
  await expect(dialog).toContainText("Aucun signalement en attente");
  await click("Publication");
  await by("combobox", "Édition à publier").selectOption({ index: 1 });
  await shot("publication-finale");
  for (const [name, ext] of [
    ["EPUB", "epub"],
    ["DOCX", "docx"],
    ["ZIP", "zip"],
    ["HTML", "html"],
    ["Markdown", "md"],
    ["TXT", "txt"],
  ])
    await exportFile(name, "Dur." + ext);
  await page.pdf({ path: join(out, "Dur.pdf"), format: "A4" });
  for (const index of [1, 2]) {
    await by("combobox", "Contenu du fichier").selectOption({ index });
    await page.pdf({ path: join(out, "Tome-" + index + ".pdf"), format: "A4" });
  }
  await by("combobox", "Contenu du fichier").selectOption({ index: 3 });
  await exportFile("EPUB", "Troisieme.epub");
  await page.pdf({ path: join(out, "Troisieme.pdf"), format: "A4" });
  expect(errors).toEqual([]);
  expect(requests).toHaveLength(2);
  console.log(
    "Dûr, 20 écarts, modes B/C, pause, arbitrage, signet, gel, intégrale et tome III vérifiés aux formats 320–1440 px.",
  );
} catch (e) {
  console.error(errors);
  await shot("press-error");
  throw e;
} finally {
  await browser.close();
}
