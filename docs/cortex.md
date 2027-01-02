# Le Grand Siècle et Cortex · Sillage 0.28

Les deux expériences se trouvent derrière la plume en haut à gauche. Ouvrir un exemple ou valider une proposition crée un **nouveau livre**. On retrouve le précédent dans **Bibliothèque d’auteur → Mes livres**. Aucun serveur n’est nécessaire pour ouvrir les exemples, jouer une quête, lire les annotations ou importer un JSON.

## 51.1 · Ouvrir un siècle en cinq minutes

Dans **Exemples → Dans l’ombre du Roi-Soleil**, choisissez **Documentaire → Ouvrir les rencontres**. Dans la colonne de gauche, ouvrez **La nuit de Vaux** et demandez **Une réplique**. La date est le 17 août 1661. Le roi peut parler de la fête. Le récit de l’arrestation de Fouquet à Nantes reste indisponible jusqu’au 5 septembre. Le [dossier du château de Vaux-le-Vicomte](https://vaux-le-vicomte.com/le-domaine/figures-celebres/) distingue bien les deux épisodes.

Le livre couvre les 80 ans entre l’avènement de Louis XIV en 1643 et la fin de la Régence en 1723. Le prologue remonte à sa naissance en 1638. Les 179 repères s’appuient notamment sur la [chronologie de Versailles](https://www.chateauversailles.fr/resources/pdf/fr/presse/dp_louisxiv.pdf#page=31) et sur [La Régence à Paris du musée Carnavalet](https://www.carnavalet.paris.fr/sites/default/files/2023-10/dp-musee_carnavalet-la_regence.pdf#page=17). Les textes ont été rédigés pour Sillage. Les références sont lisibles dans les notices et les documents. Le lien vers un site extérieur nécessite une connexion si vous souhaitez consulter l’original.

## 51.2 · Parcourir les fiches

- Dans **Fiches**, ouvrez Louis XIV. Dépliez **Parcours daté**. Comparez les rôles d’enfant roi, de souverain majeur et de roi gouvernant personnellement. La dernière étape atteinte détermine le rôle, la voix et le contexte de la discussion. Vous pouvez ajouter une époque et en modifier la date.
- Les 42 personnages historiques côtoient quatre témoins inventés, Claire, Élie, Luc et Madeleine. Les 18 regroupements et les 132 relations aident à lire les familles, les milieux et les institutions. Les liens de milieu servent au classement thématique sur la durée de vie. Ils ne datent pas une nomination.
- Les biographies sont des synthèses destinées à l’auteur. Les voix, tempéraments, priorités et dialogues relèvent du jeu de rôle. Les textes partagés d’une époque peuvent parvenir au modèle. Gardez les confidences dans **Lore**.

## 51.3 · Contrôler la connaissance

Dans **Agents**, sélectionnez Fouquet et fixez la date du dialogue au 5 septembre 1661. Ouvrez **Ce que sait… → Pourquoi sait-il cela ?**. Comparez au 4 septembre, puis essayez Claire Lenoir le 6. La date d’apprentissage, la version connue, la provenance et le droit de parole distinguent témoin, rumeur, récit partiel et secret. Dans cet exercice, la diffusion publique le lendemain est une convention de jeu.

Le classement d’un repère connu seulement à l’année emploie le 31 décembre. Un mois seul est rangé à sa fin. Le champ de provenance précise ces approximations. La date de diffusion par défaut et la circulation des nouvelles sont simplifiées. L’atelier filtre les informations qu’il propose. Un modèle en interprétation peut néanmoins connaître la suite par son entraînement. Utilisez la lecture documentaire pour contrôler le corpus.

## 51.4 · Faire jouer une rencontre ou une quête

**Interprétation** est le réglage de départ. **Documentaire** lit localement des synthèses de Sillage et en indique la source. Les guillemets délimitent la synthèse lue, sans attribuer une citation historique au personnage. **Uchronie** démarre une copie distincte où tenter une divergence. Chaque ouverture depuis les exemples repart de la référence.

| Rencontre imaginée | Question à essayer |
| --- | --- |
| Les barricades, 1648 | Que cède la régente quand Paris gronde ? |
| Après Mazarin, 1661 | Qui arbitrera les dépenses du royaume ? |
| Vaux, août 1661 | Qui paie le divertissement du roi ? |
| Versailles, 1682 | Qui loger près de Sa Majesté ? |
| La révocation, 1685 | À qui confier le nom du passeur ? |
| Le testament espagnol, 1700 | Que risque la France en acceptant la couronne ? |
| La Régence, 1715 | Qui parle pour le roi enfant ? |
| La majorité de Louis XV, 1723 | Qui peut encore conseiller le roi ? |

**Jouer les trois quêtes → Aperçu** ouvre *Le fil d’or*. Cousez la poche en secret, passez au *Ballot de Sedan* et dissimulez les lettres dans la doublure. Dans *Le dernier sac*, l’hiver 1709 donne enfin un sens au choix de 1682. Rejouez en exigeant un reçu. Le **Graphe global** et le contrôle des parcours montrent les autres issues. Les quêtes sont des fictions originales.

## 52.1 · Confier un manuscrit à une IA

Dans **Bibliothèque d’auteur → Cortex → Exporter le guide IA**, récupérez `sillage-ai.zip`. Donnez le dossier décompressé et les passages voulus à votre assistant. Un agent compatible peut charger `SKILL.md`. Une autre IA peut commencer par `START-HERE.md`, lire les consignes utiles dans `instructions/` puis le schéma et les exemples. Une demande possible suit.

> Lis le guide dans sillage-ai. Relève les personnes, les familles et les secrets chapitre par chapitre. Fais de mes passages étoilés des quêtes jouables. Garde les contradictions dans les alertes et rends proposition.sillage-ai.json.

Le vérificateur hors ligne du kit utilise Python 3 sans bibliothèque supplémentaire. Depuis le dossier décompressé, exécutez `python3 validation/verifier.py proposition.sillage-ai.json` ou `py validation/verifier.py proposition.sillage-ai.json` sur Windows. Il contrôle la structure et les renvois courants. Cortex effectue ensuite les contrôles métier.

## 52.2 · Relire la proposition

Choisissez **A · Manuel → Ouvrir un fichier**, puis une proposition `.sillage-ai.json`. Les fichiers JSON du dossier `exemples` fonctionnent aussi. Chaque catégorie affiche les entrées, leurs sources et leur confiance. Ouvrez les points à vérifier, écartez une entrée ou corrigez le JSON. Une référence invalide, une date impossible, un savoir acquis avant les faits ou une suite inexistante bloque la création. Les homonymes, incertitudes et problèmes de parcours demandent une relecture. Conservez la proposition pour garder aussi les alertes de travail.

**Comparer au Grand Siècle** compte les noms normalisés communs et les dates identiques en calendrier Date. Le corpus d’exercice `exemples/grand-siecle.md` est fourni à l’export du guide. L’analyse progressive travaille en chapitres. Pour comparer des dates historiques, demandez un calendrier Date à l’assistant externe. Une coïncidence de nom ou de date ne prouve aucune identité ni exactitude.

## 52.3 · Neuf passes détaillées avec LM Studio ou un serveur compatible

1. Sélectionnez **Neuf passes détaillées**. Ouvrez le fichier ou collez le texte. Les titres Markdown et les repères Chapitre, Partie, Livre, Prologue et Épilogue découpent les fragments, de 4 500 caractères maximum.
2. Avec **Connexion IA**, configurez l’adresse et le modèle. LM Studio sur le même PC utilise généralement `http://127.0.0.1:1234/v1`. Sur un autre PC, donnez son adresse réseau et autorisez le navigateur à joindre le serveur. Le modèle affecté à la lecture peut être différent de celui des dialogues.
3. **B · Assisté** est le choix initial. **Voir le prochain envoi** montre les messages prévus. Vérifiez la destination et autorisez l’envoi. Chaque fragment passe par les repères, personnages, organisations, biographies, relations, connaissances, souvenirs, quêtes et alertes de cohérence. Corrigez, acceptez, ignorez ou relancez chaque passe. Un passage justificatif absent ou introuvable abaisse le niveau de confiance.
4. **C · Autonome** traite les passes restantes à la suite après autorisation. Il y a neuf appels par fragment. Une API payante peut facturer chacun. L’analyse peut transmettre tout le texte par morceaux, des noms, des alias et des relevés utiles, y compris les secrets. Évitez les documents sensibles sur un serveur tiers ou une liaison non chiffrée. Les autorisations de dialogue sont distinctes.
5. Pour interrompre, cliquez sur **Mettre en pause**. Une réponse incomplète ou illisible demande une correction ou un nouvel essai. **Enregistrer l’analyse** conserve le texte, les résultats et la position dans un fichier `.cortex.json`. Il ne contient ni clé de l’application ni autorisation. Protégez-le comme le manuscrit. Rouvrez ce fichier dans Cortex, puis confirmez la destination avant toute reprise.
6. **Exporter la proposition** produit le format d’échange. **Créer un nouveau livre** reste une action manuelle, y compris en C. En cas de lecture interrompue, vous pouvez créer un livre partiel après les passes validées. Le bouton **Effacer** retire le brouillon de la mémoire de l’application. Enregistrez-le avant de fermer.

## 52.4 · Annoter sans serveur

Dans **A · Manuel**, choisissez **Essayer la lettre → Lire les annotations hors ligne**. La lettre du gouverneur crée deux personnages, deux quêtes, un lien, un souvenir, un secret et une rumeur. Les balises sont personnalisables. Placez chacune en début de ligne.

```text
@source Notes du port, chapitre 1
@relation Lou | Malo | Sœur
@mémoire Malo | J’ai vu la barque de Lou quitter le port.
@secret Lou | Le sceau a été recollé.
@rumeur Malo | On dit que la garnison manque de vivres.
★★ lettre | La lettre du gouverneur
La dernière barque attend.
@choix Remettre le pli -> quai
@conséquence Malo court jusqu’au quai.
@choix Refuser
@conséquence Le départ est retardé.
★ quai | Un pas sur le pont
Malo saisit la dernière aussière.
@choix Sauter à bord
@conséquence Le gouverneur aura sa réponse.
```

Une à trois étoiles indiquent l’importance. La flèche désigne l’identifiant d’une quête. Une conséquence sans suite clôt le parcours. La première quête sert de point de départ. Les souvenirs sont privés et les secrets gardés sous silence par défaut. Les listes de lecteurs, les versions et les autorisations restent modifiables dans le nouveau livre.

## 53.1 · Ouvrir un livre entier

Ouvrez **Bibliothèque d’auteur → Cortex → Les trois coups**. Cette nouvelle originale comporte quatre chapitres. Pour un autre récit, déposez un fichier texte ou Markdown UTF-8, DOCX, EPUB sans protection ou PDF contenant du texte. La limite est de 32 Mio par fichier. Les notes, illustrations et mises en page complexes peuvent disparaître. Un PDF scanné a besoin d’une reconnaissance de texte préalable.

Dans **Vérifier le découpage**, contrôlez surtout les dialogues et les changements de chapitre. Vous pouvez corriger le texte, scinder au curseur ou joindre deux sections avant de lancer la lecture. Une section détermine ce que verra le lecteur. Cortex la divise en fragments de 4 500 caractères au maximum pour le modèle.

## 53.2 · Régler LM Studio

Dans **Connexion IA**, saisissez l’adresse de votre serveur jusqu’à `/v1`, testez la liste et sélectionnez un modèle de dialogue. **Évaluer mes modèles** envoie uniquement un court extrait fictif à chaque modèle coché. Le score sur cinq vérifie quelques éléments, dont l’attribution d’un secret. Vérifiez aussi le temps de réponse. Vous pouvez affecter un modèle à la lecture et en garder un autre pour les répliques.

**Livre entier** envoie le fragment et une sélection de noms et d’alias. Comptez un appel par fragment, plus les reprises et approfondissements demandés. Le serveur choisi reçoit donc progressivement l’ensemble du texte. Vérifiez la destination et le prochain envoi avant de donner votre accord. Utilisez **Neuf passes détaillées** pour rechercher aussi des quêtes, ou **A · Manuel** pour travailler sans serveur.

## 53.3 · Laisser lire et reprendre

**B · Assisté** est le réglage de départ. Après **Lire le livre**, les fragments s’enchaînent jusqu’à une ambiguïté ou une réponse à corriger. Inspectez alors la proposition, acceptez-la, corrigez-la ou mettez-la de côté. En **C · Autonome**, les propositions illisibles sont conservées dans **À reprendre** et le traitement continue. Une panne de réseau interrompt les deux modes.

La progression affiche le nombre de fragments traités et une estimation calculée à partir des réponses reçues. **Mettre en pause** interrompt la requête en cours. Les résultats acquis restent sur cet appareil dans le stockage de l’application. Après fermeture, utilisez **Reprendre**, reconnectez le modèle et autorisez **Poursuivre la lecture**. Exportez également l’analyse en `.cortex.json` avant tout déplacement ou effacement des données locales. Ce fichier contient le texte complet. Il se recharge dans Cortex.

## 53.4 · Relire les preuves

Relisez les attributions, en particulier qui connaît un secret et quand. Cortex compare les citations au fragment et cherche des mots communs avec le fait proposé. Ce contrôle peut rejeter une reformulation fidèle ou laisser passer une déduction fausse. Une preuve douteuse entraîne un savoir non communicable. **Revoir un fragment** permet de préciser un point à vérifier, de demander une seconde lecture et de contrôler le complément avant de l’ajouter. Vérifiez les doublons. **Fusionner les fiches** permet de rapprocher deux identités après vérification.

## 54.1 · Ouvrir le salon

Réglez **Ma lecture s’arrête à la fin de la section**, puis choisissez **Créer un nouveau livre**. La création est manuelle, même en C. Un projet indépendant s’ouvre sur **Salon** si l’analyse intégrale contient des personnages. Vous pouvez créer un livre partiel et conserver l’analyse pour la compléter plus tard. Le projet partiel reste indépendant.

## 54.2 · Choisir qui rencontrer et quand

**J’ai lu jusqu’à** limite le salon. **Moment de la rencontre** permet de revenir à une section antérieure. Le premier chapitre de la nouvelle donne accès à Maëlle et Nils. Jonas apparaît ensuite. Les fiches montrent le parcours et les liens relevés à cette date. La chronologie avance par section, sans distinguer deux instants du même chapitre. Le reste de l’atelier donne accès au dossier d’auteur complet.

## 54.3 · Discuter à partir des témoignages

Choisissez **Discuter**. En **A · Documentaire**, la recherche locale rapproche les mots de votre question des témoignages autorisés et affiche une version du fait avec son repère. En **B · Interprétation**, le modèle peut improviser à partir des éléments retenus. Ouvrez **Vérifier la réplique** pour relire les témoignages proposés au modèle. Les repères désignent les sources de ces témoignages. Ils ne certifient pas sa réponse. Un modèle peut inventer ou connaître la suite par son entraînement. Utilisez A pour vérifier un fait et évitez d’introduire vous-même la suite dans une question.

Au chapitre 3, demandez à Maëlle pourquoi elle a sonné la cloche. Revenez au chapitre 1 et vérifiez que les éléments du chapitre 3 ne sont plus proposés. Les conversations sont enregistrées avec leur moment, leur identité et leur mode. Elles s’exportent en texte et ne changent pas le récit.

## 54.4 · Réunir les personnages ou changer le dénouement

Invitez au moins deux personnages, précisez le lieu et le sujet, puis cliquez sur **Réunir les invités**. Vous retrouvez les interventions de la table ronde. Pour inventer une autre issue, choisissez **C · Uchronie → Créer ma variante**. Essayez de faire parler Nils avant qu’il fasse sa promesse, puis comparez avec le livre d’origine dans la bibliothèque.

## Compatibilité

Sillage 0.28 conserve les formats de livre 1 à 21. Les livres avec salon utilisent le format 22 et demandent Sillage 0.28 ou plus récent. Les parcours datés sont facultatifs. Une ancienne édition peut retirer ces champs en enregistrant de nouveau un livre enrichi. Gardez les exports initiaux. Un fichier `.sillage` se rouvre dans **Mes livres**. La bibliothèque Web et la bibliothèque de bureau sont indépendantes.
