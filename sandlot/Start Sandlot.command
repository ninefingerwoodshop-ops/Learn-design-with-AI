#!/bin/bash
# Double-click this on a Mac to start Sandlot. (On Linux, run it in a terminal.)
cd "$(dirname "$0")" || exit 1
clear 2>/dev/null
echo; echo "  Starting Sandlot…"

VERSION="v24.24.0"
stop() { echo; echo "  $1"; echo; read -r -p "  Press Return to close. " _; exit 1; }
good() { command -v "$1" >/dev/null 2>&1 && "$1" -e 'process.exit(+process.versions.node.split(".")[0] >= 20 ? 0 : 1)' >/dev/null 2>&1; }

# Sandlot needs Node, a program that runs JavaScript. Use the one on this
# computer, or put a private copy in this folder. Nothing else is changed.
if good node; then
  NODE="$(command -v node)"
elif good "$PWD/.runtime/bin/node"; then
  NODE="$PWD/.runtime/bin/node"
else
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64)  NAME="darwin-arm64"; SUM="a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14" ;;
    Darwin-x86_64) NAME="darwin-x64";   SUM="584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272" ;;
    Linux-x86_64)  NAME="linux-x64";    SUM="dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937" ;;
    Linux-aarch64) NAME="linux-arm64";  SUM="b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8" ;;
    *) stop "This computer is not supported yet. Install Node from nodejs.org and try again." ;;
  esac
  echo "  First time here: downloading what Sandlot needs (about 50 MB)…"
  FILE="node-$VERSION-$NAME.tar.gz"
  TEMP="$(mktemp -d)"
  curl -fL --progress-bar "https://nodejs.org/dist/$VERSION/$FILE" -o "$TEMP/$FILE" || stop "The download failed. Check your internet connection and try again."
  if command -v shasum >/dev/null 2>&1; then GOT="$(shasum -a 256 "$TEMP/$FILE")"; else GOT="$(sha256sum "$TEMP/$FILE")"; fi
  [ "${GOT%% *}" = "$SUM" ] || stop "The download was damaged. Please try again."
  mkdir -p .runtime && tar -xzf "$TEMP/$FILE" -C .runtime --strip-components=1 || stop "The download could not be unpacked."
  rm -rf "$TEMP"
  NODE="$PWD/.runtime/bin/node"
fi
export npm_config_update_notifier=false
export PATH="$(dirname "$NODE"):$PATH"

if [ ! -d node_modules/@electric-sql/pglite ] || [ ! -d node_modules/pg-copy-streams ]; then
  echo "  Adding the database program…"
  npm ci --omit=dev --no-audit --no-fund --loglevel=error || stop "That did not work. Check your internet connection and try again."
fi

"$NODE" src/server.js --open || stop "Sandlot stopped because of the problem above."
