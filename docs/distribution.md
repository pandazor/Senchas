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
4. Vérifier le texte le plus récent, les annotations et la dernière édition. Sauvegarder une copie `.sillage` sur un autre support. Pour revenir à la version précédente, utiliser le JSON d’origine dans une copie séparée.

Un fichier `.sillage` est une archive ZIP structurée avec manifeste, projet et images. Sillage contrôle son intégrité et son format. Ne pas la recompresser avec un autre outil. La limite est de 192 Mio par fichier et 5 000 images distinctes extraites. Le projet JSON ou `.sillage` comprend les notes privées et les secrets. Partager les formats de publication avec les lecteurs. Les réglages de l’interface, la connexion IA et les autres points de restauration restent sur la machine.

![Première ouverture avec choix de profil, import et exemples](bibliotheque.png)

## Les six entrées de la bibliothèque

- **Mes livres** permet de continuer, chercher, mettre en favori, dupliquer, archiver et désarchiver. Le statut résume le stade du manuscrit. Archiver conserve le projet.
- **Exemples** ouvre une copie indépendante. Explorer les deux éditions de Dûr, la succession du **Trône de cendre**, les personnages de **La dernière auberge** ou les trois choix du **Passage du Nord**.
- **Sauvegardes** permet de nommer un point avant une réécriture, comparer les textes et titres des passages et **Restaurer une copie**. Une copie contient aussi les autres données du projet.
- **Espaces** règle les onglets et l’objectif de mots pour la séance de concentration. Les profils Romancier, Créateur d’univers, Scénariste de jeux, Expérimentateur et Historien donnent accès aux outils utiles pour démarrer. Expert réaffiche tous les onglets.
- **Intelligence artificielle** donne accès à la connexion et aux modèles par usage. Le guide de l’atelier s’ouvre aussi avec **Ctrl+K**.
- **Aide et diagnostic** réunit la version, les compteurs du projet, le stockage et les indications de reprise. Le fichier technique à partager exclut le texte, les noms de livres, les clés, les adresses et les chemins. La place libre dépend des informations fournies par le système.

Le volet **Premiers pas** se trouve dans la bibliothèque. [Essayer les six activités](essai-beta.md).

### Mises à jour

Par défaut, le programme ne recherche aucune version en ligne. **Vérifier maintenant** interroge GitHub une fois. **Vérifier au lancement, y compris les bêtas** active les contrôles au démarrage. Décochez cette option pour revenir au fonctionnement manuel. Un avis propose la page de téléchargement. L’installation reste manuelle. Si le dépôt est privé, indisponible ou inaccessible, le contrôle peut échouer. L’atelier reste utilisable.

## Protéger ses textes

Depuis la version de développement 0.21, **Projet → Historique des sauvegardes** permet aussi de créer une variante à partir d’un point. **Ctrl S**, la création directe d’une variante, les simulations longues d’au moins 365 unités hors recherche du prochain événement, les arbitrages majeurs, les augmentations de format et les réécritures groupées créent des points de sécurité. Les quatre plus récents s’ajoutent aux sauvegardes automatiques et manuelles. En cas d’échec de la copie de sécurité, l’opération concernée est suspendue.

Sur le bureau, les nouveaux points portent un titre et une date UTC dans le sous-dossier `Sauvegardes` du projet. Les archives numériques des versions précédentes restent lisibles. Le menu **Projet → Exporter une copie complète** crée un fichier autonome. Conservez-le sur un autre support.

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

Les sorties vont dans `release/<version>/`. Vérifier les fichiers avec `sha256sum -c SHA256SUMS` depuis ce dossier ou comparer `Get-FileHash -Algorithm SHA256` avec l’empreinte publiée. Les empreintes détectent les écarts avec les fichiers de référence.

Le [workflow de distribution](../.github/workflows/distribution.yml) se déclenche manuellement ou sur un tag de version. Il construit les deux plateformes, contrôle les empreintes et rassemble les cinq téléchargements, les sources et les deux guides dans l’artefact `Sillage-brouillon`. Ses permissions restent en lecture. La publication sur GitHub demande une action distincte.

## Essais sur mille ans

### Développement 0.28 · Cortex et le salon de lecture

[Parcours de lecture](cortex.md) · **Cortex → Les trois coups** ouvre le texte original. Les projets dotés du salon utilisent le format 22. Conservez les fichiers d’origine pour un retour à une version antérieure.

- `npm run test:integral` utilise Chromium et un serveur simulé pour les imports, l’interruption, la reprise, les deux modes B et C, la limite de lecture, la table ronde et la variante.
- Essai séparé avec LM Studio et Mistral Small 3.2 24B Instruct 2506. Les quatre fragments ont pris environ 5 min 31 s de traitement cumulé sur le poste de test, hors interruption. Les réponses enregistrées contiennent trois personnages et douze faits proposés. Vérifiez les métiers, les témoins et les citations avant de valider.
- Au chapitre 3, Maëlle a correctement expliqué le signal, puis a nié avoir eu connaissance d’un geste dont elle avait été témoin. **Vérifier la réplique** permet de comparer la réponse aux passages proposés. Utilisez **Documentaire** pour retrouver un témoignage sans génération.

### Développement 0.27 · Le Grand Siècle et Cortex

Dans **Bibliothèque d’auteur**, choisissez **Exemples** pour le livre historique ou **Cortex** pour le guide IA et l’analyse d’un texte. [Mode d’emploi](cortex.md). Les parcours datés sont facultatifs. Conservez un export avant tout retour à une ancienne édition.

### Développement 0.26 · Scènes et campagnes

La version Web et le bureau partagent les mêmes exemples. Ouvrez [les deux quêtes du Nord](quetes.md) dans **Exemples**. Les nouvelles campagnes et fins explicites utilisent le format 21. Le premier passage à ce format crée un point de sécurité. Avant de mettre à niveau une copie, gardez un export externe lisible par l’ancienne version. Les deux exemples sont autonomes et ne nécessitent aucune connexion IA.

### Développement 0.25 · Les héritages de Dûr

[Décisions, legs et variantes](sillage.md#les-héritages-de-dûr). Le format 20 conserve les origines, les transmissions et les choix en attente. L’activation crée une copie.

- `npm run test:heritage` joue les trois parcours en C, rouvre chaque livre après 500 ans et vérifie le choix initial après 1 000 ans. Définissez `OUT` sur un répertoire existant et vide pour conserver les six archives.
- Après `npm run build`, lancez `npm run test:heritage:browser` avec Chromium. La variable `CHROMIUM` peut préciser le chemin de son exécutable. Utilisez un autre dossier pour les captures dans `OUT`.
- Pour contrôler une bibliothèque, utilisez des copies .sillage dans un dossier isolé. Définissez `RESUME_FOLDER` sur ce dossier, puis `PLAY=1` et `HERITAGE=1` avant `npx --no-install vitest run checks/resume.test.ts`. Cette vérification compare les journaux antérieurs après réouverture et, sur les mondes compatibles, simule une incarnation avec héritages.
- Les archives de test restent dans le dossier local de développement, hors des téléchargements.

### Développement 0.24 · Les mille vies de Dûr

[Incarnation, transmission et reprise](sillage.md#les-mille-vies-de-dûr). Le format 19 est réservé aux livres contenant une incarnation. Les commandes `npm run test:lives` et `npm run test:lives:browser` vérifient les trois départs et le relais. Pour tester une migration sans changer les originaux, définissez `RESUME_FOLDER` sur un répertoire de copies et `PLAY=1` avant la commande de reprise ci-dessous. Les exemples de simulation longue ne font pas partie des paquets publics.

### Développement 0.23 · Les guerres de la couronne de Dûr

[Incarner un personnage et comparer les points de vue](sillage.md#les-guerres-de-la-couronne-de-dûr). Le format 18 est facultatif. Pour éprouver un ancien livre, indiquez avec `RESUME_FOLDER` un dossier de copies locales et lancez `npx --no-install vitest run checks/resume.test.ts`. L’essai utilise la mémoire et laisse les fichiers intacts.

Pour reproduire les essais longs, créez un dossier vide pour `OUT` puis lancez `npm run test:courts`. Prévoyez 500 Mio libres pour les six livres. Le test vérifie les réglages initiaux B et le climat équilibré, active C, rouvre les livres après 500 et 1 000 ans et vérifie les dirigeants et les liens entre les actes. Utilisez `SHORT=1` pour 60 ans. Après compilation, `npm run test:courts:browser` contrôle la salle, l’incarnation, la confidentialité, l’arbitrage, la réouverture et le conseil à la table ronde.

Résultats des trois essais locaux au bout de 1 000 ans. Les guerres comptent les ouvertures de conflits dynastiques, y compris les interventions étrangères. Ces nombres décrivent les archives de contrôle, chaque partie peut évoluer différemment.

| Parcours | Entrées du journal | Complots | Guerres | Défections | Exils | Réhabilitations |
|---|---:|---:|---:|---:|---:|---:|
| Le royaume impossible | 48 332 | 180 | 58 | 38 | 38 | 9 |
| Le sang et le mensonge | 54 584 | 199 | 59 | 37 | 34 | 12 |
| Les trois héritiers | 39 269 | 72 | 22 | 13 | 10 | 6 |

### Développement 0.22 · Les dynasties de Dûr

[Découvrir les trois parcours](sillage.md#les-dynasties-de-dûr). Le format 17 reste facultatif sur un ancien projet. Pour préparer les livres de contrôle en local, lancez `npm run test:dynasties`. Si la variable `OUT` désigne un dossier existant, le test y écrit une archive par parcours aux années 500 et 1 000. La variable `SHORT=1` réduit l’essai à 60 ans. Les archives de test restent hors des paquets publics.

Les trois parcours ont été rouverts à mi-parcours et en fin de simulation. Ces chiffres décrivent le lot d’essai, avec les trois réglages en C et un climat équilibré. La colonne des guerres compte les déclarations reliées à une crise successorale, sans compter les mobilisations.

| Parcours sur 1 000 ans | Actes du journal | Unions | Adoptions | Régences | Contestations | Guerres de succession |
|---|---:|---:|---:|---:|---:|---:|
| Les deux couronnes | 49 037 | 429 | 98 | 151 | 244 | 22 |
| L’enfant sans nom | 55 806 | 155 | 84 | 89 | 160 | 11 |
| Le testament de Silas | 48 367 | 256 | 105 | 152 | 248 | 23 |

Lancez `npm run test:dynasties:browser` après compilation pour vérifier le veto, le mariage et la reprise. La variable `LONG` peut indiquer le chemin absolu de l’archive de Silas à 500 ans pour rejouer le premier verdict de la maison dans un livre séparé.

### Développement 0.21 · Les vendettas de Dûr

Les trois essais partent de la même décision de fermer le port. Chaque parcours a été simulé en mode C sous un climat équilibré, avec export et reprise aux années 500 et 1 000. Le test du mode B vérifie séparément le veto de l’auteur. Les valeurs sont des observations de cette exécution locale. Les guerres comptées ici sont celles où une affaire familiale fait franchir le seuil de crise avant la mobilisation.

| Parcours | Affaires | Accords signés | Honorés | Rompus | Guerres relancées | Relève maximale |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Les enfants du pardon | 41 | 60 | 59 | 1 | 3 | 4 |
| Le prix du sang | 47 | 19 | 5 | 13 | 16 | 5 |
| Les mensonges de nos pères | 42 | 40 | 29 | 10 | 7 | 3 |

Une affaire rouverte peut donner lieu à plusieurs accords. Un engagement en cours à l’an 1 000 reste en suspens. Depuis le dépôt, utilisez `npm run test:vendettas`. Pour garder les six archives, définissez la variable `OUT` avec le chemin d’un dossier vide avant ce test. Une fois la construction terminée, `node atelier/vendettas.browser.mjs` utilise le même dossier. Le scénario `npm run test:projects` teste les sauvegardes sans données personnelles.

### Bêta 0.20 · Les cicatrices de Dûr

Chaque départ a évolué sur 1 000 ans en C, avec la graine 487 et le climat équilibré. Le mode B reste proposé à la création. Les archives ont été réouvertes à 500 et à 1 000 ans. Les résultats décrivent ces trois essais locaux, hors temps de sauvegarde et d’affichage.

| Départ | Guerres | Militaires | Témoins distincts | Transmissions | Relais maximum | Tentatives de réconciliation | Moteur |
|---|---:|---:|---:|---:|---:|---:|---:|
| Les héritiers du dispensaire | 34 | 0 | 159 | 404 | 11 | 20 | 34,7 s |
| La république des quais | 20 | 0 | 76 | 162 | 8 | 12 | 17,2 s |
| Les seigneurs du marché noir | 42 | 18 | 123 | 378 | 12 | 22 | 28,1 s |

La première guerre du marché noir survient en l’an 3. Le millénaire comprend 14 blessures de guerre, 3 décès liés à ces blessures et 8 retours après disparition ou captivité. Les témoins sont des personnages nommés. Le nombre de relais inclut les héritiers désignés. Le compteur de réconciliations dénombre les démarches entreprises.

Pour reproduire, lancez `OUT=/chemin/vers/un/dossier/vide npm run test:millennium`. Utilisez ce même dossier avec `OUT=/chemin/vers/un/dossier/vide node atelier/inheritance.browser.mjs` après compilation pour le parcours hors ligne dans Chromium. Le script attend les trois fichiers Dur-0.sillage à Dur-2.sillage produits par le test. Voir le [guide des héritages](sillage.md#les-cicatrices-de-dûr).

### Bêta 0.19 · Observatoire

Les trois livres utilisent la graine 487 et le climat équilibré. Le mode C est activé pour l’essai. À la création, B reste la valeur proposée. Chaque simulation a été sauvegardée et rechargée à 500 et 1 000 ans.

| Départ | Première guerre | Guerres | Dont militaires | Médiations | Alliances | Naissances | Moteur à 1 000 ans |
|---|---:|---:|---:|---:|---:|---:|---:|
| Les héritiers du dispensaire | an 135 | 32 | 0 | 90 | 314 | 167 | 25,6 s |
| La république des quais | an 101 | 23 | 0 | 44 | 407 | 170 | 36,4 s |
| Les seigneurs du marché noir | an 3 | 35 | 1 | 163 | 280 | 655 | 30,5 s |

Ces mesures locales excluent l’enregistrement et le rendu. Le total inclut les affrontements économiques, civils, familiaux, clandestins et religieux. En l’an 3 du troisième départ, les Douanes du port disputent les passages clandestins au Sillage gris.

- Pour refaire les traversées, créer un dossier vide puis lancer `OUT=/chemin/vers/le/dossier npm run test:millennium`. Les trois fichiers .sillage sont indépendants. Avec Chromium disponible, lancer `OUT=/chemin/vers/le/dossier node atelier/history.browser.mjs` pour tester l’import, la comparaison et la création d’un tome.
- `npm run test:climates` compare les mêmes 24 graines sur 20 ans par climat en alternant les trois départs. Lors de cet essai, les nombres de guerres s’élèvent à 3 en paisible, 16 en équilibré et 54 en brutal. Onze des 24 parcours équilibrés restent sans guerre. Ces nombres décrivent le jeu d’essai.
- `SILLAGE_CLASSIC=1 CASE=0 npm run test:millennium` contrôle les empreintes des journaux classiques à 500 et 1 000 ans. Une bibliothèque 0.18 peut conserver ses simulations et essayer les règles historiques dans une variante. Un livre au format 15 nécessite Sillage 0.19 ou plus récent.

### Référence 0.18 · Moteur classique

Les trois livres partent du même univers et de la même graine. Seule la politique initiale change. Les trois réglages d’autonomie sont en C pour aller au bout sans intervention. Les exemples interactifs démarrent en B.

| Première décision | 300 ans | 1 000 ans | Faits | Personnes en vie / recensées | Groupes actifs | Successions | Alliances | Guerres |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Former les soignants | 2,96 s | 15,22 s | 44 851 | 366 / 2 645 | 30 | 2 072 | 103 | 0 |
| Unir les quais | 4,04 s | 16,95 s | 44 851 | 366 / 2 645 | 30 | 2 072 | 104 | 0 |
| Fermer le port | 2,86 s | 14,33 s | 41 520 | 336 / 2 321 | 29 | 1 831 | 93 | 0 |

Mesures locales du moteur seul, avec 365 000 jours simulés. Le temps de sérialisation, le rendu et le chargement du projet s’ajoutent dans l’application. Les deux premières politiques donnent des populations très proches. Aucune guerre n’est apparue dans ces essais. Un monde plus conflictuel reste à étudier avant de conclure sur l’équilibrage.

Pour reproduire, exécuter `SILLAGE_CLASSIC=1 npm run test:millennium`. Le test vérifie les dates et recharge chaque archive à 500 et 1 000 ans. Sur le premier scénario, il compare les actions, dates, résultats, motifs et scores des 12 645 premiers faits avec la référence 0.17. Pour conserver les trois projets, définir `OUT` avec le chemin d’un dossier vide avant la commande. Prévoir au moins 300 Mio pour les archives seules.

## Vérifications de la bêta 0.18

- Les parcours Chromium couvrent le passage de 0.17 à 0.18, la lecture hors ligne, l’interruption et la reprise, le diagnostic et une réponse simulée du service de versions.
- La reprise d’une épreuve de Dûr avec signet a été vérifiée au redémarrage de l’AppImage dans un profil de test sous Debian 12, avec extraction au lancement.
- Le test de charge associe 500 000 mots, 2 000 fiches, 500 PNG et 10 000 événements. L’archive de 29 753 270 octets a demandé 732 ms à l’export et 769 ms à la lecture sur le poste de test. L’écriture physique et les copies de sécurité dépendent du stockage.
- Les tests Rust couvrent l’écriture interrompue et les modifications externes. Le programme conserve les points validés. Un arrêt brutal peut perdre les progrès en cours depuis le dernier enregistrement.
- Les paquets Windows ont été compilés depuis Linux, sans signature. Le lancement sur Windows, l’installation du DEB sur machine cible, les mises à niveau, le contrôle des versions en ligne, le workflow distant et la connexion réelle à LM Studio restent à vérifier.

## Avant la mise en ligne

1. Faire relire le [brouillon](beta.md) et effectuer le [parcours de test](essai-beta.md). Vérifier sur chaque système une installation vierge, la reprise, la désinstallation et le retour à l’ancienne version.
2. Préserver le guide illustré de `main` et ses captures lors du rapprochement des branches. Actualiser les anciennes instructions d’installation et de connexion.
3. Vérifier la visibilité du dépôt et son historique. Le dépôt de développement contient des intrigues du jeu. Diffuser seulement les paquets publics et leurs sources contrôlées. Une archive de sources filtrée ne retire aucun fichier de l’historique Git.
4. Recompiler depuis les sources de la version retenue. Contrôler les licences, la version, les huit empreintes et les deux modes hors ligne et connecté. Réserver la création du tag et la publication de la préversion à la validation finale.
