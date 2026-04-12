#!/usr/bin/env sh
# Install cmm into /usr/local/bin. Prefers ./dist/<binary> next to this script; otherwise curls from CMM_INSTALL_URL.
set -eu

ROOT=$(cd "$(dirname "$0")" && pwd)
BASE_URL="${CMM_INSTALL_URL:-https://cmm.sh/releases/latest}"

OS=$(uname -s | tr '[:upper:]' '[:lower:]')
ARCH=$(uname -m)
case "$ARCH" in
  x86_64|amd64) ARCH=amd64 ;;
  arm64|aarch64) ARCH=arm64 ;;
  *) echo "Unsupported arch: $ARCH" >&2; exit 1 ;;
esac

case "$OS" in
  linux) BIN="cmm-linux-${ARCH}" ;;
  darwin) BIN="cmm-darwin-${ARCH}" ;;
  mingw*|msys*|cygwin*) BIN="cmm-windows-amd64.exe" ;;
  *) echo "Unsupported OS: $OS" >&2; exit 1 ;;
esac

TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT

SRC="$ROOT/dist/$BIN"
if [ -f "$SRC" ]; then
  cp "$SRC" "$TMP"
elif command -v curl >/dev/null 2>&1; then
  curl -fsSL "$BASE_URL/$BIN" -o "$TMP"
else
  echo "No $SRC and curl not found." >&2
  exit 1
fi

chmod 755 "$TMP"
sudo install -m 755 "$TMP" /usr/local/bin/cmm
echo "Installed /usr/local/bin/cmm"
