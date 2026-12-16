#!/bin/zsh
set -euo pipefail
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -d node_modules/qrcode-generator ]]; then
  npm ci --ignore-scripts --no-audit --no-fund
fi
echo "Use a trusted private Wi-Fi network. The temporary HTTP link shares only Slipstream."
node phone.js
