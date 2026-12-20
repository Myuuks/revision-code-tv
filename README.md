# Révision Code TV

Une appli pour TV Samsung qui ouvre l'espace élève Pass Rousseau et se pilote entièrement à la télécommande.

C'est un module [TizenBrew](https://github.com/reisxd/TizenBrew). TizenBrew ouvre le site sur la TV et y ajoute `userScript.js`, un petit lanceur qui charge le vrai code (`app.js`) depuis GitHub.

## Ce que fait l'appli

| Touche | Effet |
|---|---|
| Flèches | Déplacent le cadre jaune d'un bouton à l'autre, y compris dans le lecteur de séries (A, B, C, D, lecture, ✓). |
| OK | Clique sur ce qui est encadré. Sur un champ de texte, ouvre le clavier de la TV. |
| Retour | Ferme la fenêtre ouverte (ex. « Reprendre votre dernière série »), sinon revient à la page précédente. Sur la page de connexion, quitte l'appli. |
| Lecture/Pause | Met la série en pause ou la relance. |
| Rouge (bouton 123 → points de couleur → rouge) | Oublie les identifiants enregistrés. |
| Vert (bouton 123 → points de couleur → vert) | Diagnostic : affiche 30 s la version, ce qui est sélectionné et pourquoi les boutons « Lancer ! » sont (ou non) sélectionnables. Une photo suffit pour corriger un écran qui bloque. |

À l'ouverture, un bandeau « Révision Code vX.Y.Z » indique quelle version du code tourne.

**Connexion automatique.** La première fois, tape ton identifiant et ton mot de passe dans le formulaire du site. Ils restent enregistrés sur la TV, et les fois suivantes la connexion se fait toute seule. Si elle échoue (mot de passe changé), l'appli n'essaie qu'une fois, puis te demande de le retaper. Le bouton « Oublier les identifiants enregistrés sur la TV » apparaît sous le formulaire.

Les identifiants sont stockés en clair dans le stockage du navigateur de la TV, rattaché au site Pass Rousseau. Ils ne partent nulle part ailleurs. N'importe qui qui a la TV en main peut se connecter à ton compte.

## Installation (une seule fois)

TV : Samsung QE65Q7FAAUXXH (2025, Tizen 10), IP `192.168.1.22`. C'est fait sur cette TV ; à refaire seulement après une réinitialisation.

1. **Activer le mode développeur** : Accueil → Applications → tout en bas **Paramètres des applications** → taper `12345` (bouton **123** pour le pavé numérique ; si les chiffres ne passent pas, clavier de l'appli SmartThings). Mode développeur **Activé**, IP du PC hôte = l'IP du PC, puis redémarrer la TV (bouton marche maintenu jusqu'au logo Samsung).
2. **Installer TizenBrew** : télécharge `TizenBrew Installer` pour Windows depuis <https://github.com/reisxd/TizenBrewInstaller/releases/latest>, lance-le, donne l'IP de la TV puis **Installer TizenBrew**. Aucun compte Samsung n'a été demandé ici.
3. **Ajouter le module** dans TizenBrew : tuile **Ajouter un Module GitHub**, tape `Myuuks/revision-code-tv@1.3.0` (version fixée du lanceur : elle ne dépend pas du cache de jsDelivr). Il n'y a pas de bouton Valider : le module s'ajoute quand on quitte le champ (Terminé, puis Retour).
4. **Démarrage direct** : engrenage (Paramètres) → **AutoLaunch** → « Révision Code (1.3.0) ».
5. **Remettre l'IP du PC hôte à `127.0.0.1`** dans le mode développeur (même chemin qu'à l'étape 1), puis redémarrer la TV. Sinon TizenBrew affiche « Connexion impossible au daemon SDB ».

Pour lancer depuis le PC, un raccourci « Révision Code TV » sur le bureau appelle l'API de la TV (`POST http://<IP TV>:8001/api/v2/applications/xvvl3S1bvH.TizenBrewStandalone`), après l'avoir réveillée par le réseau si l'option « Allumer avec mobile » est active. Le script est local, hors de ce dépôt.

Le dépôt doit rester **public** : TizenBrew télécharge le lanceur via jsDelivr (`cdn.jsdelivr.net/gh/…`) et le lanceur lit `app.js` sur `raw.githubusercontent.com`. Le dépôt ne contient aucun identifiant.

## Mettre à jour

Modifie `app.js`, pousse sur `main`, puis relance « Révision Code » sur la TV : la correction arrive en 5 minutes au plus (cache de `raw.githubusercontent.com`). La version affichée à l'ouverture dit laquelle tourne.

Ne modifie `userScript.js` (le lanceur) qu'en dernier recours : il passe par jsDelivr, qui peut garder une ancienne version de la branche pendant des heures, même après un vidage de cache. Si tu dois le changer, crée un tag (`v1.3.1`) et mets `Myuuks/revision-code-tv@1.3.1` dans TizenBrew.

## Tester sur le PC

```powershell
node -e "require('http').createServer((q,s)=>require('fs').createReadStream('.'+q.url.split('?')[0]).on('error',()=>{s.statusCode=404;s.end()}).pipe(s)).listen(8766)"
```

Ouvre <http://127.0.0.1:8766/test/login.html> : c'est une maquette de la page de connexion, où seul le mot de passe `bon` connecte. Navigue avec les flèches et Entrée.

## Choix techniques

- **TizenBrew plutôt qu'une appli Tizen classique.** Une appli Tizen classique ne peut pas modifier un site extérieur. TizenBrew, lui, injecte un script dans le site, ce qui permet la navigation aux flèches et la connexion automatique. En plus, une seule installation par Tizen Studio suffit.
- **Le lecteur de séries est un canvas (EaselJS).** Ses boutons n'existent pas en HTML. Le script lit la scène EaselJS (`window.stage`) pour trouver les objets cliquables et leur position, puis simule un clic souris au centre.
- **Une seule tentative de connexion automatique par session.** Ça évite de boucler sur un mauvais mot de passe et de faire bloquer le compte.
- **Fenêtres du site.** Quand une fenêtre est ouverte (classe `.modal.in` ou bloc fixe au centre de l'écran), seul son contenu est sélectionnable ; les éléments recouverts, vides ou rendus transparents par un parent sont ignorés.
- **Boutons qui n'en sont pas.** Les « Lancer ! » sont des `<a class="btn …">` sans `href`, cliquables par script. Le script reconnaît aussi les éléments à curseur main, à nom de style `btn`/`button`/`bouton`, à clic jQuery, ou (dans une fenêtre) à l'allure de petit bloc coloré, et OK y simule un appui complet.
- **Plein écran.** Le lecteur met `#playerdiv` en plein écran ; le cadre et le bandeau y sont déplacés pour rester visibles.
- **Lanceur + `app.js` sur GitHub.** jsDelivr a gardé une vieille version de la branche plus de 20 minutes malgré les vidages de cache ; `raw.githubusercontent.com` met à jour en 5 minutes.
- **Testé sur la TV** (Tizen 10, Chromium 130) : connexion automatique, page d'accueil, fenêtre « Reprendre », lancement d'une série, réponses et plein écran. Aussi testé dans un navigateur sur la démo gratuite et sur les maquettes de `test/`.
