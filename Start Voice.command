#!/bin/zsh
set -euo pipefail
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export PYTHON="$PWD/.decision-env/bin/python"
if [[ ! -x "$PYTHON" || ! -f .decision-model/ggml-base.en-q5_1.bin ]]; then
 echo "Run bash setup-voice.sh in this directory first."
 exit 1
fi
echo "Whisper on this Mac. Press Control-C to disconnect."
node guard.js serve-whisper .decision-model | while IFS= read -r line;do
 if [[ "$line" == http://127.0.0.1:*/session/*/lab ]];then
  open -a 'Google Chrome' "$line" || open "$line"
 fi
done
