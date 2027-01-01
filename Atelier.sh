#!/usr/bin/env bash
# L’atelier n’ouvre ni le serveur ni la base de jeu.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
file="$PWD/build/atelier/Sillage.html"
if [[ ! -s "$file" || "${1:-}" == "--build" ]]; then
  npm run build
fi
printf 'Sillage · %s\n' "$file"
if [[ "${1:-}" != "--build" ]]; then
  xdg-open "$file"
fi
