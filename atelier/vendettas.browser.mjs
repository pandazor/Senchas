import { chromium, expect } from "@playwright/test";
import process from "node:process";
import { URL } from "node:url";
import { join } from "node:path";
import console from "node:console";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({
  offline: true,
  viewport: { width: 1440, height: 940 },
});
page.setDefaultTimeout(45000);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
const btn = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => btn(name).click();
const saved = () =>
  expect(page.locator(".status")).toContainText("Enregistré", {
    timeout: 45000,
  });
try {
  await page.goto(
    new URL("../build/public/Sillage.html", import.meta.url).href,
  );
  await click("Espaces");
  await click("Expert");
  await click("Mes livres");
  await page
    .getByLabel("Ouvrir un fichier")
    .setInputFiles(join(process.env.OUT, "Vendetta-1-500.sillage"));
  await expect(page.locator(".project")).toContainText("Le prix du sang", {
    timeout: 45000,
  });
  await saved();
  await click("Vie du monde");
  await click("Observatoire");
  await click("Héritages");
  await click("Affaires et réconciliations");
  await click("Guerres relancées");
  await expect(page.locator(".feudSides meter")).toHaveCount(12);
  await page.locator(".feudSides").scrollIntoViewIfNeeded();
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, "affaires.png") });
  await click("Toutes");
  await click("Résolues");
  await click("Enquêter");
  await expect(btn("Autoriser")).toBeVisible({ timeout: 20000 });
  await saved();
  await click("Autoriser");
  await expect(btn("Autoriser")).toHaveCount(0, { timeout: 45000 });
  await saved();
  await click("Projet");
  await click("Historique des sauvegardes");
  await expect(page.locator(".shelfPoint").first()).toContainText(
    "Avant décision",
    { timeout: 15000 },
  );
  console.log(
    "Dossier, 12 jauges, guerre, enquête et sécurité avant arbitrage vérifiés.",
  );
  await page.reload();
  await saved();
  await click("Vie du monde");
  await page.getByLabel("Les vendettas de Dûr").selectOption("2");
  await click("Ouvrir les vendettas · 1 000 ans");
  await expect(page.locator(".project")).toContainText(
    "Les mensonges de nos pères",
  );
  await saved();
  await click("Passer en C pour les trois réglages");
  await saved();
  await click("Un an");
  await expect(btn("Un an")).toBeEnabled({ timeout: 15000 });
  await saved();
  await click("Projet");
  await click("Historique des sauvegardes");
  await expect(page.locator(".shelfPoint").first()).toContainText(
    "Avant simulation",
    { timeout: 15000 },
  );
  console.log("Exemple public, mode C et point avant simulation vérifiés.");
  expect(errors).toEqual([]);
} catch (e) {
  console.log(errors.slice(0, 4));
  console.log((await page.locator("body").innerText()).slice(0, 700));
  throw e;
} finally {
  await browser.close();
}
