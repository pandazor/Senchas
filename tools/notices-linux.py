"""Intègre les licences de l’atelier et des dépendances de l’interface."""
from pathlib import Path

root = Path(__file__).resolve().parents[1]
notices = ["Sillage · AGPL-3.0", (root / "LICENSE").read_text(encoding="utf-8")]
for package in ("react", "react-dom", "scheduler", "lucide-react", "zod", "fflate"):
    path = root / "node_modules" / package / "LICENSE"
    notices.extend((package, path.read_text(encoding="utf-8")))
(root / "src-tauri/notices-linux.txt").write_text("\n\n".join(notices), encoding="utf-8")
