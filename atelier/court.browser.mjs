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
  await click("Vie du monde");
  await option("Les guerres de la couronne de Dûr", "Les trois héritiers");
  await click("Ouvrir les guerres · 1 000 ans");
  await saved();
  await click("Dynasties");
  await click("Salle des prétendants");
  await option("Incarner", "Lyra");
  await option("Regard sur la cour", "Lyra");
  await expect(
    page.getByRole("combobox", { name: "Incarner", exact: true }),
  ).toBeDisabled();
  await option("Personne à soutenir", "Arven");
  await option("Initiative", "Financer en secret");
  await page.getByLabel("Motif du geste").fill("La rive nous doit sa liberté.");
  await click("Soumettre mon geste");
  await expect(btn("Autoriser")).toBeVisible();
  await click("Autoriser");
  await saved();
  await option("Regard sur la cour", "Iris");
  await expect(page.getByLabel("Motif du geste")).toHaveValue("");
  await expect(
    page.getByRole("combobox", { name: "Incarner", exact: true }),
  ).toHaveValue("iris");
  await page.reload();
  await click("Vie du monde");
  await click("Dynasties");
  await click("Salle des prétendants");
  await expect(page.locator(".courtRoom")).toContainText(
    "La rive nous doit sa liberté.",
  );
  await option("Regard sur la cour", "Iris");
  await expect(page.locator(".courtRoom")).not.toContainText(
    "La rive nous doit sa liberté.",
  );
  await option("Regard sur la cour", "Lyra");
  await expect(page.locator(".courtRoom")).toContainText(
    "La rive nous doit sa liberté.",
  );
  await option("Regard sur la cour", "Auteur · tous les secrets");
  await page.locator(".courtRoom").scrollIntoViewIfNeeded();
  await capture("cour");
  await page.setViewportSize({ width: 390, height: 850 });
  const room = page.locator(".courtRoom");
  await room.scrollIntoViewIfNeeded();
  await capture("mobile");
  expect(
    await room.evaluate((e) => e.scrollWidth - e.clientWidth),
  ).toBeLessThan(3);
  await page.setViewportSize({ width: 1440, height: 940 });
  await click("Réunir le conseil à la table ronde");
  await expect(
    page.getByText("Conseil de succession", { exact: false }).first(),
  ).toBeVisible();
  await saved();
  expect(errors).toEqual([]);
  console.log(
    "Appui extérieur, arbitrage, reprise, confidentialité, écran étroit et table ronde vérifiés.",
  );
} catch (error) {
  console.log(errors);
  await capture("debugCour");
  throw error;
} finally {
  await browser.close();
}
