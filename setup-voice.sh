#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -x .decision-env/bin/python ]; then
  python3.11 -m venv .decision-env
fi
.decision-env/bin/python -m pip install --only-binary=:all: pywhispercpp==1.5.1
mkdir -p .decision-model
cd .decision-model
file=ggml-base.en-q5_1.bin
expected=4baf70dd0d7c4247ba2b81fafd9c01005ac77c2f9ef064e00dcf195d0e2fdd2f
if [ ! -f "$file" ];then
  curl --fail --location --retry 2 "https://huggingface.co/ggerganov/whisper.cpp/resolve/main/$file" -o "$file.part"
  echo "$expected  $file.part" | shasum -a 256 -c -
  mv "$file.part" "$file"
fi
echo "$expected  $file" | shasum -a 256 -c -
