# Senchas

Atelier de création narrative pour écrivains et créateurs de jeux. Tracez la chronologie de vos récits et les ramifications de vos quêtes selon les choix du joueur. Connectez un LLM via LM Studio pour faire dialoguer vos personnages entre eux ou avec le joueur, selon leur vécu, leurs relations et ce qu’ils savent.

## Premiers pas dans Sillage

**Senchas** est le dépôt de **Sillage**, l’atelier qui s’ouvre dans votre navigateur. Vous pouvez écrire un roman, jouer une scène et simuler plusieurs générations hors ligne. Une connexion à un modèle de langage permet aussi d’improviser des dialogues ou de demander un avis de lecture.

**[Installer sous Windows ou Linux](docs/installation.md)** · **[Utiliser LM Studio](docs/connexion-ia.md)** · **[Écrire et relire un roman](docs/manuscrit.md)** · **[Créer un univers et ses personnages](docs/univers.md)**

La branche `main` accueille ce guide. **[La branche dev contient le code de l’application](https://github.com/pandazor/Senchas/tree/dev)**. Si vous avez téléchargé un dossier qui contient uniquement la documentation et la licence, suivez les [instructions pour obtenir les sources](docs/installation.md#depuis-les-sources).

![Le manuscrit de Dûr avec le plan à gauche, la scène au centre et les coulisses à droite](docs/images/manuscrit.png)

### Un premier essai sans IA

1. Ouvrez `Sillage.html`. Sur un navigateur vierge, l’atelier affiche **La huitième caisse**. Huit caisses sont parties et sept sont arrivées. Choisissez **Aperçu** pour essayer une décision.
2. Ouvrez **Manuscrit → Dûr · version longue**. Une copie indépendante des trois tomes s’ouvre. Le projet précédent reste accessible par son nom dans **Mes projets**.
3. Choisissez **Lecteur virtuel**. Comparez les deux premiers avis déjà inclus. Qu’a retenu le lecteur de la poche de Dagna ? Revenez au texte avec **Ouvrir dans le manuscrit**.
4. Cliquez sur **Exporter** en haut de la fenêtre pour garder le projet complet sur disque. Le JSON contient aussi les secrets de l’auteur. Pour partager uniquement la prose, passez par **Lire et exporter** dans le manuscrit.

### Trouver le bon outil

| Votre objectif | Par où commencer |
| --- | --- |
| Écrire la première scène d’un roman | [Manuscrit → Commencer un roman](docs/manuscrit.md#partir-de-zero) |
| Tester une quête et ses conséquences | [Scènes → Arbre des choix](docs/univers.md#une-quete-a-choix) |
| Donner une voix à un personnage | [Essai libre et Agents](docs/univers.md#un-personnage) |
| Réunir plusieurs personnages et intervenir | [Table ronde](docs/univers.md#une-rencontre) |
| Faire évoluer un clan ou une saga | [Vie du monde](docs/univers.md#une-simulation) |
| Dépanner une connexion sur deux ordinateurs | [Réseau et diagnostic](docs/connexion-ia.md#depannage) |
| Retrouver un ancien projet | [Sauvegarde et reprise](docs/installation.md#reprendre-un-projet) |

Le bouton **Guide** ou **Ctrl + K** (⌘ + K sur Mac) explique l’espace ouvert. Cherchez une action comme « rumeur », « réécriture » ou « sauvegarde ». Sur un petit écran, cherchez la boussole en haut, puis **Bibliothèque** ou **Plan du manuscrit** pour retrouver la colonne de gauche.

<details>
<summary>Voir le guide intégré</summary>

![Le guide propose les neuf espaces et une recherche par action](docs/images/guide.png)

</details>

Guide de la version **0.12.1** · [Sources](https://github.com/pandazor/Senchas/tree/dev) · [Licence](LICENSE)
