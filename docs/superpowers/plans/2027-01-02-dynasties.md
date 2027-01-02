# Dynasties de Dûr · Plan de réalisation

**Objectif** — Rendre les liens personnels et les successions réels dans un parcours, avec activation volontaire, preuves datées et variantes. Spécification fonctionnelle des étapes 41 et 42 dans [le guide](../../sillage.md#les-dynasties-de-dûr).

**Architecture** — TypeScript, React, Zod, Vitest et Playwright. Projeter les événements du journal à la date observée, puis calculer séparément patrimoine, direction, fonction et charges. Exécuter les vérifications dans un espace isolé.

## Contraintes générales

B au départ, C disponible, protections et veto prioritaires. Format 17 sur activation seulement. Les livres 1 à 16 gardent leur historique. Les essais utilisent exclusivement des copies.

## Contrôles prioritaires

- L'adoption ne crée ni doublon ni boucle d’ascendance et n'efface aucun parent.
- Une union refusée ne débite rien. Une promesse seule ne vaut pas union.
- La minorité suspend le pouvoir personnel. Le régent restitue le pouvoir.
- La mort d'un prétendant peut transmettre son droit. Une revendication ne viole pas une trêve.
- Une variante antérieure à un événement ne connaît pas son résultat ni les secrets futurs.

## 41 · Généalogie

- [x] Écrire les tests de lignée, de pacte et de protections dans atelier/dynasty.test.ts. Vérifier leur échec avec npm test -- dynasty.
- [x] Définir les lois, les clauses, les formes d'adoption et les actes dans dynastyModel.ts et worldModel.ts. Ajouter les contrôles de format dans model.ts, storage.ts et App.tsx.
- [x] Intégrer le journal de parenté dans lineage.ts, society.ts et councils.ts. Vérifier les liens historiques avec snapshot à deux dates, le cumul des droits et leurs exclusions.

## 42 · Succession

- [x] Vérifier par des tests de succession les classements, le partage, la régence et la transmission d’une revendication.
- [x] Relier les décisions, y compris les promesses des vendettas, à la simulation dans dynasty.ts, world.ts, feuds.ts et horizons.ts. Vérifier acceptation et veto sur deux copies.
- [x] Construire les trois parcours dans crowns.ts. Exécuter npm run test:dynasties et vérifier la reprise aux années 500 et 1 000.
- [x] Tester le parcours utilisateur avec dynasty.browser.mjs. Présenter l’arbre, les actes, les comparaisons et les variantes dans Dynasties.tsx et WorldPanel.tsx.
- [x] Reprendre les anciens formats dans checks/resume.test.ts sur copies, contrôler les empreintes des fichiers. Exécuter npm test, npm run lint, npm run build et les essais d’interface avant intégration sur dev.
