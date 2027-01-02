# Écrire et essayer une campagne

**Sillage 0.26 · Scènes** · Environ 15 minutes · Fonctionne hors ligne, sans compte ni IA.

Cliquez sur la **plume** en haut à gauche, puis sur **Exemples**. Ouvrir un exemple crée un livre modifiable. Votre projet reste dans **Mes livres**. Si votre profil masque **Scènes**, ouvrez **Espaces → Expert** dans la bibliothèque.

## 1. Prendre le dernier bac

Ouvrez **Le passage du Nord**. Sept personnes attendent sur la berge. Le dernier bac a six places.

![Une scène, trois décisions et leurs conséquences dans l’arbre des choix](bac.png)

1. Dans **Arbre des choix**, cliquez sur la situation pour lire le texte. Les trois branches vont de gauche à droite. Chaque résultat porte un drapeau de fin.
2. Ouvrez **Aperçu**, puis **Céder ma place**. Le septième passager vous lance la clef du phare. Le parcours se termine.
3. **Rejouer** réinitialise les biens, les indices et les découvertes. Essayez **Décharger la malle du gouverneur** ou **Remonter vers les rapides**.
4. Quittez l’aperçu. Cliquez sur un choix et changez sa **Conséquence immédiate**. Fermez la fenêtre, puis rejouez cette branche. Votre texte est enregistré dans votre copie.

## 2. Suivre la clef

Revenez à **Exemples → La clef du phare**. Ce deuxième livre commence après le don de la clef. Les deux exemples sont indépendants. Vous pouvez ouvrir le phare en premier.

Dans **Scènes → Graphe global**, la campagne **Les feux du Nord** contient cinq quêtes. Les flèches suivent les choix. Deux flèches peuvent mener à la même scène avec des indices différents.

![Les chemins de la clef, de la revente et de la destruction dans le graphe global](phare.png)

Cliquez sur **Lire du début**. Après chaque décision, lisez sa conséquence puis choisissez **Suite**. Pour comparer les chemins, utilisez **Rejouer**.

| Décision initiale | Quêtes suivantes | À observer |
| --- | --- | --- |
| Enquêter | Le gardien disparu → Les registres interdits → La lumière des noyés | Trois quêtes. Une preuve permet de dénoncer le gouverneur. |
| Revendre | Le marchand aveugle | Une quête. Silas propose 30 crédits pour la clef, 90 pour la clef et le nom du passager. Vous pouvez repartir sans vendre. |
| Détruire | Aucune | Fin immédiate, même si le gardien est aussi une suite commune. |

### Trouver la preuve

Dans la première quête après **Enquêter**, choisissez **Examiner les bottes**. Dans les registres, **Comparer la liste au registre** apparaît. Ysée découvre la lettre du gardien et peut en parler. À la dernière étape, **Montrer la lettre à la patrouille** rapporte 80 crédits et deux points de réputation auprès des marchands.

![La lettre change ce qu’Ysée peut dire au cours de cette lecture](preuve.png)

Rejouez en choisissant **Filer aux archives**. La comparaison est masquée. Suivez les traces jusqu’à la grève. L’option de la lettre reste visible mais verrouillée. **Guider les barques à couvert** ouvre la route de la crique.

Pour comprendre la différence, ouvrez **Lore** et consultez **Les noms rayés** du point de vue de chaque personnage. Maëlle connaît une partie des faits, Silas soupçonne un détournement, Ysée l’ignore. L’aperçu applique les transmissions à la lecture en cours. Les fiches de référence ne changent pas.

## 3. Construire votre propre quête

1. **Mes livres → Créer et ouvrir**. Donnez un titre au livre. Dans **Scènes**, cliquez sur **Écrire une scène**. Renseignez le titre, le texte d’ouverture, le choix proposé et son résultat.
2. **Graphe global → Organiser → Créer une campagne** utilise la scène actuelle comme première scène de la première quête. Donnez un titre à chaque groupe.
3. Utilisez **Scène dans cette quête** pour ajouter un passage, ou **Quête avec une nouvelle scène** pour créer une branche. Pour réutiliser une scène existante, choisissez-la dans **Scène à classer**, puis sélectionnez son **Rattachement**. Pour créer un autre groupe à partir d’une scène déjà classée, détachez-la avec **Hors campagne**.
4. Revenez au graphe et cliquez sur la ligne d’un choix pour modifier sa suite. Cliquez sur le titre d’une scène pour ouvrir son arbre local. Dans **Écriture**, complétez le récit. Dans **Dialogues**, écrivez les répliques.
5. Pour changer le début de la campagne, sélectionnez **Quête de départ**, puis la **Première scène de cette quête**. Les destinations précises des choix restent celles que vous avez écrites. Réordonner ou dissocier un groupe conserve les scènes du livre.
6. **Lire du début** part de l’entrée de la campagne affichée. **Aperçu** part de la scène sélectionnée. Lisez chaque chemin, puis enregistrez un point nommé avant d’essayer une variante.

### Donner une suite à un choix

| Suite dans l’atelier | Effet |
| --- | --- |
| Automatique | Le premier chapitre du livre dont la scène précédente est celle-ci prend le relais. En l’absence de chapitre commun, la lecture se termine. C’est le réglage historique. |
| Scène · titre | Enchaîne vers cette scène précise, y compris dans une autre quête. |
| Fin du parcours | Termine après la conséquence et les répliques. Aucune suite commune ne reprend la main. |

**Créer un indice**. Dans les effets du premier choix, saisissez `sceau` dans **Conditions acquises · atelier** et validez avec Entrée. Dans une scène suivante, ajoutez `sceau` sous **Ajouter une condition** et validez. Cochez **Masquer ce choix si ses conditions manquent** pour en faire un secret. Les conditions d’une ligne sont toutes requises. Une ligne supplémentaire offre une autre possibilité. Gardez une issue pour les lecteurs sans sceau.

## 4. Relire le graphe

**Campagne** isole une campagne ou affiche tout le livre. **Afficher** limite la vue à une quête, aux scènes à vérifier ou aux scènes sans campagne. Saisissez une partie de titre ou de choix dans **Rechercher**. Ajustez le zoom avec **−**, **+** et le bouton de pourcentage. Faites défiler le dessin en hauteur et en largeur si nécessaire. **Parcours** conserve la lecture sous forme de liste.

Le contrôle s’applique à la campagne entière, même si un filtre masque des scènes. Avec plusieurs campagnes, **Tout le livre** les examine séparément depuis leurs départs. Les scènes non classées sont alors exclues du diagnostic. Dans un livre qui ne contient encore aucune campagne, la scène sélectionnée sert de départ provisoire.

| Alerte | Piste de correction |
| --- | --- |
| Scène inaccessible | Vérifiez la quête de départ et les flèches qui arrivent dans cette scène. |
| Prérequis d’entrée absents | Vérifiez la scène précédente et les conditions exigées à l’arrivée. |
| Choix inaccessible | Vérifiez le coût et les indices que l’on peut réellement obtenir sur le même chemin. |
| Parcours bloqué | Prévoyez une sortie accessible avec les biens et les indices restants. |
| Boucle sans issue | Ajoutez un choix qui mène à une fin. Un retour qui permet de découvrir un indice puis de sortir reste jouable. |
| Plusieurs suites communes | Désignez explicitement la scène ou la fin de chaque choix. |
| Hors campagne | Vérifiez le rattachement de la destination. Le contrôle s’arrête à la frontière de la campagne. |

Le contrôle part avec 20 biens et aucun indice. Il tient compte des coûts et des conditions cumulées par chemin. Les crédits gagnés ne sont pas des biens. Au-delà de 4 096 états de lecture par campagne, Sillage signale une analyse partielle. Vérifiez manuellement les délais, les expirations et les conditions fournies de l’extérieur dans **Contexte d’essai**. Une alerte aide à la relecture et ne bloque pas l’écriture.

## 5. Reprendre et partager

Attendez **Enregistré**. **Projet → Exporter une copie complète** ou **Ctrl + Maj + S** produit un fichier `.sillage`. Rouvrez-le depuis **Mes livres → Ouvrir un fichier**. Chaque import crée une copie. Les bibliothèques Web et bureau sont séparées.

La lecture d’un ancien livre conserve ses suites automatiques. Créer une campagne ou fixer une fin explicite passe le projet au **format 21** après un point de sécurité. Retirer une scène dont la suppression redirigerait un choix peut aussi créer une fin explicite. Pour revenir à une version antérieure, conservez l’export réalisé avant la migration. Les projets complets contiennent les secrets de l’auteur. **Extrait de la scène** est réservé au catalogue du jeu et omet les groupes, les suites propres à l’atelier et les fins explicites.
