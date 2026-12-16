#!/bin/bash
# Local dependencies and public weights only. No hosted inference.
set -euo pipefail
cd "$(dirname "$0")"
test "$(uname -sm)" = 'Darwin arm64' || { echo 'Requires Apple Silicon macOS'; exit 1; }
python3.11 -m venv .decision-env
.decision-env/bin/python -m pip install --only-binary=:all: 'https://github.com/abetlen/llama-cpp-python/releases/download/v0.3.38-metal/llama_cpp_python-0.3.38-py3-none-macosx_11_0_arm64.whl'
mkdir -p .decision-model
cd .decision-model
file=jevos-v4-q4_k_m.gguf
expected=6303272b640dfd97f37b2a204ead7915cc799b09de18a6a9d1c7659c94ce53a0
if [ ! -f "$file" ]; then
  curl --fail --location --retry 2 "https://huggingface.co/feder-cr/jev/resolve/95575aec49b6e90a30c94fef3d59b315dd060780/$file" -o "$file.part"
  echo "$expected  $file.part" | shasum -a 256 -c -
  mv "$file.part" "$file"
fi
echo "$expected  $file" | shasum -a 256 -c -
