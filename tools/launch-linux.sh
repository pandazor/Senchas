#!/usr/bin/env bash
# Lancer sous xvfb-run et dbus-run-session. Chaque exécution crée son propre profil.
set -euo pipefail
export HOME
HOME="$(mktemp -d)"
export XDG_DATA_HOME="$HOME/data" XDG_CONFIG_HOME="$HOME/config" XDG_CACHE_HOME="$HOME/cache"
export GDK_BACKEND=x11 LIBGL_ALWAYS_SOFTWARE=1 WEBKIT_DISABLE_DMABUF_RENDERER=1
profile="$XDG_DATA_HOME/fr.senchas.sillage.testlinux/Bibliotheque"
log="$HOME/sillage.log"
"$@" >"$log" 2>&1 &
pid=$!
finish() {
  kill "$pid" 2>/dev/null || true
  wait "$pid" 2>/dev/null || true
}
trap finish EXIT
for i in {1..60}; do
  sleep 1
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  if compgen -G "$profile/*/actuel.sillage" >/dev/null && xdotool search --onlyvisible --name 'Sillage' >/dev/null; then
    python3 tools/check-linux.py "$XDG_DATA_HOME"
    sleep 2
    kill -0 "$pid"
    exit 0
  fi
done
tail -n 10 "$log" | while IFS= read -r line; do echo "::error::$line"; done
echo "::error::Pas de fenêtre active avec une première sauvegarde locale"
exit 1
