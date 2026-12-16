#!/bin/zsh
set -euo pipefail
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
export PYTHON="$PWD/.decision-env/bin/python"
if [[ ! -x "$PYTHON" || ! -f "$PWD/.decision-model/jevos-v4-q4_k_m.gguf" ]]; then
  echo "Run bash setup-jevos.sh from this folder first. For the offline demo, open Lab.html."
  exit 1
fi
echo "Local JevOS • 15 minute session • Control-C stops the server."
node guard.js serve-jevos "$PWD/.decision-model" | while IFS= read -r line; do
  if [[ "$line" == http://127.0.0.1:*/session/*/lab ]]; then
    open -a 'Google Chrome' "$line" || open "$line"
  fi
done
