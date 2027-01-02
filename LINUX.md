# Sillage 0.20.0 bêta 1 · Test Linux x64

Cette branche reprend les sources sans données du [tag de la préversion](https://github.com/pandazor/Senchas/releases/tag/windows-0.20.0-beta.1). Le code de l’atelier et le moteur de bureau sont identiques. La configuration Linux est dans `src-tauri/tauri.linux.conf.json`.

## Démarrer

Choisissez un seul format. L’AppImage s’exécute sans installer Sillage. Le paquet Debian installe la commande `sillage-test-linux` et le lanceur « Sillage Test Linux ».

```bash
chmod +x Sillage-0.20.0-beta.1-Linux-x64.AppImage
./Sillage-0.20.0-beta.1-Linux-x64.AppImage
```

Si le montage FUSE est indisponible, lancez le fichier avec `--appimage-extract-and-run`.

```bash
sudo apt install ./Sillage-0.20.0-beta.1-Linux-x64.deb
sillage-test-linux
```

Les deux formats partagent le même profil Linux de test, identifié par `fr.senchas.sillage.testlinux`. Vérifiez que « Votre première histoire » apparaît au premier lancement. Utilisez des copies de vos projets. Pour vérifier les deux téléchargements, déposez leurs fichiers et `SHA256SUMS-Linux` dans le même répertoire et exécutez `sha256sum -c SHA256SUMS-Linux`.

## Reconstruire les paquets

Avec Node.js 24, Python 3, Rust stable et les dépendances Ubuntu indiquées dans [le workflow Linux](.github/workflows/test-linux.yml), exécutez dans cette branche les commandes suivantes.

```bash
npm ci
npm run lint
python3 tools/notices-linux.py
APPIMAGE_EXTRACT_AND_RUN=1 NO_STRIP=true npm run desktop -- --bundles deb,appimage -- --locked
bash tools/package-linux.sh
```

Les paquets et leurs empreintes sont déposés dans `release/`. La version de test n’enregistre aucune association de fichier. Le [guide Windows](README.md) décrit les deux formats Windows de la même préversion.
