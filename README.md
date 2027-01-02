# Senchas
Atelier de création narrative pour écrivains et créateurs de jeux. Tracez la chronologie de vos récits et les ramifications de vos quêtes selon les choix du joueur. Connectez un LLM via LM Studio pour faire dialoguer vos personnages entre eux ou avec le joueur, selon leur vécu, leurs relations et ce qu’ils savent.

## Sillage 0.28.0 bêta 1 · développement

**[Installer Sillage, reprendre un projet et le sauvegarder](docs/distribution.md)** · [Essais de 5 à 45 minutes](docs/essai-beta.md) · [Nouveautés](CHANGELOG.md)

La version bureau est prévue pour Windows x64 (installateur et ZIP) et Linux x64 (AppImage et DEB). Le ZIP Web portable conserve l’accès dans un navigateur. Les deux éditions utilisent les mêmes fichiers de projet. La bibliothèque du navigateur et celle du bureau sont indépendantes. Avant de passer de l’une à l’autre, utilisez **Exporter** puis **Bibliothèque d’auteur → Mes livres → Ouvrir un fichier** avec votre fichier `.sillage` ou JSON.

[Guide d’utilisation](docs/sillage.md) · [Connexion à LM Studio](docs/distribution.md#ia-facultative) · [Notes de bêta](docs/beta.md)

Senchas contient les sources de **Sillage**. Le jeu et LM Studio sont facultatifs. Les paquets destinés aux lecteurs proposent sept exemples indépendants. Le catalogue du jeu reste réservé à la construction de développement.

### De la Cour de France à votre propre récit

**Cortex → Les trois coups** permet de lire une nouvelle entière avec LM Studio, puis de retrouver ses personnages dans le **Salon**. [Guide du lecteur](docs/cortex.md).

Ouvrez **Exemples → Dans l’ombre du Roi-Soleil**. Explorez huit rencontres et trois quêtes, de la Fronde à la majorité de Louis XV. Pour partir de votre propre texte, ouvrez **Cortex → Essayer la lettre → Lire les annotations hors ligne**. La création ouvre une copie indépendante.

[Guide du Grand Siècle et de Cortex](docs/cortex.md) · [Instructions pour une IA](sillage-ai/START-HERE.md) · [Skill](sillage-ai/SKILL.md) · [Schéma](sillage-ai/schema.json)

### Écrire une quête et vérifier ses embranchements

Ouvrez **Bibliothèque d’auteur → Exemples → Le passage du Nord** pour jouer trois fins courtes. Dans **La clef du phare**, choisissez **Scènes → Graphe global → Lire du début**. Enquêtez, vendez la clef ou détruisez-la. Essayez de trouver la preuve qui change le destin des passagers.

[Guide illustré et création d’une campagne](docs/quetes.md) · [Périmètre des vérifications](docs/audit-49-50.md)

### Les héritages de Dûr

Ouvrez **Incarnation → Les héritages de Dûr**. Iris, Noé et Alix ont chacun mille ans devant leur famille. Prenez la première décision en B, puis laissez les descendants choisir en C avec le relais automatique. Ouvrez **Les traces du passé → Coulisses de l’auteur** pour suivre une promesse, un nom ou un secret. [Déposer un legs et essayer un autre avenir](docs/sillage.md#les-héritages-de-dûr).

### Les mille vies de Dûr

Ouvrez **Incarnation** en profil **Expert** ou **Interprète**. Commencez avec Iris, Noé ou Alix sur un livre indépendant. En B, vous décidez aux moments clés. Pour suivre plusieurs générations en C, cochez **Relais automatique au décès** et choisissez **Jusqu’à la fin**. [Jouer une vie et préparer la relève](docs/sillage.md#les-mille-vies-de-dûr).

### Les guerres de la couronne de Dûr

Dans **Vie du monde**, ouvrez **Les trois héritiers** sous **Les guerres de la couronne de Dûr**. Incarnez Lyra et donnez votre voix à Arven, que le testament d’Osric ne désigne pas. Le conseil peut vous suivre, négocier ou prendre les armes. [Essayer les trois parcours et suivre les serments](docs/sillage.md#les-guerres-de-la-couronne-de-dûr).

### Les dynasties de Dûr

Dans **Vie du monde**, choisissez **Les deux couronnes**, **L’enfant sans nom** ou **Le testament de Silas**, puis **Ouvrir les dynasties · 1 000 ans**. Ouvrez **Dynasties → Successions** pour comparer les prétendants et rejouer le verdict dans un projet séparé. Le mode B vous laisse arbitrer. Le mode C laisse les maisons décider. [Mode d’emploi des étapes 41 et 42](docs/sillage.md#les-dynasties-de-dûr).

### Les vendettas de Dûr et les sauvegardes

Dans **Projet**, créez un point nommé, dupliquez le livre ou ouvrez une variante indépendante. Depuis **Historique des sauvegardes**, vous pouvez revenir sur une décision sans écraser la suite déjà écrite. **Exporter une copie complète** emporte votre projet dans un fichier `.sillage`.

Dans **Vie du monde**, choisissez un des trois parcours **Les vendettas de Dûr**. Le mode B vous laisse arbitrer. Pour les mille ans en autonomie, activez les trois réglages en C. Suivez les négociations dans **Observatoire → Héritages → Affaires et réconciliations**. [Mode d’emploi des étapes 39 et 40](docs/sillage.md#les-vendettas-de-dûr).

### Les cicatrices de Dûr

Les [étapes 37 et 38](docs/sillage.md#les-cicatrices-de-dûr) suivent les témoins d’une guerre, leurs héritiers et leurs organisations. Ouvrez **Vie du monde → Observatoire → Héritages**. Pour voir rapidement une guerre armée, choisissez **Fermer le port**. Les trois traversées de référence et leurs résultats sont [documentés ici](docs/distribution.md#essais-sur-mille-ans).

Les livres existants gardent leurs règles. Exportez une copie avant d’ajouter une variante avec héritages. Cette variante nécessite Sillage 0.20, y compris dans un livre au format 15.

### Les trois millénaires de Dûr

Les [étapes 35 et 36](docs/sillage.md#observatoire-historique) ajoutent les héritages politiques, les ressources, les conflits et un comparateur. Le climat équilibré est sélectionné au départ. Les parcours existants conservent les règles précédentes. Les livres qui utilisent ces nouveautés passent au format 15. Gardez une copie pour Sillage 0.18.

Ouvrez la bibliothèque avec la plume, puis **Premiers pas → Simuler un monde**. Choisissez une politique de départ dans **Vie du monde**. Le mode B vous consulte pour les décisions majeures. A reste disponible pour arbitrer chaque initiative. En C, les personnages, les organisations et les intrigues peuvent évoluer seuls. Chaque essai ouvre une copie indépendante.

Pendant le calcul, les autres onglets restent consultables. **Sauvegarder** conserve l’avancement. **Examiner** suspend la simulation pour reprendre la main. Le volet **Mémoire** donne accès aux faits du présent et aux archives. [Mesures et limites](docs/distribution.md#essais-sur-mille-ans).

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

Pour fabriquer le paquet portable avec Python 3, exécuter `npm run package`. Sous Windows, si Python est accessible via `py`, exécuter `npm run build`, puis `py -3 atelier/package.py`. Le résultat se trouve dans `build/public/Sillage-0.28.0-beta.1-Web-portable.zip`.

Pour le bureau, suivez les [étapes de construction Tauri](docs/distribution.md#compilation). La commande de développement qui ouvre le HTML existant garde son emplacement.

### Vérifier l’atelier

- Après compilation, `npm run test:cortex` contrôle les rencontres, un parcours secret, le kit IA et les trois modes dans Chromium avec une API simulée.
- Après compilation, `npm run test:quests` exerce le passage, le phare et une quête vierge sur la version publique. Définissez `SHOTS` sur un répertoire existant pour y enregistrer les captures et les deux exemples au format `.sillage`.

- `npm run test:lives` vérifie les trois millénaires, réouvre chaque livre à 500 et 1 000 ans et contrôle les relais. Définissez `OUT` pour enregistrer ces six archives. Après compilation, `npm run test:lives:browser` teste le jeu et la reprise hors ligne.
- Après compilation, `npm run test:portable` contrôle les sauvegardes, la restauration, un fichier tronqué et le démarrage hors ligne. La variable `SILLAGE_PREVIOUS` peut pointer vers le HTML 0.17.0 bêta 1 pour exercer la reprise.
- `npm run test:beta` contrôle le guide, le diagnostic, la vérification des versions simulée et la reprise de Dûr.
- `npm run test:millennium` simule trois histoires en mode C. Pour garder les trois fichiers finaux, donner à la variable d’environnement `OUT` le chemin d’un dossier vide existant.
- `npm run test:stress` exerce le chargement de gros livres et la simulation longue séparément.

- `npm run lint` analyse le code et `npm test` lance les tests unitaires.
- Après compilation, `npm run test:browser` vérifie la bible, le lecteur, les profils, les révisions, la double lecture à l’aveugle, la reprise en mode C, les épreuves de Dûr, les exports publics et la navigation de 320 à 1 920 pixels. Utiliser un Chromium local via la variable `CHROMIUM` ou installer le navigateur de test avec `npx playwright install chromium`.
- Le [guide de l’atelier](docs/sillage.md) décrit les autres parcours, les réglages de LM Studio et la reprise des projets existants.

Le [catalogue](examples/galaxtrein/intrigues.json) et le [dictionnaire de conditions](examples/galaxtrein/conditions.json) sont des copies d’exemple issues de Galaxtrein au commit `ef07180`. Aucune synchronisation avec le jeu n’est requise.

[Licence du dépôt](LICENSE)
