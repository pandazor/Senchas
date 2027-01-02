# Quetes

Respecter les marqueurs configurés par l’auteur. Par défaut ★, ★★ et ★★★ ouvrent une quête d’importance 1 à 3. Écrire sur une ligne séparée ★ id | Titre puis la situation. Chaque @choix Texte -> id_suite est suivi de @conséquence Résultat. Sans flèche, la branche se termine. Dans le JSON, utiliser choix avec texte, consequence et suite facultative. Le premier élément démarre la campagne. donne accorde des indicateurs, requis les exige ensemble, cache masque un choix non débloqué. Éviter les suites introuvables et les impasses.

Les autres balises sont @source Référence, @relation A | B | Lien, @mémoire A | Texte, @secret A, B | Fait et @rumeur A | Version. Ne jamais inventer la vérité d’une rumeur. Signaler les ambiguïtés dans alertes. Voir ../exemples/lettre.txt.
