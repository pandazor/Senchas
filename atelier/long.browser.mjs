import { chromium, expect } from "@playwright/test";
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
          {
            message: {
              content: posts.at(-1).messages[0].content.includes("tableau JSON")
                ? JSON.stringify([{ titre: "Poche", texte: "À vérifier" }])
                : "Le dernier bateau partit sans nous.",
            },
          },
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
const prose = by("textbox", "Texte de la scène");
try {
  await page.goto(
    new URL(
      "../build/atelier/Sillage.html#roman-long-de-dur",
      import.meta.url,
    ).href,
  );
  await saved();
  await expect(prose).toHaveValue(/hérita de ses poches/);
  await expect(by("combobox", "Mode d’écriture")).toHaveValue("B");
  await click("Bible du roman");
  await shot("bible12");
  await click("Ajouter une note");
  await by("textbox", "Sujet").fill("BÉQUILLES-SECRET");
  await by("combobox", "Statut du récit").selectOption("Secret d’auteur");
  await click("Relever les faits");
  await click("Connexion IA");
  await by("textbox", "Identifiant du modèle").fill("test");
  await by("checkbox", "Vérifier le texte avant chaque envoi").uncheck();
  await click("Utiliser ce modèle");
  await click("Extraire les propositions");
  await expect(by("textbox", "Sujet")).toHaveValue("Poche");
  await expect(by("combobox", "Statut du récit")).toHaveValue(
    "Invention proposée",
  );
  await click("Fermer");
  await click("Lecteur virtuel");
  await click("Interroger le lecteur");
  await expect(dialog).toContainText("Le dernier bateau partit sans nous.");
  await expect(dialog).toContainText("Impressions de lecture");
  await shot("lecteur12");
  expect(JSON.stringify(posts.at(-1))).not.toMatch(
    /Vingt-sept ans|BÉQUILLES-SECRET|Maëra/,
  );
  await click("Fermer");
  const start = await prose.inputValue();
  await prose.evaluate((e) => {
    e.focus();
    e.setSelectionRange(3, 10);
  });
  await click("Étoffer");
  await expect(by("combobox", "Étendue")).toHaveValue("passage");
  await click("Préparer la réécriture");
  await click("Envoyer cette étape");
  await shot("rewrite12");
  await click("Adopter ce montage");
  await click("Fermer");
  await expect(prose).toHaveValue(
    start.slice(0, 3) + "Le dernier bateau partit sans nous." + start.slice(10),
  );
  await click("Lecteur virtuel");
  await expect(dialog).toContainText("Lecture périmée");
  await click("Fermer");
  await click("Versions");
  await click("Restaurer cette version");
  await expect(prose).toHaveValue(start);
  await by("combobox", "Mode d’écriture").selectOption("C");
  await click("Étoffer");
  await by("combobox", "Étendue").selectOption("chapitre");
  await click("Préparer la réécriture");
  await click("Lancer la série");
  await expect(dialog).toContainText("Variantes à relire");
  expect(posts.length).toBe(4);
  await click("Fermer");
  await saved();
  await page.reload();
  await click("Manuscrit");
  await page.getByRole("button", { name: /^Étoffer/ }).click();
  await expect(dialog).toContainText("En pause");
  await expect(dialog).toContainText("Variantes à relire");
  expect(posts.length).toBe(4);
  expect(JSON.stringify(posts)).not.toContain("BÉQUILLES-SECRET");
  for (const width of [1440, 1010, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThan(3);
  }
  expect(errors).toEqual([]);
  console.log(
    "Bible, extraction, lecteur, sélection, restauration et arrêt de C après rechargement vérifiés.",
  );
} catch (e) {
  console.log(errors);
  await shot("longError");
  throw e;
} finally {
  await browser.close();
}
