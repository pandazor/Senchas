# Sillage 0.28.0 bêta 1 · Cortex et le salon de lecture

Bienvenue dans la première bêta de Sillage destinée aux testeurs. Vous pouvez écrire un roman, explorer les relations d’un univers, essayer les voix de personnages et faire évoluer leurs familles pendant mille ans. L’atelier fonctionne hors ligne avec sept exemples et six parcours de démarrage.

**Nouveauté** · Découvrez [Dans l’ombre du Roi-Soleil et le lecteur Cortex](cortex.md). Essayez **Cortex → Les trois coups** et le salon de lecture avec Sillage 0.28.

## Fichiers prévus pour la distribution

Cette version est en cours de test local. Les noms ci-dessous servent à identifier les paquets une fois préparés.

| Usage | Fichier |
|---|---|
| Installer sous Windows x64 | Sillage-0.28.0-beta.1-Windows-x64.exe |
| Essayer sous Windows x64 sans installateur | Sillage-0.28.0-beta.1-Windows-portable.zip |
| Essayer sous Linux x64 | Sillage-0.28.0-beta.1-Linux-x64.AppImage |
| Installer sous Debian ou une distribution compatible | Sillage-0.28.0-beta.1-Linux-x64.deb |
| Utiliser le navigateur | Sillage-0.28.0-beta.1-Web-portable.zip |

Pour vérifier un fichier, comparez son SHA-256 à la ligne correspondante de SHA256SUMS. Les sources de cette édition accompagnent les téléchargements dans Sources.zip. Le guide de test propose quatre parcours de 5 à 45 minutes.

## Un premier essai

Dans **Incarnation → Les héritages de Dûr**, choisissez **Incarner Noé**. Choisissez une réponse au greffier et fermez le livre après l’indication **Enregistré**. Rouvrez-le, vérifiez le choix en attente, puis confirmez. Passez en C avec relais automatique. Après la troisième transmission, comparez le récit du dépositaire au dossier dans **Les traces du passé → Coulisses de l’auteur**. Essayez **Rejouer avant cet acte** et choisissez une autre réponse. Retrouvez les deux livres dans la bibliothèque.

Dans **Incarnation**, choisissez **Incarner Iris**, puis **Écrire** et un destinataire. Préparez et confirmez la lettre. Réglez **Autonomie** sur C, laissez le relais automatique décoché puis cliquez sur **Jusqu’à la fin**. Vérifiez le partage du patrimoine et prenez le relais avec un autre personnage. À la réouverture, contrôlez son identité et son courrier.

Ouvrez **Premiers pas → Simuler un monde**. Dans **Vie du monde**, choisissez de former les soignants, d’unir les quais ou de fermer le port. Le mode B vous laisse trancher les décisions majeures. Essayez aussi les trois réglages en C. Pendant le calcul, explorez d’autres espaces en lecture seule. **Examiner** vous rend la main. Le volet **Mémoire** permet de parcourir les époques.

Dans **Observatoire → Héritages**, comparez les récits d’une même guerre. **Familles** permet de parcourir la parenté et d’inviter les héritiers vivants. Les témoins représentent une sélection de personnes nommées dans le monde.

Pour les [guerres de la couronne](sillage.md#les-guerres-de-la-couronne-de-dûr), ouvrez **Les trois héritiers**. Faites financer Arven par Lyra en secret. Après enregistrement, rouvrez la salle et comparez ce que savent Iris et Lyra.

Pour les [dynasties](sillage.md#les-dynasties-de-dûr), ouvrez **Vie du monde → Les dynasties de Dûr → Le testament de Silas**. Examinez la loi puis la succession en B. Pour tester une autre issue, créez une variante avant le verdict.

Essayez ensuite **Les vendettas de Dûr** dans la colonne de gauche de Vie du monde. Dans **Observatoire → Héritages → Affaires et réconciliations**, examinez une proposition et la réaction de l’autre maison. Pour rejouer la décision dans une autre direction, ouvrez **Projet → Historique des sauvegardes**, choisissez le point « Avant décision » et créez une variante.

## Avant de changer de version

Conservez l’ancienne installation et exportez votre travail en .sillage et en JSON. Sillage ouvre les formats 1 à 21. Les campagnes et les fins explicites requièrent Sillage 0.26. [Essayer les deux quêtes](quetes.md). Les héritages d’une vie demandent le format 20 et Sillage 0.25. L’activation crée une copie. Une incarnation crée un livre indépendant au format 19 qui demande Sillage 0.24. Activer la cour exige la version 0.23 et enregistre un point de sécurité. Activer les dynasties requiert la version 0.22 et crée un point de sécurité avant migration. Les anciennes simulations conservent leurs règles. Les simulations historiques classiques utilisent le format 15. Les variantes de projet et les vendettas utilisent le format 16 et nécessitent Sillage 0.21. Gardez votre copie pour les versions antérieures. L’ajout d’une simulation avec les cicatrices de guerre nécessite Sillage 0.20, même si le format du livre était déjà 15. Après ouverture, vérifiez le dernier texte et les images, attendez **Enregistré**, puis fermez et relancez. Pour passer entre le Web et le bureau, importez le fichier dans **Mes livres**.

## Limites de cette bêta

- Les exécutables sont non signés. Les paquets Windows ont besoin de WebView2 et attendent une validation sur poste Windows. L’AppImage peut nécessiter FUSE. Le ZIP Web permet de tester l’atelier sans installation.
- Un grand livre illustré ou un millénaire très peuplé peut demander plusieurs secondes à l’ouverture, à l’export ou à l’enregistrement. La limite par archive est de 192 Mio. Conservez un espace libre suffisant pour les sauvegardes.
- L’IA est facultative. Une connexion à un modèle externe peut transmettre des extraits. Vérifiez les aperçus. Les simulations longues de Dûr sont calculées sur votre appareil.
- La recherche de mises à jour est facultative. Elle contacte GitHub et propose une page de téléchargement. Aucune installation automatique.
- Pour nous aider, notez vos étapes, le résultat attendu et le résultat obtenu. **Bibliothèque → Aide et diagnostic** permet d’exporter les compteurs techniques. Conservez vos manuscrits et vos clés chez vous.
