#!/bin/zsh
set -eu
cd "${0:A:h}"
open -a 'Google Chrome' "$PWD/Lab.html" || open "$PWD/Lab.html"
