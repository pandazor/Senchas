import { Buffer } from "node:buffer";
import { chromium, expect } from "@playwright/test";
import { zipSync, strToU8 } from "fflate";
import { URL } from "node:url";
import process from "node:process";
import console from "node:console";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1330, height: 875 } });
const errors = [],
  sent = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.setDefaultTimeout(4500);
const button = (name, root = page) =>
  root.getByRole("button", { name, exact: typeof name === "string" });
const click = async (name, root) => button(name, root).click();
const cx = page.locator(".cortex");
const field = page.getByLabel("Ouvrir dans Cortex");
page.on("dialog", (d) => d.accept());
const put = (name, buffer) =>
  field.setInputFiles({
    name,
    buffer: Buffer.from(buffer),
    mimeType: "application/octet-stream",
  });
const archive = (obj) =>
  zipSync(
    Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, strToU8(v)])),
  );
try {
  await page.route("http://127.0.0.1:14546/", (route) =>
    route.fulfill({
      path: new URL("../build/public/Sillage.html", import.meta.url).pathname,
      contentType: "text/html",
    }),
  );
  await page.goto("http://127.0.0.1:14546/");
  await click("Cortex");
  await expect(button(/B · Assisté/)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Livre entier", { exact: true })).toBeVisible();
  await put(
    "roman.docx",
    archive({
      "word/document.xml":
        '<w:document xmlns:w="urn:test"><w:p><w:r><w:t>Le port</w:t></w:r></w:p></w:document>',
    }),
  );
  const text = page.getByLabel("Texte à analyser");
  await expect(text).toHaveValue(/Le port/);
  await put(
    "roman.epub",
    archive({
      "META-INF/container.xml":
        '<container><rootfile full-path="A/livre.opf"/></container>',
      "A/livre.opf":
        '<package><manifest><item id="a" href="b.xhtml"/><item id="b" href="a.xhtml"/></manifest><spine><itemref idref="b"/><itemref idref="a"/></spine></package>',
      "A/a.xhtml": "<html><body><h1>Un</h1><p>au port</p></body></html>",
      "A/b.xhtml": "<html><body><p>en mer</p></body></html>",
    }),
  );
  await expect(text).toHaveValue(/au port[\s\S]*en mer/);
  const pdf = await browser.newPage();
  await pdf.setContent("<p>Le livre de Port-Sel</p>");
  await put("texte.pdf", await pdf.pdf());
  await pdf.close();
  await expect(text).toHaveValue(/Port-Sel/, { timeout: 10000 });
  await click("Effacer", cx);
  await click("Les trois coups", cx);
  await expect(cx).toContainText("4 sections");
  const mocked = [
    {
      personnes: [
        ["Nils", "Batelier"],
        ["Maëlle", "Gardienne"],
      ],
      faits: [
        [
          "Maëlle trouve une clé de cuivre",
          "Maëlle",
          "secret",
          "Une clé de cuivre",
        ],
        [
          "Trois coups ferment le chenal",
          "Nils|Maëlle",
          "connu",
          "Trois coups",
        ],
      ],
    },
    {
      personnes: [["Jonas", "chef", "le Merle"]],
      faits: [["Nils a vu la clé", "Nils", "connu", "Une clé de cuivre"]],
    },
    {
      personnes: [["Maëlle", "Gardienne"]],
      faits: [["Le Merle se montre", "Maëlle", "connu", "Le Merle"]],
    },
    {
      personnes: [["Nils", "batelier"]],
      faits: [
        ["Jonas a pris la fuite", "Nils", "connu", "Le Merle prit la fuite"],
      ],
    },
  ];
  await page.route(
    "http://127.0.0.1:1234/v1/chat/completions",
    async (route) => {
      const d = route.request().postDataJSON();
      sent.push(d);
      const input = JSON.parse(d.messages[1].content);
      if (input.chapitre === 2 && sent.length === 2) return route.abort();
      const content = input.chapitre
        ? JSON.stringify(mocked[input.chapitre - 1])
        : "J’ai entendu les trois coups.";
      await route.fulfill({
        headers: { "Access-Control-Allow-Origin": "*" },
        json: { choices: [{ message: { content }, finish_reason: "stop" }] },
      });
    },
  );
  async function connect() {
    await click("Connexion IA");
    await page.getByLabel("Identifiant du modèle").fill("mistral-test");
    await click("Utiliser ce modèle");
  }
  await connect();
  await cx.getByRole("checkbox").check();
  await click("Lire le livre");
  await expect(cx).toContainText("Connexion impossible");
  await expect(cx).toContainText("1 / 4 fragments");
  await expect(cx).toContainText("Sauvegarde locale");
  expect(sent).toHaveLength(2);
  await page.reload();
  if (!(await button("Cortex").isVisible()))
    await click("Bibliothèque d’auteur");
  await click("Cortex");
  if ((await button(/Reprendre · Les trois coups/).count()) === 0)
    await page.waitForTimeout(600);
  await click(/Reprendre · Les trois coups/);
  await expect(cx).toContainText("1 / 4 fragments");
  await connect();
  await expect(cx.getByRole("checkbox")).not.toBeChecked();
  await click(/C · Autonome/, cx);
  await cx.getByRole("checkbox").check();
  await click("Poursuivre la lecture");
  await expect(cx).toContainText("Lecture terminée");
  expect(sent.map((p) => JSON.parse(p.messages[1].content).chapitre)).toEqual([
    1, 2, 2, 3, 4,
  ]);
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/cortex.png" });
  await click("Créer un nouveau livre", cx);
  await expect(page.locator(".readingRoom")).toBeVisible();
  await expect(page.locator(".readingRoom")).not.toContainText("Jonas");
  await expect(button(/B · Interprétation/)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await click("Discuter avec Nils");
  await connect();
  await page.getByLabel("Votre question").fill("Qu’as-tu entendu ?");
  await click("Envoyer");
  if (await button("Envoyer au modèle").isVisible())
    await click("Envoyer au modèle");
  await expect(page.locator(".visitLog")).toContainText("les trois coups");
  expect(JSON.stringify(sent[5])).not.toMatch(/cuivre|Jonas|Merle/);
  await expect(page.locator(".status")).toContainText("Enregistré");
  await page.reload();
  await page.getByText("Reprendre une conversation").click();
  await click(/Nils · Section 1/);
  await expect(page.locator(".visitLog")).toContainText("les trois coups");
  await click("Personnages", page.locator(".visit"));
  await page.getByLabel(/J’ai lu jusqu’à/).selectOption("4");
  await expect(page.locator(".readingRoom")).toContainText("Jonas");
  if (process.env.SHOTS)
    await page.screenshot({ path: process.env.SHOTS + "/salon.png" });
  await click("Inviter Maëlle");
  await click("Inviter Nils");
  await click("Réunir les invités");
  await expect(page.locator(".round")).toBeVisible();
  await click("Salon");
  await click(/C · Uchronie/);
  await click("Créer ma variante");
  await expect(page.locator(".readingRoom h1")).toContainText("Uchronie");
  expect(errors).toEqual([]);
  console.log(
    "Imports DOCX EPUB PDF, B, interruption puis C, reprise, dialogue et secrets, table et variante OK.",
  );
} catch (e) {
  console.error(errors, await cx.locator('[role="alert"]').allTextContents());
  throw e;
} finally {
  await browser.close();
}
