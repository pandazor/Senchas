[Accueil](../README.md) · [Connexion IA](connexion-ia.md) · [Manuscrit](manuscrit.md) · [Univers](univers.md)

# Installer Sillage et retrouver ses projets

Sillage fonctionne sous Windows et Linux dans un navigateur récent. Le fichier contient l’interface et les exemples. Une fois le fichier construit ou extrait, vous pouvez fermer le terminal et écrire hors ligne. Galaxtrein, LM Studio et un compte en ligne sont facultatifs.

## Avec une archive portable

Si vous avez reçu `Sillage-0.12.1.zip`, extrayez le dossier entier à un emplacement que vous conserverez, puis ouvrez **`Sillage/Sillage.html`**. Vous y trouverez aussi `LISEZ-MOI.txt` et les licences. Vous pouvez ajouter le fichier HTML à vos favoris.

**Le ZIP des sources sur GitHub demande une compilation.** Si le dossier contient `package.json` et `atelier/`, suivez le parcours ci-dessous.

## Depuis les sources

Téléchargez les [sources de dev en ZIP](https://github.com/pandazor/Senchas/archive/refs/heads/dev.zip) et extrayez-les. Vous pouvez aussi utiliser Git.

```sh
git clone --branch dev https://github.com/pandazor/Senchas.git
cd Senchas
```

Installez [Node.js avec npm](https://nodejs.org/fr/download). L’atelier a été construit avec Node.js 24 et npm 11. Le premier téléchargement des dépendances nécessite une connexion Internet. Ouvrez un terminal **dans le dossier qui contient `package.json`**.

### Windows avec PowerShell

```powershell
node --version
npm.cmd --version
npm.cmd ci
npm.cmd run build
Start-Process .\build\atelier\Sillage.html
```

### Linux

```bash
node --version
npm --version
npm ci
npm run build
xdg-open ./build/atelier/Sillage.html
```

Dans les deux cas, vous pouvez aussi ouvrir `build/atelier/Sillage.html` par double-clic. Sous Linux, `bash Atelier.sh` ouvre le fichier et le construit s’il manque. `bash Atelier.sh --build` le reconstruit sans l’ouvrir.

### Créer une archive à emporter

Cette étape est facultative. Avec Python 3 disponible sous le nom `python3`, lancez `npm run package`. Sous Windows, si Python est installé avec le lanceur `py`, exécutez `npm.cmd run build` puis `py -3 atelier/package.py`.

Le résultat se trouve dans `build/atelier/Sillage-0.12.1.zip`. L’archive contient l’outil et ses exemples. **Vos projets restent dans le navigateur** et voyagent séparément au format JSON.

## Reprendre un projet

Vous retrouvez normalement le dernier projet en ouvrant le même fichier avec le même profil du navigateur. Les textes sont stockés localement dans IndexedDB. Une fenêtre privée, un autre navigateur ou un nouvel emplacement du fichier peuvent vous présenter une bibliothèque vide.

1. Dans l’ancienne fenêtre, attendez **Enregistré**, puis cliquez sur **Exporter** en haut à droite. Conservez le JSON dans votre dossier de travail. Vous pouvez ajouter la date au nom du fichier.
2. Fermez l’ancienne fenêtre. Installez la nouvelle version. Le format 12 est commun aux versions 0.12.0 et 0.12.1.
3. Cliquez sur le nom du projet en haut à gauche. Sous **Rouvrir un projet**, recherchez son titre. La recherche reconnaît « dur » et « Dûr ».
4. Si votre projet manque, choisissez **Importer une copie**, sélectionnez le JSON complet puis vérifiez un passage ou une rencontre. Donnez un nom distinct à la copie importée pour la retrouver.
5. Pour reprendre une génération interrompue, reconnectez le modèle depuis [Connexion IA](connexion-ia.md). Les autorisations de la séance précédente ont expiré.

![La fenêtre Mes projets propose la création, l’import et la recherche par nom](images/projets.png)

### Quel fichier conserver ?

| Besoin | Commande | Contenu |
| --- | --- | --- |
| Continuer à écrire sur un autre ordinateur | **Exporter** dans le bandeau | Projet JSON, images, secrets, notes privées et brouillons. La clé de connexion IA en est exclue. |
| Partager le roman avec un lecteur | **Manuscrit → Lire et exporter** | Prose et titres en Markdown, Word ou PDF via l’impression |
| Donner un rôle à un modèle de langage | **Fiche LLM** sur un personnage | Rubriques sélectionnées en Markdown ou JSON |

Seul le premier fichier permet la reprise du projet entier. Ouvrir un exemple crée un projet séparé. Pour le retrouver plus tard, ouvrez le HTML sans raccourci de démonstration puis utilisez **Mes projets**.

### Si quelque chose bloque

- **La page de GitHub ne montre que le guide.** Passez sur [dev](https://github.com/pandazor/Senchas/tree/dev) ou utilisez le ZIP de cette branche.
- **npm ne trouve pas `package.json`.** Ouvrez le dossier extrait qui contient directement ce fichier. Vérifiez que vous n’êtes pas encore dans l’archive.
- **Une modification concurrente est signalée.** Exportez les changements de chaque fenêtre sous des noms distincts avant de fermer quoi que ce soit. Rouvrez une seule fenêtre et importez la version à récupérer.
- **Le stockage du navigateur est indisponible.** Exportez immédiatement, puis essayez dans un profil normal où les données des sites sont autorisées. Gardez une copie sur disque avant toute suppression des données du navigateur.
- **Le projet est déclaré invalide.** Vérifiez qu’il s’agit du JSON du bandeau et conservez l’original intact. Pour certains anciens projets migrés automatiquement, **Mes projets** propose aussi d’exporter leur format d’origine.

Pour mettre à jour un clone Git sans modification locale, exportez d’abord votre projet et fermez Sillage. Depuis la branche `dev`, exécutez `git pull --ff-only origin dev`, puis réinstallez les dépendances et reconstruisez le HTML comme ci-dessus.
