# Sillage · Test Windows x64

Cette préversion 0.20.0 bêta 1 sert à vérifier le lancement de Sillage sur Windows 10 et 11 x64. Elle démarre sans livre prérempli, scénario de démonstration ni données personnelles. Le code et les fichiers à télécharger sont publics.

## Essayer Sillage

1. Dans la [préversion Windows](https://github.com/pandazor/Senchas/releases/tag/windows-0.20.0-beta.1), téléchargez **Sillage-0.20.0-beta.1-Windows-portable.zip**.
2. Extrayez tout le ZIP et ouvrez **Sillage/Sillage.exe**. Gardez les fichiers du dossier ensemble.
3. Vérifiez que **Votre première histoire** s’affiche. Créez un livre d’essai, fermez Sillage puis relancez-le pour vérifier la sauvegarde.

Pour installer l’application, utilisez **Sillage-0.20.0-beta.1-Windows-x64.exe**. Les deux formats partagent la même bibliothèque de test locale. Le ZIP fonctionne sans installation de Sillage. Il écrit ses données dans le profil Windows, comme l’installateur. L’identifiant de test est `fr.senchas.sillage.testwindows`. Utilisez uniquement des copies de vos projets.

L’application nécessite le [runtime Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/). Aucune connexion à une IA n’est nécessaire. Les exécutables ne sont pas signés et Windows peut afficher un avertissement. Vérifiez le fichier téléchargé avec PowerShell et comparez la valeur au fichier **SHA256SUMS** de cette même préversion.

```powershell
Get-FileHash .\Sillage-0.20.0-beta.1-Windows-portable.zip -Algorithm SHA256
```

En cas de problème, précisez votre version de Windows, le format testé et le message exact. Évitez de joindre un livre ou des informations personnelles à un signalement public.

## Reconstruire cette édition

Les sources de ce tag correspondent à la variante Windows sans exemples de l'atelier. Sous Windows x64, prévoyez Node.js 24, Rust stable MSVC, les outils de compilation Visual Studio pour C++, WebView2 et Python 3.

```powershell
npm ci
npm run lint
npm run desktop -- --bundles nsis -- --locked
python tools/windows.py
```

Le répertoire `release` contient les deux formats et leurs empreintes SHA-256. Consultez le fichier LICENSE pour la licence AGPL-3.0 et le ZIP pour les notices des bibliothèques d’interface.
