#!/bin/bash
# Renders a route from the dev server to a PNG via Quick Look's WebKit.
# Usage: shot.sh <path> <name> [width]
set -e
S="$(dirname "$0")/out"
mkdir -p "$S"
COOKIES="$(dirname "$0")/cookies.txt"
PATHNAME="$1"; NAME="$2"; WIDTH="${3:-1440}"
curl -s -b "$COOKIES" "http://localhost:3024$PATHNAME" -o "$S/$NAME.raw.html"
# Inline the compiled stylesheet and pin the viewport so Quick Look lays out at WIDTH.
bun "$(dirname "$0")/inline.ts" "$S/$NAME.raw.html" "$S/$NAME.html" "$WIDTH"
rm -f "$S/$NAME.html.png"
SHOT="${SHOT_SIZE:-$WIDTH}"
(cd "$S" && qlmanage -t -s "$SHOT" -o . "$NAME.html" >/dev/null 2>&1)
echo "$S/$NAME.html.png"
