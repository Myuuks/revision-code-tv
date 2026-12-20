# Révision Code TV

Une appli pour TV Samsung qui ouvre l'espace élève Pass Rousseau et se pilote entièrement à la télécommande.

C'est un module [TizenBrew](https://github.com/reisxd/TizenBrew). TizenBrew ouvre le site sur la TV et y ajoute `userScript.js`, un petit lanceur qui charge le vrai code (`app.js`) depuis GitHub.

## Ce que fait l'appli

| Touche | Effet |
|---|---|
| Flèches | Déplacent le cadre jaune d'un bouton à l'autre, y compris dans le lecteur de séries (A, B, C, D, lecture, ✓). |
| OK | Clique sur ce qui est encadré. Sur un champ de texte, ouvre le clavier de la TV. |
| Retour | Revient à la page précédente. Sur la page de connexion, quitte l'appli. |
| Lecture/Pause | Met la série en pause ou la relance. |
| Rouge (bouton 123 → rouge à l'écran) | Oublie les identifiants enregistrés. |

**Connexion automatique.** La première fois, tape ton identifiant et ton mot de passe dans le formulaire du site. Ils restent enregistrés sur la TV, et les fois suivantes la connexion se fait toute seule. Si elle échoue (mot de passe changé), l'appli n'essaie qu'une fois, puis te demande de le retaper. Le bouton « Oublier les identifiants enregistrés sur la TV » apparaît sous le formulaire.

Les identifiants sont stockés en clair dans le stockage du navigateur de la TV, rattaché au site Pass Rousseau. Ils ne partent nulle part ailleurs. N'importe qui qui a la TV en main peut se connecter à ton compte.

## Installation (une seule fois)

TV : Samsung QE65Q7FAAUXXH, IP `192.168.1.22`. Le mode développeur est déjà activé et pointe vers le PC `192.168.1.20`.

1. **Installer TizenBrew sur la TV**
   - Télécharge `TizenBrew Installer` pour Windows depuis <https://github.com/reisxd/TizenBrewInstaller/releases/latest>, puis lance-le sur le PC `192.168.1.20`.
   - Clique sur **Install TizenBrew**.
   - Ta TV est une 2025 (Tizen 9) : l'installateur te demande de te connecter à ton compte Samsung pour créer un certificat. Suis les écrans.
2. **Ajouter le module sur la TV**
   - Ouvre TizenBrew sur la TV.
   - Appuie sur le bouton **vert** pour ouvrir le gestionnaire de modules. Ta télécommande SolarCell n'a pas de boutons de couleur : appuie sur le bouton **123**, et les couleurs apparaissent à l'écran.
   - Choisis **Ajouter un Module GitHub** et tape `Myuuks/revision-code-tv`.
   - Lance « Révision Code ».
   - Dans **Paramètres AutoLaunch**, choisis « Révision Code » pour qu'il s'ouvre directement au lancement de TizenBrew.
3. **Remettre l'IP du PC hôte à `127.0.0.1`** dans le mode développeur de la TV (Applications → `12345`), comme le demande la doc TizenBrew. Redémarre la TV.

Le module doit être dans un dépôt GitHub **public** : TizenBrew le télécharge via jsDelivr (`cdn.jsdelivr.net/gh/…`). Le dépôt ne contient aucun identifiant.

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
- **Testé** dans un navigateur sur la démo gratuite Pass Rousseau (lecture, réponses, validation, question suivante), sur la page de connexion réelle (navigation seulement) et sur la maquette (connexion automatique). **Pas encore testé sur la TV elle-même.**
