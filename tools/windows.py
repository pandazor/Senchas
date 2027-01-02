"""Construit les deux téléchargements à partir des seuls fichiers de compilation."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib
import json
import shutil
import struct

root = Path(__file__).resolve().parents[1]
version = json.loads((root / "package.json").read_text(encoding="utf-8"))["version"]
target = root / "src-tauri/target/release"
output = root / "release"
output.mkdir(exist_ok=True)
prefix = f"Sillage-{version}-Windows"
archive = output / f"{prefix}-portable.zip"
installer = output / f"{prefix}-x64.exe"

# Les archives sont constituées à partir d'une liste fermée de fichiers.
app = target / "sillage.exe"
data = app.read_bytes()
offset = struct.unpack_from("<I", data, 60)[0]
if data[:2] != b"MZ" or data[offset:offset+6] != b"PE\x00\x00\x64\x86":
    raise ValueError("Le binaire attendu doit être une application Windows x64.")
setup, = (target / "bundle/nsis").glob("*-setup.exe")
with setup.open("rb") as f:
    if f.read(2) != b"MZ":
        raise ValueError("Installateur NSIS non valide.")
shutil.copyfile(setup, installer)
notices = []
for name in ("react", "react-dom", "scheduler", "lucide-react", "zod", "fflate"):
    path = root / "node_modules" / name / "LICENSE"
    notices.append(name + "\n" + path.read_text(encoding="utf-8"))

with ZipFile(archive, "w", compression=ZIP_DEFLATED) as z:
    z.write(app, "Sillage/Sillage.exe")
    loader = target / "WebView2Loader.dll"
    if loader.is_file():
        z.write(loader, "Sillage/WebView2Loader.dll")
    z.write(root / "LICENSE", "Sillage/LICENSE")
    z.write(root / "README.md", "Sillage/LISEZ-MOI.md")
    z.writestr("Sillage/Licences-tierces.txt", "\n\n".join(notices))
with ZipFile(archive) as z:
    if z.testzip() is not None or z.read("Sillage/Sillage.exe") != data:
        raise ValueError("La copie dans le ZIP est invalide.")
with (output / "SHA256SUMS").open("w", encoding="ascii", newline="\n") as sums:
    for path in (archive, installer):
        print(hashlib.sha256(path.read_bytes()).hexdigest(), path.name, sep="  ", file=sums)
