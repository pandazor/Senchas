"""Paquet de sources autonome du canal public, sans données locales ni historique."""
from pathlib import Path
import json
from zipfile import ZIP_DEFLATED, ZipFile


def public_source(root: Path, dest: Path, prefix: str) -> Path:
    archive = dest / (prefix + "Sources.zip")
    names = [
        "LICENSE", "Atelier.sh", "package.json", "package-lock.json", "eslint.config.js",
        "src-tauri/build.rs", "src-tauri/Cargo.toml", "src-tauri/Cargo.lock",
        "src-tauri/tauri.conf.json", "src-tauri/sillage.xml", "src-tauri/sillage.svg",
        "tools/release.py", "tools/public_source.py",
        "atelier/les-trois-coups.md", "atelier/integral.test.ts", "atelier/integral.browser.mjs", "docs/cortex.md", "atelier/cortex.test.ts", "atelier/cortex.browser.mjs", "docs/essai-beta.md", "docs/beta.md", "docs/quetes.md",
        "docs/bac.png", "docs/phare.png", "docs/preuve.png",
        "atelier/quests.browser.mjs", "atelier/quests.test.ts",
        "atelier/horizons.test.ts", "atelier/portable.test.ts", "atelier/beta.test.ts", "atelier/centuries.test.ts",
        "atelier/history.browser.mjs", "atelier/portable.browser.mjs", "atelier/beta.browser.mjs", "atelier/build.mjs",
        "atelier/dynasty.test.ts", "atelier/succession.test.ts", "atelier/dynasty.browser.mjs",
        "atelier/projects.browser.mjs", "atelier/vendettas.browser.mjs", "atelier/feuds.test.ts",
        "atelier/tsconfig.json", "atelier/durImpressions.json", "atelier/durLong.json",
        "atelier/LISEZ-MOI.txt", "atelier/package.py",
    ]
    for pattern in ("sillage-ai/**/*.md", "sillage-ai/**/*.yaml", "sillage-ai/**/*.json",
                    "sillage-ai/**/*.py", "sillage-ai/**/*.txt", "atelier/*.ts", "atelier/*.tsx", "atelier/*.css",
                    "src-tauri/src/*.rs", "src-tauri/icons/*.png", "src-tauri/icons/*.ico",
                    "checks/*.test.ts"):
        names.extend(str(p.relative_to(root).as_posix()) for p in (root.glob(pattern))
                     if not p.name.endswith(".test.ts") or p.parent.name == "checks")
    name = "Sillage/"
    with ZipFile(archive, "w", compression=ZIP_DEFLATED) as out:
        for path in sorted(set(names)):
            p = root / path
            if p.resolve() != p or not p.is_file():
                raise RuntimeError(f"Source inattendue {path}")
            if path == "atelier/example.ts":
                out.writestr(name + path, 'export {sample,picture} from "./publicExample";\n')
            elif path == "package.json":
                package = json.loads(p.read_bytes())
                package["scripts"]["test:browser"] = "node atelier/beta.browser.mjs"
                out.writestr(name + path, json.dumps(package, indent=2))
            else:
                out.write(p, name + path)
        out.writestr(name + "README.md", """# Sources de Sillage

Le canal public contient les exemples autonomes de Sillage et les scripts de construction.
Voir [la licence](LICENSE) et [le guide d’essai](docs/essai-beta.md).

Avec Node.js 24 et Python 3, exécutez `npm ci` puis `npm run package`.
Le fichier autonome est dans `build/public`. Pour les contrôles, exécutez
`npm run lint`, `npm test` puis `npm run test:millennium`.
Installez Chromium avec `npx playwright install chromium` avant `npm run test:browser`.

Pour le bureau, installez Rust stable, les [prérequis Tauri](https://v2.tauri.app/start/prerequisites/)
et les outils de compilation de votre plateforme. Exécutez `npm run desktop -- --bundles nsis`
sous Windows ou `npm run desktop -- --bundles deb,appimage` sous Linux.
Exécutez ensuite `python tools/release.py --platform windows` ou `python3 tools/release.py --platform linux`.
""")
    with ZipFile(archive) as check:
        for path in check.namelist():
            content = check.read(path).lower()
            forbidden = (b"galax" + b"trein", b"fgih" + b"ersen")
            if "examples/" in path or any(token in content for token in forbidden):
                raise RuntimeError(f"Référence interne dans {path}")
    return archive
