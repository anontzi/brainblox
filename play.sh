#!/bin/bash
# Brainblox: download, set up and run on your own computer. Pick the brain:
#   curl -fsSL https://brainblox.world/play.sh | bash            Core, Qwen3.5-0.8B (533 MB download, about 1 GB of memory)
#   curl -fsSL https://brainblox.world/play.sh | bash -s lite    Lite, SmolLM2-135M (105 MB download, little memory)
#   curl -fsSL https://brainblox.world/play.sh | bash -s q404    Q404, our own model (comes with the game, lightest)
# Every version has the CHECK terminal in the bunker (Lean and Rust checks of a GitHub repo).
set -e
DIR="$HOME/brainblox"
BRAIN="${1:-core}"
case "$BRAIN" in
  core) FILE="model.gguf"; URL="https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q4_K_M.gguf"; MB=533; SHA="" ;;
  lite) FILE="model-lite.gguf"; URL="https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf"; MB=105
        SHA="2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d" ;;
  q404) FILE="q404.bin" ;;
  *) echo "Pick a brain: core, lite or q404 (for example: curl -fsSL https://brainblox.world/play.sh | bash -s lite)"; exit 1 ;;
esac
command -v node >/dev/null || { echo "Brainblox needs Node.js 20 or newer: https://nodejs.org"; exit 1; }
if [ "$BRAIN" != "q404" ] && ! command -v llama-server >/dev/null; then
  if command -v brew >/dev/null; then brew install llama.cpp; else echo "Chat needs llama.cpp: https://github.com/ggml-org/llama.cpp"; fi
fi
echo "Getting Brainblox..."
mkdir -p "$DIR"
curl -fsSL https://github.com/anontzi/brainblox/archive/refs/heads/main.tar.gz | tar -xz -C "$DIR" --strip-components=1
if [ "$BRAIN" != "q404" ] && [ ! -f "$DIR/$FILE" ]; then
  echo "Downloading the model ($MB MB, once)..."
  curl -fL --progress-bar -o "$DIR/$FILE.part" "$URL"
  mv "$DIR/$FILE.part" "$DIR/$FILE"
fi
if [ -n "$SHA" ]; then
  GOT=$( (shasum -a 256 "$DIR/$FILE" 2>/dev/null || sha256sum "$DIR/$FILE") | cut -d' ' -f1)
  [ "$GOT" = "$SHA" ] || echo "Note: this file is not the one stored on chain, so blocks will not link to their transactions."
fi
node "$DIR/serve.mjs" "$DIR/$FILE"
