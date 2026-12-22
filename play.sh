#!/bin/bash
# Brainblox: download, set up and run on your own computer.
set -e
DIR="$HOME/brainblox"
MODEL_URL="https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q4_K_M.gguf"
command -v node >/dev/null || { echo "Brainblox needs Node.js 20 or newer: https://nodejs.org"; exit 1; }
if ! command -v llama-server >/dev/null; then
  if command -v brew >/dev/null; then brew install llama.cpp; else echo "Chat needs llama.cpp: https://github.com/ggml-org/llama.cpp"; fi
fi
echo "Getting Brainblox..."
mkdir -p "$DIR"
curl -fsSL https://github.com/anontzi/brainblox/archive/refs/heads/main.tar.gz | tar -xz -C "$DIR" --strip-components=1
if [ ! -f "$DIR/model.gguf" ]; then
  echo "Downloading the model (533 MB, once)..."
  curl -fL --progress-bar -o "$DIR/model.gguf.part" "$MODEL_URL"
  mv "$DIR/model.gguf.part" "$DIR/model.gguf"
fi
node "$DIR/serve.mjs" "$DIR/model.gguf"
