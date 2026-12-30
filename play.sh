#!/bin/bash
# Brainblox: download and run on your own computer, with Q404 Spark, our own model.
# (Qwen or SmolLM2 instead: play-llm.sh)
set -e
DIR="$HOME/brainblox"
command -v node >/dev/null || { echo "Brainblox needs Node.js 20 or newer: https://nodejs.org"; exit 1; }
echo "Getting Brainblox and Q404 Spark..."
mkdir -p "$DIR"
curl -fsSL https://github.com/anontzi/brainblox/archive/refs/heads/main.tar.gz | tar -xz -C "$DIR" --strip-components=1
node "$DIR/serve.mjs" "$DIR/q404-spark.gguf"
