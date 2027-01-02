import { chromium, expect } from "@playwright/test";
import { URL } from "node:url";
import process from "node:process";
import console from "node:console";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({
  offline: true,
  viewport: { width: 1440, height: 940 },
});
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const btn = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => btn(name).click();
const option = (name, label) =>
  page.getByRole("combobox", { name, exact: true }).selectOption({ label });
const saved = () =>
  expect(page.locator(".status")).toContainText("Enregistré", {
    timeout: 55000,
  });
page.setDefaultTimeout(12500);
const capture = async (tag) => {
  if (process.env.OUT)
    await page.screenshot({ path: process.env.OUT + "/" + tag + ".png" });
};
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html", import.meta.url).href,
  );
  await click("Incarnation");
  await click("Les héritages de Dûr");
  await capture("recits");
  await click("Incarner Iris");
  await expect(page.getByRole("combobox", { name: "Autonomie" })).toHaveValue(
    "B",
  );
  await click("Tenir mon poste");
  await saved();
  await page.reload();
  await expect(page.locator(".lvDecision")).toContainText("les douves");
  await click("Confirmer");
  await saved();
  await page.getByText("Un acte fondateur", { exact: true }).click();
  await option("Acte à transmettre", "Fonder une école");
  await page
    .getByLabel("Preuve ou objet facultatif")
    .fill("Le sceau de la première classe");
  await click("Préparer l’acte");
  await expect(page.locator(".lvDecision")).toContainText("Fortune -8");
  await click("Confirmer");
  await saved();
  await page.getByText("Mes dernières volontés", { exact: true }).click();
  await option("Nature du legs", "Lettre");
  await page
    .getByLabel("Texte du pli")
    .fill("Le double de la clé se trouve au moulin.");
  await click("Préparer le dépôt");
  await click("Confirmer");
  await saved();
  await click("Les traces du passé");
  await expect(page.locator(".heTree")).toContainText("moulin");
  await page
    .getByLabel("Regard sur le passé")
    .selectOption({ label: "Coulisses de l’auteur" });
  await option("Acte d’origine", "An 1 · Le serment de la couronne");
  await capture("traces");
  await page.setViewportSize({ width: 390, height: 840 });
  expect(
    await page
      .locator(".lvSpace")
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThan(3);
  await capture("mobile");
  await btn("Rejouer avant cet acte").first().click();
  await saved();
  await click("Examiner le choix fondateur");
  await expect(btn("Relever la grille")).toBeVisible();
  await click("Relever la grille");
  await click("Confirmer");
  await saved();
  await expect(page.locator(".lvSpace")).not.toContainText("moulin");
  await click("Autre départ");
  await click("Incarner Alix");
  await saved();
  await click("Activer les héritages sur une copie");
  await saved();
  await expect(btn("Les traces du passé")).toBeVisible();
  expect(errors).toEqual([]);
  console.log("Décision, lettre, arbre, variante et activation sur copie OK");
} catch (e) {
  console.error(errors);
  await capture("incident");
  throw e;
} finally {
  await browser.close();
}
