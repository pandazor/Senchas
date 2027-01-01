// Toutes les requêtes HTTP sont interceptées, y compris celles vers le réseau local.
import { chromium, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import process from "node:process";
import { URL } from "node:url";
import console from "node:console";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1540, height: 910 } });
page.setDefaultTimeout(5000);
const url = "http://192.168.1.44:1234/v1";
const model = "fiction-locale";
const errors = [];
const posts = [];
let hold;
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, async (route) => {
  const req = route.request();
  if (req.url() !== url + "/chat/completions" || req.method() !== "POST") {
    errors.push(req.url());
    return route.abort();
  }
  posts.push(req.postDataJSON());
  const content = "Réponse de la salle numéro " + posts.length + ".";
  await hold;
  return route.fulfill({
    headers: { "Access-Control-Allow-Origin": "*" },
    json: { choices: [{ message: { content } }] },
  });
});
const role = (type, name) => page.getByRole(type, { name, exact: true });
const click = (name) => role("button", name).click();
const field = (name) => role("textbox", name);
const combo = (name, v) => role("combobox", name).selectOption(v);
const grant = role("checkbox", "Faire confiance pour cette séance");
const address = field("Adresse de base");
const name = field("Identifiant du modèle");
const preview = role("button", "Envoyer au modèle");
const lines = page.locator(".roomLine");
const configure = async () => {
  await click("Connexion IA");
  await expect(address).toHaveValue("http://127.0.0.1:1234/v1");
  await expect(name).toHaveValue("");
  await address.fill(url);
  await expect(grant).toBeDisabled();
  await name.fill(model);
  await expect(grant).not.toBeChecked();
};
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html", import.meta.url).href,
  );
  await click("Table ronde");
  await click("Essayer La huitième caisse");
  await click("Commencer");
  await configure();
  await click("Utiliser ce modèle");
  await combo("Mode de jeu", "Autonome");
  await click("Une réplique");
  await expect(preview).toBeVisible();
  expect(posts).toHaveLength(0);
  await page.getByText("Annuler", { exact: true }).click();
  await click("Connexion IA");
  await grant.check();
  await name.fill("autre");
  await name.fill(model);
  await expect(grant).not.toBeChecked();
  await grant.check();
  await address.fill("https://api.example.org/v1");
  await expect(grant).toHaveCount(0);
  await expect(
    role("checkbox", "Vérifier le texte avant chaque envoi"),
  ).toBeDisabled();
  await address.fill(url);
  await name.fill(model);
  await expect(grant).not.toBeChecked();
  await grant.check();
  await click("Utiliser ce modèle");
  const limit = role("spinbutton", "Limite automatique");
  await limit.fill("3");
  await limit.press("Tab");
  await click("Automatique · 3");
  await expect(lines).toHaveCount(3, { timeout: 8500 });
  expect(posts).toHaveLength(3);
  await combo("Mode de jeu", "Assisté");
  await click("Une réplique");
  await expect(field("Réplique proposée")).toHaveValue(/numéro 4/);
  await click("Rejeter");
  await expect(lines).toHaveCount(3);
  await combo("Mode de jeu", "Autonome");
  let release;
  hold = new Promise((resolve) => {
    release = resolve;
  });
  await click("Automatique · 3");
  await expect.poll(() => posts.length).toBe(5);
  await click("Retirer la confiance");
  release();
  await page.waitForTimeout(1000);
  expect(posts).toHaveLength(5);
  await expect(lines).toHaveCount(3);
  await click("Une réplique");
  await expect(preview).toBeVisible();
  await page.getByText("Annuler", { exact: true }).click();
  await click("Connexion IA");
  await expect(grant).not.toBeChecked();
  await grant.check();
  await click("Utiliser ce modèle");
  await click("Agents");
  await combo("Mode de dialogue", "Immersion");
  await field("Votre message").fill("Quel est votre avis ?");
  await click("Envoyer");
  await expect(page.locator(".history")).toContainText("numéro 6");
  await click("Connexion IA");
  await expect(grant).toBeChecked();
  await grant.uncheck();
  await click("Utiliser ce modèle");
  await expect(page.locator(".history")).toContainText("numéro 6");
  await field("Votre message").fill("Et ensuite ?");
  await click("Envoyer");
  await expect(preview).toBeVisible();
  await page.keyboard.press("Escape");
  await click("Connexion IA");
  await grant.check();
  await click("Utiliser ce modèle");
  expect(posts).toHaveLength(6);
  expect(posts.every((p) => p.model === model && !p.lanGrant)).toBe(true);
  await expect(page.locator(".status")).toContainText("Enregistré");
  const download = page.waitForEvent("download");
  await click("Exporter le projet JSON");
  expect(await readFile(await (await download).path(), "utf8")).not.toMatch(
    /lanGrant|fiction-locale|192\.168\.1\.44/,
  );
  await page.reload();
  await click("Agents");
  await configure();
  await grant.check();
  await click("Utiliser ce modèle");
  await page.locator(".project").click();
  await click("Copier l’exemple");
  await click("Agents");
  await configure();
  expect(errors).toEqual([]);
  console.log(
    "Confiance locale, série autonome, relecture, retrait en vol, export, rechargement et changement de projet validés.",
  );
} finally {
  await browser.close();
}
