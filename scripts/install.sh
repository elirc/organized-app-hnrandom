#!/usr/bin/env bash
set -euo pipefail

# AI Observer installer for the Node.js release bundle.
# Usage:
#   curl -fsSL https://raw.githubusercontent.com/hnrandom/ai-observer/main/scripts/install.sh | bash

REPO="hnrandom/ai-observer"
VERSION="${AI_OBSERVER_VERSION:-latest}"
INSTALL_DIR="${AI_OBSERVER_INSTALL_DIR:-/opt/ai-observer}"
BIN_DIR="${AI_OBSERVER_BIN_DIR:-/usr/local/bin}"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 22+ is required. Install Node.js first."
  exit 1
fi

if [ "$VERSION" = "latest" ]; then
  # Resolve latest tag to get the real asset name.
  VERSION=$(curl -fsSL "https://api.github.com/repos/${REPO}/releases/latest" | grep '"tag_name"' | head -1 | cut -d '"' -f 4)
fi

ARCHIVE="ai-observer-${VERSION}.tar.gz"
DOWNLOAD_URL="https://github.com/${REPO}/releases/download/${VERSION}/${ARCHIVE}"

echo "Installing AI Observer ${VERSION}"
echo "  Install dir: ${INSTALL_DIR}"
echo "  Bin dir:     ${BIN_DIR}"
echo ""

TMP_DIR=$(mktemp -d)
TMP_FILE="${TMP_DIR}/${ARCHIVE}"

if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$DOWNLOAD_URL" -o "$TMP_FILE"
elif command -v wget >/dev/null 2>&1; then
  wget -qO "$TMP_FILE" "$DOWNLOAD_URL"
else
  echo "curl or wget is required"
  exit 1
fi

mkdir -p "$INSTALL_DIR"
tar -xzf "$TMP_FILE" -C "$TMP_DIR"
rm -rf "$INSTALL_DIR"
mv "$TMP_DIR/ai-observer" "$INSTALL_DIR"

if [ -w "$INSTALL_DIR" ]; then
  (cd "$INSTALL_DIR" && npm ci --omit=dev)
else
  sudo sh -c "cd '$INSTALL_DIR' && npm ci --omit=dev"
fi

LAUNCHER="${BIN_DIR}/ai-observer"
LAUNCHER_CONTENT='#!/usr/bin/env bash
exec node "'"${INSTALL_DIR}"'"/dist/index.js" "$@"'

if [ -w "$BIN_DIR" ]; then
  printf "%s\n" "$LAUNCHER_CONTENT" > "$LAUNCHER"
  chmod +x "$LAUNCHER"
else
  printf "%s\n" "$LAUNCHER_CONTENT" | sudo tee "$LAUNCHER" >/dev/null
  sudo chmod +x "$LAUNCHER"
fi

rm -rf "$TMP_DIR"

echo ""
echo "AI Observer installed."
echo "Start with: ai-observer"
echo "OTLP endpoint: http://localhost:4318/v1/{traces,metrics,logs}"
echo "UI/API: http://localhost:8080"
