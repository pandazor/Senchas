import { chromium, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { URL } from "node:url";
import process from "node:process";
import console from "node:console";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
page.setDefaultTimeout(5000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const posts = [];
await page.route(/^https?:/, (r) => {
  if (
    r.request().url() === "http://127.0.0.1:1234/v1/chat/completions" &&
    r.request().method() === "POST"
  ) {
    posts.push(r.request().postDataJSON());
    return r.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: {
        choices: [
          { message: { content: "Le dernier bateau partit sans nous." } },
        ],
      },
    });
  }
  errors.push(r.request().url());
  return r.abort();
});
const by = (role, name) => page.getByRole(role, { name, exact: true });
const click = (name) => by("button", name).click();
const dialog = page.getByRole("dialog");
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, label + ".png") });
};
const saved = () => expect(page.locator(".status")).toContainText("Enregistré");
const out = process.env.SHOTS;
async function save(name, ext) {
  const pending = page.waitForEvent("download");
  await click(name);
  const file = await pending;
  const data = await readFile(await file.path());
  if (out) await writeFile(join(out, "Dur-trilogie." + ext), data);
  return data;
}
const prose = by("textbox", "Texte de la scène");
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html#roman-de-dur", import.meta.url)
      .href,
  );
  await saved();
  await expect(prose).toHaveValue(/hérita de ses poches/);
  const demo = JSON.parse(
    (await save("Exporter le projet JSON", "json")).toString(),
  );
  expect(demo.manuscript.pages).toHaveLength(111);
  await shot("nvDemo");
  await click("Lire et exporter");
  expect((await save("Markdown", "md")).toString()).toContain(
    "Mousse".toLowerCase(),
  );
  expect((await save("Word (.docx)", "docx")).toString()).not.toContain(
    "Inventions du brouillon",
  );
  if (out)
    await page.pdf({
      path: join(out, "Dur-trilogie.pdf"),
      format: "A4",
      margin: { top: "2cm", bottom: "2cm", left: "2cm", right: "2cm" },
    });
  await click("Fermer");
  await click("Suivante");
  await click("Suivante");
  await click("Répéter la scène");
  await by("textbox", "Intervention de l’auteur").fill("Le navire s’éloigne.");
  await click("Intervenir");
  await click("Jouer les tours");
  await dialog.getByRole("checkbox").first().check();
  await click("Insérer la sélection");
  await expect(prose).toHaveValue(/Le navire s’éloigne/);
  await click("Versions");
  await click("Restaurer cette version");
  await expect(prose).not.toHaveValue(/Le navire s’éloigne/);
  await click("Coécrire");
  await click("Proposer un passage");
  await expect(by("textbox", "Proposition à relire")).toBeVisible();
  await click("Refuser");
  await click("Coécrire");
  await click("Connexion IA");
  await by("textbox", "Identifiant du modèle").fill("modele-test");
  await click("Utiliser ce modèle");
  await by("checkbox", "Utiliser le modèle connecté").check();
  expect(posts).toHaveLength(0);
  await click("Envoyer au modèle");
  await expect(by("textbox", "Proposition à relire")).toHaveValue(
    "Le dernier bateau partit sans nous.",
  );
  expect(posts).toHaveLength(1);
  expect(JSON.stringify(posts)).not.toContain("Inventions du brouillon");
  await click("Ajouter à la suite");
  await expect(prose).toHaveValue(/partit sans nous/);
  await by("combobox", "Mode d’écriture").selectOption("C");
  await click("Premier jet");
  await by("combobox", "Portée").selectOption("chapitre");
  await click("Préparer le parcours");
  await click("Lancer la série hors ligne");
  await expect(dialog).toContainText("1 à traiter");
  await click("Fermer");
  await saved();
  await page.reload();
  await click("Manuscrit");
  await click("Reprendre · 1");
  await click("Lancer la série hors ligne");
  await expect(dialog).toContainText("Préparer le parcours");
  await click("Fermer");
  await saved();
  await click("Bilan");
  await expect(dialog).toContainText("mots");
  await click("Fermer");
  for (const width of [1920, 1660, 1460, 1190, 1024, 891, 700, 390, 320]) {
    await page.setViewportSize({ width, height: 860 });
    expect(
      await page.locator("html").evaluate((e) => e.scrollWidth),
      String(width),
    ).toBeLessThanOrEqual(width);
    if (width === 390 || width === 1660) await shot("nv" + width);
  }
  await page.setViewportSize({ width: 1400, height: 850 });
  await expect(by("combobox", "Mode d’écriture")).toHaveValue("C");
  expect(errors).toEqual([]);
  console.log(
    "Roman, lecture, versions, répétition, coécriture, reprise en C et petits écrans vérifiés.",
  );
} catch (e) {
  await shot("nvError");
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
