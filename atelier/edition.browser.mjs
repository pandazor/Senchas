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
page.setDefaultTimeout(4600);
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
            content: data.messages[0].content.includes("huit entiers")
              ? JSON.stringify({
                  avis: "Le pli retient mon attention.",
                  notes: [78, 50, 45, 95, 40, 5, 50, 75],
                  mystere: "ouvert",
                })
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
try {
  if (process.env.SILLAGE_PREVIOUS) {
    const file = join(
      await mkdtemp(join(tmpdir(), "sillage-livre-")),
      "Sillage.html",
    );
    await copyFile(process.env.SILLAGE_PREVIOUS, file);
    await page.goto(pathToFileURL(file).href + "#roman-long-de-dur");
    await by("textbox", "Texte de la scène").fill("Ma version du dispensaire.");
    await click("Étoffer");
    await click("Préparer la réécriture");
    await click("Fermer");
    const old = await json();
    expect([12, 13]).toContain(old.format);
    expect(old.manuscript.studio.jobs.length).toBeGreaterThan(0);
    await copyFile(url, file);
    await page.reload();
    const migrated = await json();
    expect(migrated).toMatchObject({ ...old, format: 14 });
    await click("Manuscrit");
    await click("Réviser");
    await click("Nouvelle remarque");
    await by("textbox", "Observation").fill("La cour du dispensaire.");
    await click("Fermer");
    await saved();
    await page.reload();
    await page.locator("button.project").click();
    expect(await json("Exporter l’original · format " + old.format)).toEqual(
      old,
    );
    await click("Fermer");
    expect((await json()).manuscript.edition.cards[0].text).toBe(
      "La cour du dispensaire.",
    );
    console.log(
      `Format ${old.format} repris et original vérifié, versions, avis et file de travail conservés.`,
    );
  }
  await page.goto(url.href + "#deuxieme-edition-de-dur");
  await saved();
  if (!(await by("button", "Réviser").isVisible())) await click("Manuscrit");
  await click("Réviser");
  await expect(by("combobox", "Mode de révision")).toHaveValue("B");
  await expect(by("textbox", "Observation")).toHaveValue(/Dagna/);
  await shot("carnet13");
  for (const tab of [
    "Carte de lecture",
    "Intentions",
    "Lectures",
    "Carnet",
    "Variantes",
    "Comparaison",
    "Conséquences",
  ]) {
    await click(tab);
    for (const width of [1440, 1010, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect
        .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth))
        .toBeLessThan(3);
      if (width === 1440 || width === 390) await shot(tab + width);
    }
    await page.setViewportSize({ width: 1440, height: 940 });
  }
  await expect(dialog).toContainText("Le dernier trajet");
  await click("Variantes");
  const chapter = by("combobox", "Chapitre ou scène");
  const initialChapter = await chapter.inputValue();
  const version = page.getByLabel(/^Texte proposé/);
  for (const [title, fragment] of [
    ["Le quatrième Célian", "l’étiquette"],
    ["Le dernier trajet", "une épingle"],
  ]) {
    const option = chapter.locator("option").filter({ hasText: title }).first();
    await chapter.selectOption(await option.getAttribute("value"));
    await expect(version).toHaveValue(new RegExp(fragment));
    await expect(by("button", "Adopter ce montage")).toBeEnabled();
  }
  await chapter.selectOption(initialChapter);
  await expect(version).toHaveValue(/plié en huit/);
  expect(requests).toHaveLength(0);
  await click("Lectures");
  await click("Créer un profil");
  await by("textbox", "Nom du lecteur").fill("Astrid");
  await by("textbox", "Regard du lecteur").fill("Suis le fil.");
  await click("Comparaison");
  await click("Connexion IA");
  await by("textbox", "Identifiant du modèle").fill("test");
  await by("checkbox", "Vérifier le texte avant chaque envoi").uncheck();
  await click("Utiliser ce modèle");
  await click("Préparer la double lecture");
  await click("Envoyer cette étape");
  await click("Envoyer cette étape");
  await expect(dialog).toContainText("Le pli retient");
  expect(requests).toHaveLength(2);
  expect(requests[0].messages[0]).toEqual(requests[1].messages[0]);
  expect(JSON.stringify(requests)).not.toMatch(
    /Vingt-sept ans|Ramener le regard|Éline hérite|cause du décès/,
  );
  await click("Carnet");
  await click("Retravailler ce passage");
  await by("combobox", "Mode de révision").selectOption("C");
  await by("combobox", "Après chaque variante").selectOption("profil-4");
  await click("Préparer les variantes");
  await click("Lancer la série");
  await expect.poll(() => requests.length, { timeout: 8500 }).toBe(5);
  await expect(page.locator(".edQueue")).toHaveCount(0);
  expect(requests[3].messages[0]).toEqual(requests[4].messages[0]);
  expect(JSON.stringify(requests.slice(3))).not.toContain("Ramener le regard");
  await by("combobox", "Après chaque variante").selectOption("");
  await by("spinbutton", "Pause après").fill("1");
  await by("spinbutton", "Pause après").press("Enter");
  await by("checkbox", "Narrative").check();
  await click("Préparer les variantes");
  await click("Lancer la série");
  await expect(dialog).toContainText("1 requête en attente");
  await click("Fermer");
  const before = await json();
  await page.reload();
  await click("Manuscrit");
  await click("Réviser");
  await expect(dialog).toContainText("1 requête en attente");
  expect(requests).toHaveLength(6);
  await click("Vider la file");
  await click("Variantes");
  await click("Adopter ce montage");
  await expect(dialog).toHaveCount(0);
  const changed = await json();
  expect(
    changed.manuscript.pages.filter((q) => q.text.includes("marque du pli")),
  ).toHaveLength(1);
  expect(
    before.manuscript.pages.filter((q) => q.text.includes("marque du pli")),
  ).toHaveLength(0);
  await click("Versions");
  await click("Restaurer cette version");
  await expect(dialog).toHaveCount(0);
  expect((await json()).manuscript.pages.map((x) => x.text)).toEqual(
    before.manuscript.pages.map((x) => x.text),
  );
  await click("Lecteur virtuel");
  await page
    .getByRole("button", { name: /^Créer une fiche/ })
    .first()
    .click();
  await expect(by("textbox", "Observation")).toHaveValue(/Éline/);
  await by("combobox", "Mode de révision").selectOption("A");
  await click("Lectures");
  await by("textbox", "Retour du lecteur").fill("Autre lecture à la main.");
  await click("Consigner la lecture");
  await expect(dialog).toContainText("Autre lecture à la main.");
  await click("Carnet");
  await click("Retravailler ce passage");
  await click("Écrire ma variante");
  await page.getByLabel(/^Texte proposé/).fill("Mon texte à moi.");
  await click("Conséquences");
  await page.getByRole("checkbox").first().check();
  await click("Fermer");
  const manual = await json();
  expect(manual.manuscript.edition.drafts[0].text).toBe("Mon texte à moi.");
  expect(manual.manuscript.edition.drafts[0].follow).toHaveLength(1);
  expect(requests).toHaveLength(6);
  expect(errors).toEqual([]);
  console.log(
    "Carte, profils, lectures isolées, série C suspendue, montage, restauration, carnet et 320 px validés.",
  );
} catch (err) {
  console.log(errors);
  await shot("edition-error");
  throw err;
} finally {
  await browser.close();
}
