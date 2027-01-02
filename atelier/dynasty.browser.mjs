import { chromium, expect } from "@playwright/test";
import process from "node:process";
import { URL } from "node:url";
import console from "node:console";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({
  offline: true,
  viewport: { width: 1370, height: 890 },
});
const btn = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => btn(name).click();
const saved = () =>
  expect(page.locator(".status")).toContainText("Enregistré", {
    timeout: 45000,
  });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.setDefaultTimeout(15000);
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html", import.meta.url).href,
  );
  await click("Vie du monde");
  await page.getByLabel("Les dynasties de Dûr").selectOption("0");
  await click("Ouvrir les dynasties · 1 000 ans");
  await saved();
  await click("Dynasties");
  await expect(page.locator(".dynTree")).toContainText("Arven");
  await click("Lois de la maison");
  await page.getByLabel("Règle de succession").selectOption("Partage");
  await click("Soumettre la loi");
  await click("Refuser");
  await saved();
  await click("Un an");
  await expect(page.getByText(/Arven épouse Lyra/).first()).toBeVisible();
  await click("Autoriser");
  await saved();
  await page.reload();
  await click("Vie du monde");
  await click("Dynasties");
  await page.getByLabel("Personne au centre").selectOption({ label: "Arven" });
  await expect(page.locator(".dynTree")).toContainText("Lyra");
  await click("Pactes et adoption");
  await expect(page.getByLabel("Acte à préparer")).toBeVisible();
  await click("Successions");
  await expect(page.locator(".dynClaims").first()).toBeVisible();
  await click("Arbre");
  await page.getByLabel("Personne au centre").selectOption({ label: "Arven" });
  await page.locator(".dynTree").scrollIntoViewIfNeeded();
  if (process.env.OUT)
    await page.screenshot({ path: process.env.OUT + "/arbre.png" });
  await page.setViewportSize({ width: 380, height: 800 });
  await expect(page.locator(".dynTree")).toBeVisible();
  await page.locator(".dynTree").scrollIntoViewIfNeeded();
  if (process.env.OUT)
    await page.screenshot({ path: process.env.OUT + "/mobile.png" });
  await page.setViewportSize({ width: 1370, height: 890 });
  if (process.env.LONG) {
    await click("Bibliothèque d’auteur");
    await page.getByLabel("Ouvrir un fichier").setInputFiles(process.env.LONG);
    await expect(page.locator(".project")).toContainText("testament", {
      timeout: 90000,
    });
    await saved();
    await click("Vie du monde");
    await click("Dynasties");
    await page.getByLabel("Maison observée").selectOption("maison-silas");
    await click("Successions");
    await expect(page.getByText("Qui aurait dû hériter ?")).toBeVisible();
    const records = page.getByLabel("Comparer à la date de la décision");
    const first = await records
      .locator("option")
      .filter({ hasText: "Verdict" })
      .last()
      .getAttribute("value");
    await records.selectOption(first);
    await click("Créer une variante avant cette décision");
    await expect(page.getByRole("dialog")).toBeVisible();
    await click("Créer la variante");
    await saved();
    await expect(page.locator(".project")).toContainText("Variante", {
      timeout: 100000,
    });
    await saved();
    await expect(btn("Autoriser")).toBeVisible();
    const issue = page.getByLabel("Issue de la contestation");
    await issue.selectOption("Accord");
    await expect(issue).toHaveValue("Accord");
    await saved();
    await click("Autoriser");
    await expect(btn("Autoriser")).toHaveCount(0, { timeout: 30000 });
    await saved();
    await click("Dynasties");
    await expect(page.locator(".dynHouse header").last()).toContainText("· B", {
      timeout: 30000,
    });
  }
  expect(errors).toEqual([]);
  console.log("Succession, mariage, veto, réouverture et généalogie vérifiés.");
} catch (error) {
  if (process.env.OUT)
    await page.screenshot({ path: process.env.OUT + "/debug.png" });
  throw error;
} finally {
  await browser.close();
}
