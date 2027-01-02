"""Assemble le fichier autonome déjà compilé. Aucun accès aux projets locaux."""
from pathlib import Path
import json
from zipfile import ZipFile, ZIP_DEFLATED

here = Path(__file__).resolve().parent
output = here.parent / "build" / "public"
version = json.loads((here.parent / "package.json").read_text())["version"]
archive = output / f"Sillage-{version}-Web-portable.zip"
html = (output / "Sillage.html").read_bytes()
notices = []
for name in ("react", "react-dom", "scheduler", "lucide-react", "zod", "fflate", "pdfjs-dist"):
    license_path = here.parent / "node_modules" / name / "LICENSE"
    notices.append(name + "\n" + license_path.read_text(encoding="utf-8"))

with ZipFile(archive, "w", compression=ZIP_DEFLATED) as bundle:
    bundle.writestr("Sillage/Sillage.html", html)
    bundle.write(here.parent / "docs" / "essai-beta.md", "Sillage/Guide-beta.md")
    for item in ("quetes.md", "bac.png", "phare.png", "preuve.png"):
        bundle.write(here.parent / "docs" / item, "Sillage/" + item)
    bundle.write(here.parent / "docs" / "cortex.md", "Sillage/cortex.md")
    for item in sorted((here.parent / "sillage-ai").rglob("*")):
        if item.is_file() and item.suffix in {".md", ".yaml", ".json", ".txt", ".py"}:
            bundle.write(item, "Sillage/" + item.relative_to(here.parent).as_posix())
    bundle.write(here / "LISEZ-MOI.txt", "Sillage/LISEZ-MOI.txt")
    bundle.write(here.parent / "LICENSE", "Sillage/LICENSE")
    bundle.writestr("Sillage/Licences-tierces.txt", "\n\n".join(notices))

with ZipFile(archive) as check:
    if check.testzip() is not None or check.read("Sillage/Sillage.html") != html:
        raise RuntimeError("Archive invalide")
print(archive)
