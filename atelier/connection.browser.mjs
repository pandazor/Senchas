import { setTimeout } from "node:timers";
// Serveur de test local. Aucun dialogue ne quitte la machine.
import { createServer } from "node:http";
import { URL } from "node:url";
import { readFile } from "node:fs/promises";
import process from "node:process";
import console from "node:console";
import { chromium, expect } from "@playwright/test";
const posts = [],
  net = [],
  errors = [];
const mock = createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Private-Network", "true");
  res.setHeader("Content-Type", "application/json");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.headers.authorization !== "Bearer sillage-essai") {
    res.writeHead(401);
    res.end("{}");
    return;
  }
  if (req.url === "/v1/models") {
    res.end(JSON.stringify({ data: [{ id: "atelier-demo" }] }));
    return;
  }
  if (req.url !== "/v1/chat/completions") {
    res.writeHead(404);
    res.end("{}");
    return;
  }
  let text = "";
  req.setEncoding("utf8");
  for await (const chunk of req) text += chunk;
  const data = JSON.parse(text);
  posts.push(data);
  const q =
    data.messages.length === 1
      ? ""
      : JSON.parse(data.messages[1].content).question;
  const content =
    data.temperature === 0
      ? "1"
      : q === "Attendez"
        ? "Réponse tardive"
        : "Mon premier métier était relieur.";
  const done = () =>
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  if (q === "Attendez") setTimeout(done, 500);
  else done();
});
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
await new Promise((r) => mock.listen(0, "127.0.0.1", r));
const url = "http://127.0.0.1:" + mock.address().port + "/v1";
const page = await browser.newPage({ viewport: { width: 1440, height: 875 } });
page.setDefaultTimeout(4000);
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, (route) => {
  net.push(route.request().url());
  if (
    !route
      .request()
      .url()
      .startsWith(url + "/")
  )
    return route.abort();
  return route.continue();
});
const button = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => button(name).click();
const field = (name) =>
  page.getByRole(
    [
      "Rubrique",
      "Ajouter un exemple",
      "Je parle en tant que",
      "Mode de dialogue",
      "Point de vue des relations",
      "Vue de la carte",
    ].includes(name)
      ? "combobox"
      : name === "Chronologie"
        ? "slider"
        : name === "Premier chapitre"
          ? "spinbutton"
          : name === "Relation secrète"
            ? "checkbox"
            : "textbox",
    { name, exact: true },
  );
const shot = async (n) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/" + n + ".png" });
};
const ask = async (q) => {
  await field("Votre message").fill(q);
  await click("Envoyer");
  await click("Envoyer au modèle");
};
try {
  await page.goto(
    new URL("../build/atelier/Sillage.html", import.meta.url).href,
  );
  await click("Agents");
  await page.getByRole("button", { name: /Dagna/ }).click();
  await page.getByText(/^Fondements ·/).click();
  await field("Rubrique").selectOption("Convictions");
  await field("Ajouter un exemple").selectOption("Aime l’argent");
  await field("Ajouter un exemple").selectOption("Très croyant");
  await expect(field("Convictions")).toHaveValue("Aime l’argent\nTrès croyant");
  await field("Convictions").fill("Écriture privée");
  await shot("fondements");
  await click("Qui es-tu ?");
  await expect(page.locator(".history")).toContainText(
    "Responsable du dispensaire",
  );
  expect(net).toEqual([]);
  await click("Connexion IA");
  await field("Adresse de base").fill(url);
  await click("Tester et lister les modèles");
  await expect(page.getByText(/Erreur HTTP 401/)).toBeVisible();
  await page.locator("input[type=password]").fill("sillage-essai");
  await click("Tester et lister les modèles");
  await expect(field("Identifiant du modèle")).toHaveValue("atelier-demo");
  await shot("connection");
  await page.getByText(/^Modèles par usage/).click();
  await click("Mesurer la vitesse");
  await expect(
    page.getByText(/caractères\/s, chargement compris/),
  ).toBeVisible();
  expect(posts.shift().messages).toEqual([
    { role: "user", content: "Décris la mer en deux phrases." },
  ]);
  await page.getByText(/^Modèles par usage/).click();
  await click("Utiliser ce modèle");
  await field("Votre message").fill("Il manque quelque chose à l'arrivée ?");
  await click("Envoyer");
  await expect(page.locator(".requestPreview")).toContainText("sept caisses");
  await expect(page.locator(".requestPreview")).not.toContainText(
    "Écriture privée",
  );
  await expect(page.locator(".requestPreview")).not.toContainText(
    "huit caisses",
  );
  expect(posts.length).toBe(0);
  await click("Envoyer au modèle");
  await expect(page.locator(".history")).toContainText("Extrait autorisé");
  expect(posts[0].model).toBe("atelier-demo");
  await page.getByText("Dans les coulisses", { exact: true }).first().click();
  await click("Vérifier les sources");
  await expect(
    page.getByRole("combobox", { name: "Paragraphe à documenter" }),
  ).toHaveValue("receipts");
  await page.getByText("Dans les coulisses", { exact: true }).first().click();
  await page.getByText(/^Savoirs et sources ·/).click();

  expect(JSON.stringify(posts)).not.toMatch(
    /sillage-essai|remorqueur|Écriture privée|huit caisses|registre des témoins/,
  );
  await field("Mode de dialogue").selectOption("Immersion");
  await ask("Et avant ce métier ?");
  await expect(page.locator(".history")).toContainText("relieur");
  await page.getByText("Dans les coulisses", { exact: true }).last().click();
  await shot("coulisses");
  await click("Rejeter");
  await ask("Un autre souvenir ?");
  expect(posts[2].messages[1].content).not.toContain("relieur");
  await click("Relire et conserver");
  await field("Texte à retenir").fill("Relieur à Dûr");
  await click("Conserver comme souvenir");
  await expect(page.getByText("Souvenirs · 1")).toBeVisible();
  await ask("Attendez");
  await field("Je parle en tant que").selectOption("yes");
  await page.waitForTimeout(650);
  await expect(page.locator(".history")).not.toContainText("tardive");
  const exporting = page.waitForEvent("download");
  await click("Exporter le projet JSON");
  const json = await readFile(await (await exporting).path(), "utf8");
  expect(json).not.toMatch(/sillage-essai|atelier-demo|127\.0\.0\.1/);
  expect(json).toContain("Relieur à Dûr");
  await click("Fiches");
  await click("Contexte");
  await field("Histoire publique").fill("Le dispensaire ouvre à midi.");
  await click("Évolution");
  await click("Journal");
  await field("Brouillon du personnage").fill("Un texte secret non transmis");
  await page
    .getByText("Brouillon facultatif avec l’IA", { exact: true })
    .click();
  await click("Envoyer ces extraits et rédiger");
  await expect(field("Brouillon du personnage")).toHaveValue(/relieur/);
  const diary = posts.at(-1).messages[1].content;
  expect(diary).toContain("ouvre à midi");
  expect(diary).not.toMatch(
    /sillage-essai|Écriture privée|Relieur à Dûr|secret non transmis/,
  );
  await page.keyboard.press("Escape");
  await page
    .locator("nav")
    .getByRole("button", { name: "Carte", exact: true })
    .click();
  await field("Vue de la carte").selectOption("Géopolitique");
  await expect(page.locator(".mapCard")).toHaveCount(2);
  await page.locator(".connector").first().click();
  await field("Premier chapitre").fill("4");
  await field("Premier chapitre").press("Tab");
  await field("Relation secrète").check();
  await click("Enregistrer le lien");
  await field("Chronologie").press("ArrowRight");
  await expect(page.locator(".connector")).toHaveCount(0);
  await field("Chronologie").press("End");
  await expect(page.locator(".connector")).toHaveCount(1);
  await click("Filtres");
  await field("Point de vue des relations").selectOption("dagna");
  await field("Nom de la vue").fill("Politique secrète");
  await click("Enregistrer la vue");
  await page.keyboard.press("Escape");
  await expect(page.locator(".connector")).toHaveCount(0);
  await expect(page.getByText("Enregistré", { exact: true })).toBeVisible();
  await page.reload();
  await page
    .locator("nav")
    .getByRole("button", { name: "Carte", exact: true })
    .click();
  await field("Vue de la carte").selectOption({ label: "Politique secrète" });
  await expect(page.locator(".mapCard")).toHaveCount(2);
  await expect(page.locator(".connector")).toHaveCount(0);
  expect(errors).toEqual([]);
  console.log(
    "API simulée, autorisation, secrets, improvisation, annulation, chronologie et reprise validés.",
  );
} catch (e) {
  await shot("failure-ai");
  console.log(errors);
  throw e;
} finally {
  await browser.close();
  mock.close();
}
