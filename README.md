# Brainblox

A voxel world built from the first 10 MB of a GGUF model file. One block is one byte.
Everything runs on your computer. Nothing is stored on a blockchain yet.

## Play online
https://anontzi.github.io/brainblox/ reads the first 10 MB of the public Qwen3.5-0.8B file from Hugging Face. Free-form chat only works when you run it yourself.

## Run
    brew install llama.cpp          # once, for chat
    node serve.mjs /path/to/model.gguf

Get a model, for example `Qwen3.5-0.8B-Q4_K_M.gguf` from https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF, then open http://localhost:8000. Needs Node 18 or newer.

## Controls
WASD move, hold Shift to run, Space to jump, V first or third person, C choose character (Toly, Mert, Alon, Cat, Dog), Space twice to fly or walk, Space up, Shift down, mouse look, T chat, R start repair, E fix a red block (press 1, 2 or 3), X quit repair.

## Chat
Questions about who made the game are answered by fixed lines (`FIXED` in `answers.js`). Everything else goes to the local model, which can be wrong or out of date.

## Character
The character turns to face the way it moves. It speeds up and slows down smoothly, walks and runs with bent knees and elbows, leans into turns, crouches on landing, and flies stretched out. You start on foot in third person.

## Notes
- The first 10 MB of a GGUF file is mostly header and tokenizer, not weights.
- "Matches loaded file" compares with the bytes read at startup, not with a chain.
- Repair mode changes a copy in memory only. The model file is never written.
- To show transaction hashes later, put the upload `manifest.json` in this folder.
- The VT323 pixel font is included under the OFL (vendor/VT323-LICENSE).
- three.js is included under the MIT license (vendor/THREE-LICENSE).

## Upload the model to Solana Edgenet (optional)

    node upload.mjs path/to/model.gguf

Sends the whole file in pieces of 7,936 bytes, one v1 transaction each, labelled `brainblox.sol`, using a throwaway test key and free faucet SOL.
It tests one piece first, can be stopped and run again to resume, and saves every transaction signature. Edgenet is a temporary test cluster: the data is not permanent.
