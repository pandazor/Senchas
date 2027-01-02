import { chromium, expect } from "@playwright/test";
import { join } from "node:path";
import { URL } from "node:url";
import { readFile, writeFile } from "node:fs/promises";
import process from "node:process";
import console from "node:console";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
});
const page = await browser.newPage({ viewport: { width: 1540, height: 910 } });
page.setDefaultTimeout(7500);
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.route(/^https?:/, (r) => {
  errors.push(r.request().url());
  return r.abort();
});
const button = (name, root = page) =>
  root.getByRole("button", { name, exact: typeof name === "string" });
const click = (name, root) => button(name, root).click();
const saved = () => expect(page.locator(".status")).toContainText("Enregistré");
const shot = async (n) => {
  if (process.env.SHOTS)
    await page.screenshot({ path: join(process.env.SHOTS, n + ".png") });
};
const preview = page.locator(".preview");
const play = (name) => click(name, preview);
async function archive(name) {
  await saved();
  const got = page.waitForEvent("download");
  await page.keyboard.press("Control+Shift+s");
  const bytes = await readFile(await (await got).path());
  if (process.env.SHOTS)
    await writeFile(join(process.env.SHOTS, name + ".sillage"), bytes);
  return bytes;
}
try {
  await page.goto(
    new URL("../build/public/Sillage.html", import.meta.url).href,
  );
  await click(/Le passage du Nord/);
  await saved();
  await shot("bac");
  await archive("Le passage du Nord");
  await click("Aperçu");
  for (const name of [
    "Céder ma place",
    "Décharger la malle du gouverneur",
    "Remonter vers les rapides",
  ]) {
    await play(name);
    await expect(preview).toContainText("Fin du parcours");
    await play("Rejouer");
  }
  await click("Bibliothèque d’auteur");
  await click("Exemples");
  await click(/La clef du phare/);
  const file = await archive("La clef du phare");
  await click("Bibliothèque d’auteur");
  await click("Mes livres");
  await page.getByLabel("Ouvrir un fichier").setInputFiles({
    name: "Phare.sillage",
    mimeType: "application/octet-stream",
    buffer: file,
  });
  await saved();
  await click("Graphe global");
  await expect(page.locator(".qnode")).toHaveCount(5);
  await expect(page.locator(".qplot>svg>path")).toHaveCount(6);
  await shot("phare");
  await click("Zoom avant");
  await click("Zoom arrière");
  await click("Ajuster à la fenêtre");
  await page.getByLabel("Rechercher", { exact: true }).last().fill("marchand");
  await expect(page.locator(".qnode")).toHaveCount(1);
  await page.getByLabel("Rechercher", { exact: true }).last().fill("");
  await page
    .getByRole("combobox", { name: "Afficher", exact: true })
    .selectOption({ label: "Le gardien disparu" });
  await expect(page.locator(".qnode")).toHaveCount(1);
  await page
    .getByRole("combobox", { name: "Afficher", exact: true })
    .selectOption("");
  await click("Contrôle des parcours");
  await expect(page.getByRole("dialog")).toContainText("Aucune anomalie");
  await click("Fermer");
  await click(/Détruire/, page.locator(".qplot"));
  await expect(page.getByLabel("Suite dans l’atelier")).toHaveValue("@end");
  await shot("fin");
  await click("Fermer");
  await click("Lire du début");
  await play("Détruire");
  await expect(preview).toContainText("Fin du parcours");
  for (const [decision, reward] of [
    ["Garder le nom sous silence", 30],
    ["Donner le nom du passager", 90],
    ["Reprendre la clef", 0],
  ]) {
    await play("Rejouer");
    await play("Revendre");
    await play(/Suite · Le marchand aveugle/);
    await play(decision);
    await expect(preview).toContainText("Crédits " + reward);
    await expect(preview).toContainText("Fin du parcours");
  }
  for (const proof of [false, true]) {
    await play("Rejouer");
    await play("Enquêter");
    await play(/Suite · Le gardien disparu/);
    await play(proof ? "Examiner les bottes" : "Filer aux archives");
    await play(/Suite · Les registres interdits/);
    await expect(button("Comparer la liste au registre", preview)).toHaveCount(
      proof ? 1 : 0,
    );
    await play(
      proof
        ? "Comparer la liste au registre"
        : "Suivre les traces sur la grève",
    );
    if (proof) {
      await expect(preview).toContainText("Mon père les cache");
      await expect(page.locator(".bar h1")).toHaveText(
        "Les registres interdits",
      );
      await preview.locator("article").scrollIntoViewIfNeeded();
      await shot("preuve");
    }
    await play(/Suite · La lumière des noyés/);
    if (!proof)
      await expect(button(/Montrer la lettre/, preview)).toBeDisabled();
    await play(
      proof
        ? "Montrer la lettre à la patrouille"
        : "Guider les barques à couvert",
    );
    await expect(preview).toContainText(
      proof ? "Crédits 80" : "Crique du Nord ouverte",
    );
    await expect(preview).toContainText("Fin du parcours");
  }
  await click("Graphe global");
  for (const width of [1240, 768, 320]) {
    await page.setViewportSize({ width, height: 845 });
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            globalThis.document.documentElement.scrollWidth -
            globalThis.innerWidth,
        ),
      )
      .toBeLessThan(3);
    await shot("phare-" + width);
  }
  await page.setViewportSize({ width: 1400, height: 890 });
  await click("Organiser");
  await page.getByLabel("Titre de la campagne").fill("Nouveau rivage");
  await click("Quête avec une nouvelle scène");
  await page.getByLabel("Titre de la quête").fill("Le lendemain");
  await click("Voir le graphe");
  await expect(page.locator(".qnode")).toHaveCount(6);
  await click(/à vérifier/);
  await expect(page.getByRole("dialog")).toContainText("Scène inaccessible");
  await shot("controle");
  await click("Fermer");
  await saved();
  await page.reload();
  await saved();
  await click("Graphe global");
  await expect(page.locator(".qnode")).toHaveCount(6);
  await expect(page.locator(".qtools")).toContainText("Nouveau rivage");
  await expect(page.locator(".qtools")).toContainText("Le lendemain");
  await click("Bibliothèque d’auteur");
  await click("Mes livres");
  await page
    .getByLabel("Titre du nouveau projet")
    .fill("Quête sur page blanche");
  await click("Créer et ouvrir");
  await saved();
  await click("Scènes");
  await click("Écrire une scène");
  await page.getByLabel("Titre de la scène").fill("La porte");
  await page.getByLabel("Texte d’ouverture").fill("On frappe.");
  await click(/1 · Nouveau choix/);
  await page.getByLabel("Choix proposé").fill("Fuir");
  await page.getByLabel("Conséquence immédiate").fill("Le couloir est vide.");
  await click("Fermer");
  await click("Graphe global");
  await click("Organiser");
  await click("Créer une campagne");
  await expect(page.getByLabel("Titre de la campagne")).toHaveValue(
    "Quête sur page blanche",
  );
  await click("Voir le graphe");
  await click(/Fuir/, page.locator(".qplot"));
  await page.getByLabel("Suite dans l’atelier").selectOption("@end");
  await click("Fermer");
  await click("Écriture");
  await click("Ajouter un choix");
  await page.getByLabel("Choix proposé").fill("Présenter le sceau");
  await page.getByLabel("Conséquence immédiate").fill("Vous entrez.");
  const need = page.getByLabel("Ajouter une condition", { exact: true });
  await need.fill("sceau");
  await need.press("Enter");
  await page.getByLabel("Masquer ce choix").check();
  await click("Fermer");
  await saved();
  await page.reload();
  await saved();
  await click("Graphe global");
  await click(/à vérifier/);
  await expect(page.getByRole("dialog")).toContainText("Présenter le sceau");
  await click("Fermer");
  await click("Lire du début");
  await expect(button("Présenter le sceau", preview)).toHaveCount(0);
  await preview.locator("summary").click();
  await preview.getByRole("checkbox", { name: /sceau/i }).check();
  await play("Présenter le sceau");
  await expect(preview).toContainText("Vous entrez.");
  await click("Bibliothèque d’auteur");
  await click("Sauvegardes");
  await expect(page.getByRole("dialog")).toContainText(
    "Avant migration au format 21",
  );
  await page
    .getByText("Avant migration au format 21", { exact: true })
    .first()
    .locator("../..")
    .getByRole("button", { name: "Comparer" })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Organisation des campagnes modifiée",
  );
  await expect(page.getByRole("dialog")).toContainText(
    "Ajout ou modification · La porte",
  );
  await page
    .getByText("Avant migration au format 21", { exact: true })
    .first()
    .locator("../..")
    .getByRole("button", { name: "Restaurer une copie" })
    .click();
  await saved();
  const got = page.waitForEvent("download");
  await click("Exporter le projet JSON");
  const restored = JSON.parse(await readFile(await (await got).path(), "utf8"));
  expect(restored.format).toBe(14);
  expect(restored.campaigns).toBeUndefined();
  expect(restored.scenes[0].title).toBe("La porte");
  expect(restored.scenes[0].choices).toHaveLength(1);
  expect(restored.scenes[0].choices[0].end).toBeUndefined();
  expect(errors).toEqual([]);
  console.log(
    "Bac, phare, parcours 3/1/0, preuve, carte, filtres, contrôle et reprise hors ligne vérifiés.",
  );
} catch (error) {
  await shot("debug-quetes");
  console.error(
    (await page.locator("body").innerText()).slice(0, 1160),
    errors,
  );
  throw error;
} finally {
  await browser.close();
}
