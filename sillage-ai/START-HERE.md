# Mode d’emploi pour toute IA

Objectif — produire un seul objet JSON conforme à [schema.json](schema.json), version 1. Le format d’échange s’importe dans Bibliothèque d’auteur → Cortex → A · Manuel → Ouvrir un fichier. Vérifier les points signalés, corriger la proposition, puis créer un nouveau livre. Le projet initial reste intact.

## Demande à copier

> Lis les instructions de ce dossier. Extrais les personnages et les groupes de mon manuscrit, avec leurs alias, relations et savoirs à chaque chapitre. Transforme mes passages étoilés en quêtes jouables. Garde les inconnues, protège les secrets et cite brièvement tes indices. Rends uniquement proposition.sillage-ai.json.

## Ordre de travail

Pour chaque chapitre relever les repères, personnages, organisations, biographies, relations, connaissances, souvenirs, quêtes, puis les contradictions. Pour un long livre, garder un index cumulatif des identifiants et une seule entrée finale par entité. Ne reconstituer aucun fragment absent. Respecter les consignes du propriétaire sur les passages à analyser et les outils autorisés.

- L’objet racine comprend `version` égal à 1, `titre`, `calendrier` et les listes utiles. Omettre les propriétés absentes, les chaînes vides et les valeurs nulles. Ne créer aucune propriété hors schéma.
- Employer des identifiants courts et stables en lettres ASCII, chiffres, tirets et traits de soulignement. Les liens emploient ces identifiants. Les noms affichés gardent leurs accents.
- Chaque entrée peut porter `source` (chapitre, scène ou page), `passage` (indice court exact) et `confiance` parmi Confirmé, Déduit, Hypothèse, Inventé ou Contradictoire. La confirmation signale un appui textuel dans le récit. Elle ne constitue aucune vérification externe.
- Voir [personnages](instructions/personnages.md), [organisations](instructions/organisations.md), [chronologie](instructions/chronologie.md), [relations](instructions/relations.md), [connaissances](instructions/connaissances.md) et [quêtes](instructions/quetes.md).
- Consulter les exemples autonomes dans `exemples/`. `lettre.txt` est une entrée pour le lecteur d’annotations. `projet-minimal.json` illustre une livraison complète.
- Contrôler hors ligne avec Python 3 et [le vérificateur](validation/verifier.py). Cortex vérifie aussi les dates de vie, les droits de parole et les parcours. Lever les erreurs bloquantes avant de livrer. Une hypothèse doit rester visible et révisable.
