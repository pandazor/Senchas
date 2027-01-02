"""Réunit les sorties de Tauri et du Web d'une même version. Pas de publication."""
import argparse
from public_source import public_source
import hashlib
import json
from pathlib import Path
import shutil
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
if json.loads((root / "src-tauri/tauri.conf.json").read_text(encoding="utf-8"))["version"] != version:
    raise ValueError("Versions Web et Tauri différentes")
dest = root / "release" / version
dest.mkdir(exist_ok=True, parents=True)
prefix = f"Sillage-{version}-"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--platform", choices=["all", "linux", "windows", "web"], default="all")
args = parser.parse_args()
target = root / "src-tauri/target"
files = []


def add(source, label):
    path = dest / (prefix + label)
    shutil.copy2(source, path)
    files.append(path)
    return path


web = root / "build/public" / (prefix + "Web-portable.zip")
if args.platform != "windows":
    add(web, "Web-portable.zip")
    files.append(public_source(root, dest, prefix))
    add(root / "docs" / "essai-beta.md", "Guide.md")
    add(root / "docs" / "beta.md", "Brouillon.md")
if args.platform in ["linux", "all"]:
    bundle = target / "release/bundle"
    add(bundle / f"deb/Sillage_{version}_amd64.deb", "Linux-x64.deb")
    add(bundle / f"appimage/Sillage_{version}_amd64.AppImage", "Linux-x64.AppImage").chmod(0o755)
if args.platform in ["windows", "all"]:
    release = target / "release"
    if not (release / "sillage.exe").exists():
        release = target / "x86_64-pc-windows-gnu/release"
    add(release / "bundle/nsis" / f"Sillage_{version}_x64-setup.exe", "Windows-x64.exe")
    portable = dest / (prefix + "Windows-portable.zip")
    with ZipFile(portable, "w", compression=ZIP_DEFLATED) as out, ZipFile(web) as guides:
        out.write(release / "sillage.exe", "Sillage/Sillage.exe")
        loader = release / "WebView2Loader.dll"
        if loader.exists() or b"webview2loader.dll" in (release / "sillage.exe").read_bytes().lower():
            out.write(loader, "Sillage/WebView2Loader.dll")
        for name in guides.namelist():
            if name.startswith("Sillage/sillage-ai/"):
                out.writestr(name, guides.read(name))
        for item in ["cortex.md", "Guide-beta.md", "quetes.md", "bac.png", "phare.png", "preuve.png", "LISEZ-MOI.txt", "LICENSE", "Licences-tierces.txt"]:
            out.writestr("Sillage/" + item, guides.read("Sillage/" + item))
    files.append(portable)
with (dest / "SHA256SUMS").open("w", encoding="utf-8", newline="\n") as sums:
    for path in sorted(files):
        if path.suffix == ".zip":
            with ZipFile(path) as check:
                if check.testzip() is not None:
                    raise RuntimeError(f"Archive endommagée {path.name}")
        sha = hashlib.sha256(path.read_bytes()).hexdigest()
        sums.write(f"{sha}  {path.name}\n")
        print(path.name)
