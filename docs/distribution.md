# Sillage · installer, écrire et reprendre un livre

[Accueil](../README.md) · [Guide complet](sillage.md) · [Nouveautés](../CHANGELOG.md)

## Choisir une édition

Les cinq fichiers sont des options indépendantes. Cette bêta x64 sert aux essais. Les exécutables Windows produits localement sont non signés. La première validation a eu lieu sous Linux. Il reste à tester le lancement sur Windows et les mises à niveau sur les deux systèmes avant une diffusion générale.

| Environnement | Fichier à choisir | Premier lancement |
|---|---|---|
| Windows, installation | `Windows-x64.exe` | Lancer l’installateur. Vérifier la provenance du fichier et l’empreinte fournie. |
| Windows, sans installateur | `Windows-portable.zip` | Extraire tout le dossier et ouvrir `Sillage.exe`. Laisser les DLL fournies à côté de l’exécutable. Le moteur Microsoft Edge WebView2 doit être disponible. |
| Linux, sans installation | `Linux-x64.AppImage` | Dans les propriétés du fichier, autoriser son exécution. Le lancer depuis son dossier. |
| Debian et distributions compatibles | `Linux-x64.deb` | Ouvrir le paquet avec l’installateur de la distribution. Il déclare le type de fichier `.sillage`. |
| Windows ou Linux, navigateur | `Web-portable.zip` | Extraire le ZIP puis ouvrir `Sillage/Sillage.html` dans un navigateur récent hors navigation privée. |

Le ZIP Windows transporte le programme. Les projets sont conservés dans le profil de la machine. Pour emporter un livre, exporter aussi son fichier. Voir les indications de Tauri pour [Windows et WebView2](https://v2.tauri.app/distribute/windows-installer/) et [AppImage](https://v2.tauri.app/distribute/appimage/).

## Reprendre un projet

1. Dans l’ancienne version, attendre **Enregistré** puis cliquer sur **Exporter**. Garder ce JSON d’auteur dans un dossier distinct et fermer l’ancienne fenêtre.
2. Sur le Web, rouvrir le fichier HTML au même endroit dans le même navigateur et le même profil. Si le livre est déjà présent, continuer directement. Le bureau possède sa propre bibliothèque.
3. Pour transférer le projet, cliquer sur la plume en haut à gauche, puis **Mes livres → Ouvrir un fichier**. Choisir le JSON ou le fichier `.sillage`. L’original reste intact. Le bureau accepte également un chemin de projet au démarrage.
4. Vérifier le texte le plus récent, les annotations et la dernière édition. Sauvegarder une copie `.sillage` sur un autre support. Pour revenir à 0.14, utiliser le JSON d’origine dans une copie séparée.

Un fichier `.sillage` est une archive ZIP structurée avec manifeste, projet et images. Sillage contrôle son intégrité et son format. Ne pas la recompresser avec un autre outil. La limite est de 192 Mio par fichier et 5 000 images distinctes extraites. Le projet JSON ou `.sillage` comprend les notes privées et les secrets. Partager les formats de publication avec les lecteurs. Les réglages de l’interface, la connexion IA et les autres points de restauration restent sur la machine.

![Première ouverture avec choix de profil, import et exemples](bibliotheque.png)

## Les cinq entrées de la bibliothèque

- **Mes livres** permet de continuer, chercher, mettre en favori, dupliquer, archiver et désarchiver. Le statut résume le stade du manuscrit. Archiver conserve le projet.
- **Exemples** ouvre une copie indépendante. Explorer les deux éditions de Dûr, la succession du **Trône de cendre**, les personnages de **La dernière auberge** ou les trois choix du **Passage du Nord**.
- **Sauvegardes** permet de nommer un point avant une réécriture, comparer les textes et titres des passages et **Restaurer une copie**. Une copie contient aussi les autres données du projet.
- **Espaces** règle les onglets et l’objectif de mots pour la séance de concentration. Les profils Romancier, Créateur d’univers, Scénariste de jeux, Expérimentateur et Historien donnent accès aux outils utiles pour démarrer. Expert réaffiche tous les onglets.
- **Intelligence artificielle** donne accès à la connexion et aux modèles par usage. Le guide de l’atelier s’ouvre aussi avec **Ctrl+K**.

## Protéger ses textes

La saisie déclenche l’enregistrement local. Le premier point automatique puis les points espacés par défaut de cinq minutes conservent les révisions modifiées. La sélection cumule les six plus récents, un point pour chacun des sept derniers jours représentés, des quatre dernières semaines et des douze derniers mois. Une même copie peut couvrir plusieurs périodes. Les points nommés sont conservés. Les règles sont réglables dans Sauvegardes.

Sur le Web, le profil du navigateur contient les données. Nettoyer les données du site peut les effacer. Sur le bureau, **Choisir le dossier de travail** détermine en plus où les prochains fichiers seront écrits. Les anciennes copies restent à l’ancien emplacement. Chaque projet a un sous-dossier avec `actuel.sillage` et ses copies datées. Utiliser **Ouvrir un fichier** pour relire une de ces copies en cas de perte du profil. Éviter de modifier directement les fichiers de travail.

**Espace saturé, fermeture brutale ou conflit entre fenêtres** — conserver toutes les versions, exporter les modifications visibles sous un autre nom et vérifier le support. Rouvrir la copie la plus récente, puis comparer. En cas de conflit, fermer l’autre fenêtre après avoir exporté ses propres changements. Les fichiers de travail sont remplacés via un fichier temporaire. Une modification externe détectée interrompt le remplacement. Une alerte de copie de secours nécessite une vérification même si le stockage interne a réussi.

## IA facultative

Le mode classique et l’écriture fonctionnent hors ligne. Pour connecter une IA, démarrer le serveur de son choix, puis ouvrir **Connexion IA**. LM Studio utilise couramment `http://127.0.0.1:1234/v1`. Sur une autre machine, saisir son adresse réseau privée et vérifier le port et les autorisations CORS. Ollama, llama.cpp et les services compatibles Chat Completions ont aussi leurs préréglages.

**Tester et lister** demande seulement les modèles avec la clé éventuelle. **Mesurer la vitesse** envoie une courte consigne affichée avant l’essai. La vitesse inclut le chargement du modèle. Choisir un modèle principal et, si nécessaire, un modèle distinct pour les conversations, les tables rondes, l’écriture, la lecture, la correction ou la simulation. Les emplacements vides héritent du choix principal.

Inspecter le contenu de l’aperçu avant chaque envoi. Sur un réseau privé, la confiance autorise une seule combinaison de serveur et de modèle pour la séance. Un autre modèle demande un aperçu. En HTTP, les échanges ne sont pas chiffrés. Une API externe peut conserver ou facturer les textes. Les clés et autorisations de séance ne sont pas exportées.

## Questions fréquentes

**Mon livre a disparu après un déplacement du HTML.** Rouvrir l’ancien emplacement dans le profil d’origine. Exporter le JSON puis importer une copie dans le nouvel emplacement.

**Je ne retrouve pas un onglet.** Ouvrir la plume, choisir Espaces puis Expert.

**Le fichier est endommagé.** Conserver l’original. Revenir au point antérieur dans Sauvegardes ou importer une autre copie datée. Une erreur de lecture laisse le livre courant en place.

**Comment signaler une anomalie ?** Utiliser le [modèle de rapport](../.github/ISSUE_TEMPLATE/bug.md) avec un exemple fourni, sans joindre de manuscrit, clé ni journal privé.

## Compilation

Prévoir Node 24, Python 3.10 ou plus récent, Rust stable et les [prérequis Tauri](https://v2.tauri.app/start/prerequisites/) de la plateforme. Depuis la racine du dépôt, installer les dépendances puis construire le Web.

```sh
npm ci
npm run build
python atelier/package.py
npx playwright install chromium
npm run test:portable
```

Le HTML de développement `build/atelier/Sillage.html` conserve le catalogue du jeu. Pour les téléchargements, utiliser exclusivement les sorties publiques de `build/public` et `desktop-dist`.

| Cible | Préparer les binaires | Rassembler les paquets |
|---|---|---|
| Linux x64 | `npm run desktop -- --bundles deb,appimage` | `python tools/release.py --platform linux` |
| Windows x64 | `npm run desktop -- --bundles nsis` | `python tools/release.py --platform windows` |
| Web seul | Déjà construit | `python tools/release.py --platform web` |

Les sorties vont dans `release/`. Vérifier les fichiers avec `sha256sum -c SHA256SUMS` depuis ce dossier ou comparer `Get-FileHash -Algorithm SHA256` avec l’empreinte publiée. Les empreintes détectent les écarts avec les fichiers de référence.

Le [workflow de distribution](../.github/workflows/distribution.yml) se déclenche manuellement ou sur un tag de version. Il construit des artefacts par plateforme et ne publie aucune release. Avant de diffuser, contrôler chaque installation dans un profil vierge, l’ouverture d’un projet existant, la reprise après fermeture, la connexion IA sur le matériel cible et le retour à l’ancienne version. Joindre les guides, licences et sources correspondant à la version distribuée.


## Bilan de la bêta 1

La reprise a été vérifiée sur une copie de test de **Dûr · édition définitive**. Dans un profil Chromium isolé, Sillage 0.14.0 a enregistré une épreuve avec signet. Après le changement de version au même emplacement, le JSON exporté a été comparé au contenu d’origine. La copie de bureau a ensuite été ouverte depuis son fichier `.sillage`, fermée et relancée sans argument. Le fichier de travail obtenu lors de ces deux lancements était identique octet pour octet à l’archive importée.

![Retour dans Manuscrit après redémarrage de l’AppImage de test](reprise-dur.png)

| Vérification locale | Résultat |
|---|---|
| Compilation, TypeScript, ESLint, 162 tests unitaires | Réussis |
| Chromium, 16 parcours historiques et 1 parcours Web portable | Réussis, y compris les migrations, un fichier tronqué, le conflit entre fenêtres et l’API simulée |
| Tests Rust | 2 réussis, avec écriture partielle simulant un disque plein et protection contre la modification externe |
| AppImage x64 | Ouverture sur écran virtuel sous Debian 12 dans un conteneur de test, extraction au lancement |
| DEB et paquets Windows | Contenu et empreintes contrôlés. Installation sur machines cibles à tester. Compilation Windows croisée depuis Linux, sans signature |
| Projet de charge | 500 000 mots, 2 000 fiches, 500 PNG distincts et 10 000 événements. Archive de 29 753 270 octets. Environ 4,1 secondes par opération de lecture ou écriture dans le test local |
| Organisations | 100 organisations actives sur une courte période |
| Chronique familiale | 1 000 ans avec sauvegarde et reprise à 500 ans. 2 670 faits observés |
| Sagas de Dûr | Parcours de 300 ans validé. Un essai supplémentaire au pas journalier en mode C a dépassé le budget de dix minutes. À 750 ans, le journal atteignait 28 682 faits. Les mille ans avec toutes les intrigues de Dûr restent à valider |

Ces mesures concernent des scénarios distincts. La charge dépend du nombre d’actions, des images et des intrigues simultanées. Les longs traitements peuvent momentanément bloquer la saisie. Préférer des étapes courtes et des points de restauration pour les simulations denses.

À vérifier avant la diffusion générale sur des postes réels, particulièrement sous Windows, avec un serveur LM Studio et avec le workflow GitHub Actions. Aucun projet personnel n’a servi à ces essais.
