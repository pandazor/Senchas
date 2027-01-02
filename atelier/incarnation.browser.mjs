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
  await capture("origines");
  await click("Incarner Iris");
  await saved();
  const mode = page.getByRole("combobox", { name: "Autonomie" });
  await expect(mode).toHaveValue("B");
  await capture("jour");
  const sent = [];
  await page.route("http://127.0.0.1:1234/v1/chat/completions", async (r) => {
    sent.push(r.request().postDataJSON());
    await r.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: { choices: [{ message: { content: "Étudier" } }] },
    });
  });
  await page.getByText("Intention libre · IA facultative").click();
  await click("Connexion IA");
  await page
    .getByRole("textbox", { name: "Identifiant du modèle" })
    .fill("modele-test");
  await click("Utiliser ce modèle");
  await page.getByLabel("Note privée").fill("Ce texte est privé");
  await page
    .getByLabel("Que voulez-vous faire ?")
    .fill("Je cherche à apprendre");
  await click("Envoyer pour suggérer une action");
  await expect(
    page.getByRole("combobox", { name: "Action", exact: true }),
  ).toHaveValue("Étudier");
  expect(sent).toHaveLength(1);
  expect(Object.keys(JSON.parse(sent[0].messages[1].content))).toEqual([
    "intention",
    "actions",
  ]);
  expect(JSON.stringify(sent)).not.toContain("Ce texte est privé");
  await expect(btn("Confirmer")).toHaveCount(0);
  await option("Action", "Journal");
  await page.getByLabel("Note privée").fill("Mon secret des quais");
  await click("Préparer mon geste");
  await click("Confirmer");
  await click("Jusqu’à la fin");
  await expect(btn("Confirmer")).toBeVisible();
  await saved();
  await page.reload();
  await expect(btn("Refuser")).toBeVisible();
  await click("Refuser");
  await mode.selectOption("C");
  await expect(page.getByLabel("Relais automatique")).not.toBeChecked();
  await saved();
  await click("Jusqu’à la fin");
  const next = page.getByLabel("Prochaine vie");
  await expect(next).toBeVisible({ timeout: 80000 });
  await saved();
  await capture("heritier");
  await click("Ajouter un tome au manuscrit");
  await saved();
  await expect(btn("Lire dans Manuscrit")).toBeVisible();
  await page.locator(".lvDecision .primary").click();
  await expect(page.locator(".lvHead")).toContainText("Vie 2");
  await expect(page.locator(".lvSpace")).not.toContainText(
    "Mon secret des quais",
  );
  await saved();
  await page.reload();
  await expect(page.locator(".lvHead")).toContainText("Vie 2");
  await page.setViewportSize({ width: 390, height: 840 });
  await capture("mobile");
  expect(
    await page
      .locator(".lvSpace")
      .evaluate((el) => el.scrollWidth - el.clientWidth),
  ).toBeLessThan(3);
  await click("Autre départ");
  await click("Incarner Noé");
  await expect(page.locator(".lvHead")).toContainText("Adolescence");
  await click("Autre départ");
  await click("Incarner Alix");
  await expect(page.locator(".lvMetrics")).toContainText("0 pièces");
  expect(errors).toEqual([]);
  console.log(
    "Trois départs, décision en attente, relais, manuscrit, mobile et reprise hors ligne OK",
  );
} catch (e) {
  console.error(errors);
  await capture("incident");
  throw e;
} finally {
  await browser.close();
}
