"""Vérifie la première sauvegarde réelle de l’application sous WebKitGTK."""
import json
import sys
import zipfile
from pathlib import Path

library = Path(sys.argv[1]) / "fr.senchas.sillage.testlinux/Bibliotheque"
current, = library.glob("*/actuel.sillage")
with zipfile.ZipFile(current) as book:
    if sorted(book.namelist()) != ["manifest.json", "projet.json"] or book.testzip():
        raise ValueError("Éléments inattendus dans le livre de départ")
    data = json.loads(book.read("projet.json"))
    for name in ("cards", "links", "scenes", "parts", "examples", "sources",
                 "timeline", "meetings", "worlds", "feelings", "views"):
        if data[name] != []:
            raise ValueError("Le projet doit être vide dans " + name)
    if data["title"] != "Sans titre" or data["manuscript"]["pages"] != []:
        raise ValueError("Le projet de départ doit être un manuscrit vierge")
print("Fenêtre ouverte et livre vierge enregistré dans une bibliothèque de test isolée.")
