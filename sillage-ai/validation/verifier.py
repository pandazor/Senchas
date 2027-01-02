"""Vérifie hors ligne le sous-ensemble JSON Schema du kit Sillage IA v1."""
import json
from pathlib import Path
import re
import sys


def require(condition, where, reason):
    if not condition:
        raise ValueError(f"{where} · {reason}")


def check(value, rule, where):
    kind = rule["type"]
    allowed = {"object": dict, "array": list, "integer": int, "number": int,
               "string": str, "boolean": bool}
    require(type(value) is allowed[kind], where, kind)
    if "const" in rule:
        require(value == rule["const"], where, "version incorrecte")
    if "enum" in rule:
        require(value in rule["enum"], where, "valeur inconnue")
    if kind == "object":
        props = rule["properties"]
        for prop in rule.get("required", []):
            require(prop in value, where, "champ manquant " + prop)
        for key, child in value.items():
            require(key in props, where, "champ inconnu " + key)
            check(child, props[key], where + "." + key)
    if kind == "array":
        require(rule.get("minItems", 0) <= len(value) <= rule.get("maxItems", 8000), where, "taille de liste")
        for i, child in enumerate(value):
            check(child, rule["items"], f"{where}[{i}]")
    if kind == "string":
        require(rule.get("minLength", 0) <= len(value.strip()) <= rule.get("maxLength", 32000), where, "longueur du texte")
        if "pattern" in rule:
            require(re.fullmatch(rule["pattern"], value), where, "identifiant invalide")
    if kind == "integer":
        require(rule.get("minimum", 0) <= value <= rule.get("maximum", 2**53-1), where, "hors limites")


def refs(d):
    def identifiers(rows):
        keys = {v["id"] for v in rows}
        require(len(keys) == len(rows), "id", "doublon")
        return keys
    people = d.get("personnages", [])
    groups = d.get("organisations", [])
    ids = identifiers(people + groups)
    humans = identifiers(people)
    quests = identifiers(d.get("quetes", []))
    require(ids or quests or d.get("evenements") or d.get("savoirs"), "projet", "vide")
    for section, name in [("organisations", "membres"), ("evenements", "temoins"),
                          ("rencontres", "participants"), ("quetes", "participants")]:
        for row in d.get(section, []):
            keys = row.get(name, [])
            require(len(set(keys)) == len(keys), section, "doublon")
            require(set(keys) <= (humans if section == "rencontres" else ids), section, "référence incorrecte")
    for q in d.get("quetes", []):
        for c in q["choix"]:
            require("suite" not in c or c["suite"] in quests, q["id"], "suite introuvable")
    for r in d.get("relations", []):
        require(r["de"] != r["vers"] and {r["de"], r["vers"]} <= ids, r["nature"], "lien incorrect")
    for s in d.get("souvenirs", []):
        require(s["qui"] in ids, s["qui"], "fiche introuvable")
    for s in d.get("savoirs", []):
        for a in s["lecteurs"]:
            require(a["qui"] in ids, s["titre"], "lecteur inconnu")
            require(a["appris"] >= s.get("date", 0), s["titre"], "apprentissage prématuré")
            if a["niveau"] in ["Rumeur", "Soupçonne", "En partie"]:
                require(a.get("version"), s["titre"], "version limitée attendue")


if __name__ == "__main__":
    schema = json.loads((Path(__file__).resolve().parents[1] / "schema.json").read_text(encoding="utf-8"))
    if not sys.argv[1:]:
        sys.exit("python3 validation/verifier.py proposition.sillage-ai.json")
    for file in sys.argv[1:]:
        try:
            data = json.loads(Path(file).read_text(encoding="utf-8-sig"))
            check(data, schema, "projet")
            refs(data)
            print(file, "· structure et références valides. Terminez le contrôle dans Cortex.")
        except (ValueError, OSError, RecursionError) as error:
            sys.exit(f"{file} · {error}")
