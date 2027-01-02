#!/usr/bin/env bash
set -euo pipefail
version="$(node -p "require('./package.json').version")"
bundle=src-tauri/target/release/bundle
mkdir -p release
deb="release/Sillage-$version-Linux-x64.deb"
image="release/Sillage-$version-Linux-x64.AppImage"
install -m 0644 "$bundle"/deb/*_amd64.deb "$deb"
install -m 0755 "$bundle"/appimage/*_amd64.AppImage "$image"
test "$(dpkg-deb -f "$deb" Architecture)" = amd64
test "$(dpkg-deb -f "$deb" Package)" = sillage-test-linux
dpkg-deb -f "$deb" Package Version Architecture Depends
work="$(mktemp -d)"
dpkg-deb -x "$deb" "$work/deb"
test -x "$work/deb/usr/bin/sillage-test-linux"
test -s "$work/deb/usr/share/doc/sillage-test-linux/copyright"
file "$work/deb/usr/bin/sillage-test-linux" | grep -q 'x86-64'
base="$PWD"
(cd "$work" && "$base/$image" --appimage-extract >/dev/null)
test -x "$work/squashfs-root/AppRun"
test -x "$work/squashfs-root/usr/bin/sillage-test-linux"
for dir in "$work/deb" "$work/squashfs-root"; do
  test -z "$(find "$dir" -iname '*.sillage' -o -iname 'projet.json' -o -name '.env*' -o -name 'Bibliotheque')"
done
(cd release && sha256sum *.AppImage *.deb > SHA256SUMS-Linux)
