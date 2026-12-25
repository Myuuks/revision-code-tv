# Vérification des modifications dans revision-code-tv

## Avant de modifier

- Lire les consignes du sous-dossier concerné. Examiner `git status --short` et les changements en cours pour préserver le travail existant.
- Décrire le résultat observable attendu et un cas limite. Pour un correctif, reproduire le défaut sur la version de départ si possible et conserver un test de régression.
- Utiliser des données fictives et des services de test isolés. Éviter tout envoi réel, toute écriture en production et toute exposition de secrets ou de données personnelles dans les journaux, captures ou commits.

## Contrôles propres au projet

Depuis la racine, appliquer les contrôles correspondant aux fichiers et comportements modifiés. Vérifier les commandes dans la configuration actuelle du projet si elle a évolué.

1. Exécuter `node --check app.js` et `node --check userScript.js`. Vérifier que le point d’entrée et les touches de `package.json` correspondent au comportement attendu.
2. Servir `test/` en local, charger `userScript.js` dans le navigateur de test et utiliser les pages login, check et accueil avec des identifiants fictifs. Intercepter les requêtes externes. Tester un échec puis une réussite de connexion.
3. Sans souris, parcourir l’interface avec les flèches et valider la sélection. Vérifier le focus visible et une seule action par touche. Distinguer simulation clavier et essai sur téléviseur réel.

## Vérifier le résultat

- Exécuter le test ciblé puis la suite concernée. Comparer les résultats à une référence indépendante du code modifié. Tester le chemin nominal, un échec et les comportements voisins. Pour une modification documentaire seule, vérifier les références, les commandes citées et le diff.
- Pour une interface web, rejouer le parcours avec Playwright ou un navigateur équivalent à 390 et 1280 pixels de large. Vérifier clavier, débordements, console et requêtes en erreur. Comparer les captures avant et après pour les changements visuels. Après une écriture, recharger et relire la donnée attendue.
- Corriger les régressions et relancer les contrôles. Si un test échoue, comparer avec la version de départ dans les mêmes conditions avant de qualifier l’échec de préexistant. Ne pas désactiver une assertion pour faire passer la suite.
- Nettoyer les ressources temporaires. Relire le diff complet, y compris les nouveaux fichiers. Exécuter `git diff --check`, `git diff --cached --check` et `git status --short`.

## Compte rendu

Indiquer le comportement vérifié, les commandes exécutées, les résultats et les preuves utiles expurgées. Distinguer réussites, échecs, tests ignorés et vérifications impossibles avec leur raison. Préciser les risques restants. Ne déclarer validés que les parcours réellement observés.
