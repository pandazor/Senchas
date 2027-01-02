# Bilan de vérification · Sillage 0.26.0 bêta 1

Cette passe couvre le dépôt Senchas, les deux variantes Web compilées sous Linux, le stockage local et les exemples. Pour découvrir le résultat dans l’application, suivre le [guide des quêtes](quetes.md). Pour reprendre un livre, voir [le guide d’utilisation](sillage.md).

**Résultat de la passe du 2 janvier 2027.** Compilation TypeScript et contrôle ESLint réussis. Les 265 tests de l’atelier (30 fichiers), les 23 essais longs (8 fichiers), les 26 parcours Chromium et les 3 essais du stockage Rust sont passés, après correction et relance des parcours concernés. Les trois contrôles de reprise sur copies sont également passés lors de l’exécution isolée. Les archives Web et sources ont été vérifiées localement, sans mise en ligne.

## 49.1 · Parcours de l’application

Les 26 scripts de navigation utilisent des profils Chromium temporaires avec Playwright. Les écrans étroits sont vérifiés par redimensionnement, jusqu’à 320 px sur les parcours qui le prévoient.

| Espaces | Parcours contrôlés |
| --- | --- |
| Accueil, aide, bibliothèque | Profils, changement de livre, exemple indépendant, navigation au clavier, ouverture hors ligne, diagnostic, archive abîmée, copie et variante |
| Scènes et quêtes | Arbre, dialogues, campagne, zoom, recherche, conditions, relecture, choix masqué, blocage expliqué, fin et restauration de l’ancienne version |
| Fiches, carte, lore, chronologie et essai libre | Liens, dates, visibilité des secrets, export d’un personnage, mémoire et sentiments |
| Agents, connexion et table ronde | Interventions de l’auteur, autorisation locale, retrait en cours de génération, série autonome, reprise et isolement entre projets |
| Vie du monde et incarnation | Modes B et C, pause, arbitrage, sociétés, intrigues, guerres, générations, réconciliations, héritages et relais |
| Sagas, manuscrit et coécriture | Transmission vers un chapitre, trois tomes, bible, lecteur, sélection, variantes, restauration et reprise |
| Révision et publication | Cohérence, arbitrage, signet, gel, export du troisième tome et de l’intégrale |

Les parcours de connexion utilisent une API simulée. La qualité des dialogues d’un modèle réel, le réseau d’un autre PC, les installateurs Windows et Linux et le lancement de l’interface native ne sont pas couverts par cette passe. Les tests de stockage natif sont décrits plus bas.

## 49.2 · Correctifs et contrôles de régression

- **Suite involontaire.** Un choix sans destination reprenait la suite commune. La nouvelle option **Fin du parcours** termine réellement la lecture. Le mode **Automatique** garde le comportement des anciens livres. La suppression d’une destination ne doit pas envoyer silencieusement le lecteur vers une autre scène.
- **Aperçu.** Le titre et la scène courante suivent le parcours. Le lecteur voit les conditions manquantes et peut rejouer sans inscrire ses découvertes dans le lore de l’auteur.
- **Vie du monde.** Un changement de mode demandé pendant l’écriture suivant un arbitrage pouvait être ignoré. Les commandes concernées attendent la fin de la sauvegarde. Le test vérifie l’activation du mode C et la reprise de la variante.
- **Table ronde.** Le test d’intervention cible le bon bouton « Incarnation », même si la navigation propose un espace homonyme.
- **Historique.** La comparaison distingue révision des scènes et modification du classement. L’activation des héritages conserve le format d’une campagne.

## 49.3 · Reprise et charge

1. L’essai de mise à jour ouvre la version Web précédente, crée un projet de test et passe à la nouvelle construction. L’import d’une archive abîmée est contrôlé séparément.
2. Sur un livre sans campagne, la création de la première campagne déclenche un point **Avant migration au format 21**. Le test compare les versions, restaure une copie, relit le JSON et vérifie le format 14 d’origine, les choix et l’absence de fin ajoutée. Conserver un export de départ pour tout retour à une ancienne application.
3. Le contrôle facultatif de reprise utilise un dossier de copies. Il ouvre chaque archive, la réencode, migre un exemplaire en mémoire, vérifie le contenu initial et, pour les mondes concernés, simule la suite puis compare le journal antérieur. Aucune archive d’utilisateur ne fait partie des exemples.
4. Trois essais Rust isolent le stockage natif de `vault.rs` sous Linux. Ils vérifient le conflit de révision et la récupération, la conservation de la version précédente après un échec d’écriture et la rotation des points nommés par livre.

Le banc de charge a exporté une archive synthétique de 29 753 270 octets en 803 ms et l’a relue en 848 ms. Elle associe 500 000 mots, 2 000 fiches et 10 000 repères chronologiques. Mesure ponctuelle sur la machine de test, hors rendu graphique. Les parcours de dynasties dépassent 100 Mo à mille ans. L’édition d’une scène évite désormais de recopier les journaux de simulation à chaque frappe.

Les contrôles longs couvrent aussi 100 organisations, 24 graines dans chacun des trois climats et les scénarios de Dûr sur mille ans. Sur un poste avec peu de mémoire libre, exécuter les simulations, l’import de grands livres et les essais dans Chromium successivement. Un premier essai de reprise lancé en parallèle des simulations a été interrompu.

## 49.4 et 50 · Atelier de quêtes

Le [tutoriel illustré](quetes.md) accompagne la prise en main, la création et le diagnostic d’une campagne. Les deux exemples sont accessibles dans **Exemples**, y compris dans la version Web portable.

| Étape | Critère contrôlé |
| --- | --- |
| 50.1 · Organisation | Une scène relève d’une seule quête. Changer l’entrée, déplacer ou dissocier une scène conserve le récit. |
| 50.2 · Graphe global | Affichage des cinq quêtes du phare, des transitions, de la recherche et du zoom. L’auteur peut modifier une destination, filtrer la vue et relancer la lecture à l’entrée. |
| 50.3 · Contrôle | Les chemins gardent leurs propres indices et dépenses. Deux indices pris sur des chemins incompatibles ne suffisent pas à ouvrir un choix. Le contrôle distingue un cycle jouable d’une boucle sans sortie et signale les prérequis impossibles et les scènes isolées. |
| 50.4 · Exemples | Trois fins au bac. Au phare, trois quêtes, une quête ou aucune selon la décision. Les essais comparent l’enquête avec et sans preuve et les trois issues de la revente, à 30, 90 et 0 crédit. |

Le diagnostic explore jusqu’à **4 096 états par campagne** avec 20 biens de départ. Le message « Analyse partielle » marque la limite. Pour les conditions imposées par un jeu externe, les délais et les expirations, compléter la vérification dans **Contexte d’essai**.

## Reproduire les essais

Depuis le dépôt de développement avec les dépendances installées, utiliser Node.js 24 et Chromium. Playwright peut aussi utiliser le chemin d’un exécutable fourni par la variable `CHROMIUM`.

```bash
npm run lint
npm test -- --maxWorkers=1
npm run build
npm run test:quests
npm run test:portable
python3 atelier/package.py
python3 tools/release.py --platform web
```

Pour tester aussi le changement de version, définir `SILLAGE_PREVIOUS` avec le chemin absolu du fichier HTML précédent avant `npm run test:portable`. Pour écrire les captures et les deux exemples, définir `SHOTS` avec un dossier vide existant avant `npm run test:quests`.

Les deux premières simulations suivantes créent les livres nécessaires aux parcours d’historique, d’héritage et de vendettas. Prévoir de l’espace pour plusieurs grandes archives et exécuter les essais un à un.

```bash
set -e
export OUT="$(mktemp -d)"
npm run test:millennium
npm run test:vendettas
for suite in stress climates dynasties courts lives heritage
do
  npm run "test:$suite"
done
for parcours in atelier/*.browser.mjs
do
  node "$parcours"
done
```

Pour vérifier des livres personnels, utiliser un répertoire séparé contenant uniquement **des copies** de fichiers `.sillage`. La comparaison porte sur les données du livre après décodage. L’ordre des propriétés JSON peut changer sans modifier les valeurs. Le résultat de cette vérification reste local.

```bash
RESUME_FOLDER="/chemin/vers/les-copies" PLAY=1 HERITAGE=1 \
  node_modules/.bin/vitest run checks/resume.test.ts --reporter=verbose --silent=false
```
