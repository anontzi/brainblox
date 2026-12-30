#!/bin/bash
# Brainblox with an open model instead of Q404 Spark, run by llama.cpp on your own computer.
#   Core (Qwen3.5-0.8B):   curl -fsSL https://brainblox.world/play-llm.sh | bash
#   Lite (SmolLM2-135M):   curl -fsSL https://brainblox.world/play-llm.sh | bash -s lite
set -e
DIR="$HOME/brainblox"
case "${1:-core}" in
  core) MODEL_URL="https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q4_K_M.gguf"; FILE=model.gguf; SIZE="533 MB" ;;
  lite) MODEL_URL="https://huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF/resolve/main/SmolLM2-135M-Instruct-Q4_K_M.gguf"; FILE=smollm2.gguf; SIZE="105 MB" ;;
  *) echo "Use: core or lite"; exit 1 ;;
esac
command -v node >/dev/null || { echo "Brainblox needs Node.js 20 or newer: https://nodejs.org"; exit 1; }
if ! command -v llama-server >/dev/null; then
  if command -v brew >/dev/null; then brew install llama.cpp; else echo "Chat needs llama.cpp: https://github.com/ggml-org/llama.cpp"; fi
fi
echo "Getting Brainblox..."
mkdir -p "$DIR"
curl -fsSL https://github.com/anontzi/brainblox/archive/refs/heads/main.tar.gz | tar -xz -C "$DIR" --strip-components=1
if [ ! -f "$DIR/$FILE" ]; then
  echo "Downloading the model ($SIZE, once)..."
  curl -fL --progress-bar -o "$DIR/$FILE.part" "$MODEL_URL"
  mv "$DIR/$FILE.part" "$DIR/$FILE"
fi
node "$DIR/serve.mjs" "$DIR/$FILE"
