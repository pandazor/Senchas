# Senchas
Atelier de création narrative pour écrivains et créateurs de jeux. Tracez la chronologie de vos récits et les ramifications de vos quêtes selon les choix du joueur. Connectez un LLM via LM Studio pour faire dialoguer vos personnages entre eux ou avec le joueur, selon leur vécu, leurs relations et ce qu’ils savent.

## Essayer Sillage 0.17.0 bêta 1

**[Installer Sillage, reprendre un projet et le sauvegarder](docs/distribution.md)** · [Nouveautés](CHANGELOG.md)

La version bureau est prévue pour Windows x64 (installateur et ZIP) et Linux x64 (AppImage et DEB). Le ZIP Web portable conserve l’accès dans un navigateur. Les deux éditions utilisent les mêmes fichiers de projet. La bibliothèque du navigateur et celle du bureau sont indépendantes. Avant de passer de l’une à l’autre, utilisez **Exporter** puis **Bibliothèque d’auteur → Mes livres → Ouvrir un fichier** avec votre JSON.

[Guide d’utilisation illustré](https://github.com/pandazor/Senchas/blob/main/README.md) · [Connexion à LM Studio](https://github.com/pandazor/Senchas/blob/main/docs/connexion-ia.md)

Senchas contient les sources de **Sillage**. Le jeu et LM Studio sont facultatifs. Les paquets destinés aux lecteurs proposent cinq exemples indépendants. Le catalogue du jeu reste réservé à la construction de développement.

### Ouvrir un exemplaire portable

Extraire l’archive puis ouvrir `Sillage/Sillage.html`. Dans **Manuscrit**, choisir **Dûr · version longue** pour créer un projet de démonstration indépendant. Dans **Lecteur virtuel**, comparer les impressions des deux premiers chapitres. Dans **Bible du roman → Fils**, suivre le huit de Nélo sur les trois tomes.

Pour passer du retour d’un lecteur à la réécriture, ouvrez **Manuscrit → Dûr · deuxième édition → Réviser**. L’exercice de la poche de Dagna fonctionne hors ligne avec ses lectures d’exemple. [Découvrir les étapes de révision](docs/sillage.md#revision).

Pour contrôler les trois tomes, choisissez **Manuscrit → Dûr · édition imparfaite → Éditer et publier**. Retrouvez vingt écarts, puis ouvrez **Dûr · édition définitive** pour essayer les éditions figées et les exports. [Relire la saga et préparer le livre](docs/sillage.md#direction).

Dans cette version Web, les projets sont enregistrés dans le navigateur. Pour changer de dossier, de navigateur ou d’ordinateur, **exporter le projet JSON** depuis l’ancienne fenêtre, puis choisir **Importer une copie** dans le nouveau dossier. Ce fichier contient aussi les notes privées. Pour partager seulement la prose, passer par **Lire et exporter**.

### Construire depuis les sources

Depuis la racine du dépôt avec Node.js et npm, dans les versions utilisées pour les essais (Node.js 24 et npm 11) ou une version compatible, exécuter les commandes suivantes.

```sh
npm ci
npm run build
```

Ouvrir `build/atelier/Sillage.html`. Sous Linux, `./Atelier.sh` ouvre ce fichier ou le construit s’il manque. Après une modification, utiliser `./Atelier.sh --build`.

Pour fabriquer le paquet portable avec Python 3, exécuter `npm run package`. Sous Windows, si Python est accessible via `py`, exécuter `npm run build`, puis `py -3 atelier/package.py`. Le résultat se trouve dans `build/public/Sillage-0.17.0-beta.1-Web-portable.zip`.

Pour le bureau, suivez les [étapes de construction Tauri](docs/distribution.md#compilation). La commande de développement qui ouvre le HTML existant garde son emplacement.

### Vérifier l’atelier

- Après compilation, `npm run test:portable` contrôle les sauvegardes, la restauration, un fichier tronqué et le démarrage hors ligne. La variable `SILLAGE_PREVIOUS` peut pointer vers le HTML 0.14.0 pour exercer la reprise.
- `npm run test:stress` exerce le chargement de gros livres et la simulation longue séparément.

- `npm run lint` analyse le code et `npm test` lance les tests unitaires.
- Après compilation, `npm run test:browser` vérifie la bible, le lecteur, les profils, les révisions, la double lecture à l’aveugle, la reprise en mode C, les épreuves de Dûr, les exports publics et la navigation de 320 à 1 920 pixels. Utiliser un Chromium local via la variable `CHROMIUM` ou installer le navigateur de test avec `npx playwright install chromium`.
- Le [guide de l’atelier](docs/sillage.md) décrit les autres parcours, les réglages de LM Studio et la reprise des projets existants.

Le [catalogue](examples/galaxtrein/intrigues.json) et le [dictionnaire de conditions](examples/galaxtrein/conditions.json) sont des copies d’exemple issues de Galaxtrein au commit `ef07180`. Aucune synchronisation avec le jeu n’est requise.

[Licence du dépôt](LICENSE)
