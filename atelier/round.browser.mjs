import { chromium, expect } from "@playwright/test";
import process from "node:process";
import { URL } from "node:url";
import console from "node:console";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1540, height: 910 } });
page.setDefaultTimeout(4300);
const errors = [],
  requests = [];
let response = "Nous pouvons vérifier les signatures ensemble.";
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, async (route) => {
  const req = route.request();
  if (req.url() !== "http://127.0.0.1:1234/v1/chat/completions") {
    errors.push(req.url());
    return route.abort();
  }
  requests.push(req.postData());
  const content = response;
  if (content === "Réponse tardive") await page.waitForTimeout(600);
  return route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    json: { choices: [{ message: { content } }] },
  });
});
const role = (type, name) => page.getByRole(type, { name, exact: true });
const click = (name) => role("button", name).click();
const combo = (name, v) => role("combobox", name).selectOption(v);
const field = (name) => role("textbox", name);
const log = page.locator(".roomLog");
const lines = log.locator(".roomLine");
const shot = async (label) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/" + label + ".png" });
};
const checkSize = async (width, height) => {
  await page.setViewportSize({ width, height });
  await page.waitForTimeout(140);
  expect(
    await page.locator("html").evaluate((el) => el.scrollWidth),
  ).toBeLessThanOrEqual(width);
};
const save = () => expect(page.locator(".status")).toContainText("Enregistré");
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html", import.meta.url).href,
  );
  await click("Agents");
  await page.getByText(/^Fondements ·/).click();
  await combo("Rubrique", "Exemples de dialogue");
  await click("Ajouter mon exemple");
  await field("Texte de l’exemple").fill("Quelque chose cloche.");
  await click("Enregistrer et insérer");
  await expect(field("Exemples de dialogue")).toHaveValue(/cloche/);
  await page.getByText(/Mes exemples ·/).click();
  await field("Exemple personnel 1").fill("Je ne comprends pas.");
  await combo("Ajouter un exemple", { label: "★ Je ne comprends pas." });
  await click("Retirer l’exemple 1");
  await expect(field("Exemples de dialogue")).toHaveValue(
    /cloche.\nJe ne comprends pas./,
  );
  await combo("Tempérament", "Yandere");
  await combo("Style", "Majordome");
  await role("checkbox", "Préférences").check();
  await page.locator('input[list="Apprécie"]').fill("le respect");
  await click("Qu’aimes-tu ?");
  await field("Votre message").fill("et si je dit que je t'aime bien ?");
  await click("Envoyer");
  await expect(page.locator(".history")).toContainText("Affection · Gêne");
  await click("Scènes");
  await click("Réunir les personnages");
  await expect(field("Titre de la rencontre")).toHaveValue(
    "La huitième caisse",
  );
  await page.getByText("Annuler", { exact: true }).click();
  await click("Essayer La huitième caisse");
  await shot("preparation");
  await checkSize(320, 740);
  await checkSize(1540, 910);
  await click("Commencer");
  await click("Une réplique");
  await click("Une réplique");
  await click("Une réplique");
  await expect(log).toContainText("sept caisses");
  await expect(log).toContainText("huit caisses");
  await shot("round");
  await click("Intervenir");
  await click("Aparté");
  await role("checkbox", "Dagna").check();
  await field("Message privé").fill("Indice isolé");
  await click("Intervenir maintenant");
  await expect(log).toContainText("Indice isolé");
  await combo("Point de vue du fil", "desk");
  await expect(log).not.toContainText("Indice isolé");
  await combo("Point de vue du fil", "");
  await click("Faire sortir Nélo");
  await click("Intervenir");
  await field("Événement public").fill("On ferme le rideau.");
  await click("Intervenir maintenant");
  await click("Faire entrer Nélo");
  await combo("Point de vue du fil", "nelo");
  await expect(log).not.toContainText("rideau");
  await combo("Point de vue du fil", "");
  await click("Intervenir");
  await click("Direction");
  await combo("Diriger", "desk");
  await combo("Nouvelle intention", "Enquêter");
  await combo("Émotion", "Gêne");
  await field("Nouvel objectif privé (facultatif)").fill("Ma note secrète");
  await click("Intervenir maintenant");
  await click("Créer une variante");
  await field("Titre de la variante").fill("Autre version");
  await click("Ouvrir la variante");
  await click("Intervenir");
  await page
    .getByRole("dialog", { name: "Intervention de l’auteur" })
    .getByRole("button", { name: "Incarnation", exact: true })
    .click();
  await combo("J’incarne", "dagna");
  await combo("Interpeller", "desk");
  await field("Ma réplique").fill("Vous mentez !");
  await click("Intervenir maintenant");
  await click("Comparer");
  await expect(page.locator(".content")).toContainText(
    "8 interventions communes",
  );
  await shot("compare");
  await click("Bilan");
  await click("Tout le dialogue public");
  const txt = page.waitForEvent("download");
  await click("Exporter en texte");
  const data = await readFile(await (await txt).path(), "utf8");
  expect(data).not.toMatch(/Indice isolé|note secrète/);
  expect(data).toContain("Vous mentez");
  await click("Ajouter à la chronologie");
  await click("Créer une scène");
  await click("Lire la scène");
  await expect(page.locator("h1")).toHaveText("Autre version");
  await click("Table ronde");
  await expect(lines).toHaveCount(9);
  await click("Revenir en arrière");
  await expect(lines).toHaveCount(8);
  await save();
  await page.reload();
  await click("Table ronde");
  await expect(lines).toHaveCount(8);
  await checkSize(320, 740);
  await shot("small-round");
  await checkSize(840, 640);
  await page.locator("html").evaluate((el) => (el.style.fontSize = "125%"));
  await checkSize(840, 640);
  await page.locator("html").evaluate((el) => (el.style.fontSize = ""));
  await checkSize(1540, 910);
  expect(requests).toEqual([]);
  await click("Connexion IA");
  await field("Identifiant du modèle").fill("modele-de-test");
  await click("Utiliser ce modèle");
  await combo("Mode de jeu", "Assisté");
  await click("Une réplique");
  await click("Envoyer au modèle");
  await expect(field("Réplique proposée")).toHaveValue(/signatures/);
  expect(requests[0]).not.toMatch(
    /note secrète|Indice isolé|détourné|au dépôt|protéger mon identité/i,
  );
  await field("Réplique proposée").fill("Montrez-moi vos signatures.");
  await click("Valider la réplique");
  await expect(log).toContainText("Montrez-moi vos signatures.");
  await combo("Mode de jeu", "Autonome");
  response = "Réponse tardive";
  await click("Automatique · 8");
  await click("Envoyer au modèle");
  await expect.poll(() => requests.length).toBe(2);
  await click("Pause");
  await page.waitForTimeout(950);
  await expect(log).not.toContainText("Réponse tardive");
  response = "J’ai encore un doute.";
  await click("Une réplique");
  await click("Envoyer au modèle");
  await expect(log).toContainText(response);
  await combo("Mode de jeu", "Classique");
  await click("Un tour");
  await expect(role("button", "Un tour")).toBeVisible({ timeout: 7000 });
  await combo("Inviter en cours de séance", "broker");
  await combo("Point de vue du fil", "broker");
  await expect(lines).toHaveCount(1);
  await save();
  const json = page.waitForEvent("download");
  await click("Exporter le projet JSON");
  const content = await readFile(await (await json).path(), "utf8");
  expect(content).not.toContain("modele-de-test");
  const b = JSON.parse(content);
  expect(b.meetings).toHaveLength(2);
  expect(b.meetings[1].events).toHaveLength(8);
  expect(b.timeline).toHaveLength(1);
  expect(b.scenes[0].lines.map((l) => l.line)).toContain("Vous mentez !");
  expect(errors).toEqual([]);
  console.log(
    "Bibliothèque, affection, quatre interventions, écoute, variantes, bilan, reprise, IA simulée et écrans étroits validés.",
  );
} catch (e) {
  await shot("failure-round");
  console.log(errors);
  throw e;
} finally {
  await browser.close();
}
