#!/bin/bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
"$SCRIPT_DIR/scripts/ops/start-local-demo.sh"

echo
read -r -p "Press Enter to close this window..."
