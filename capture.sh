#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${CAPTURE_URL:?CAPTURE_URL is required}"
: "${CAPTURE_DIR:?CAPTURE_DIR is required}"
: "${RUNTIME_DIR:?RUNTIME_DIR is required}"
[[ "$CAPTURE_URL" == http://* || "$CAPTURE_URL" == https://* ]] || { echo "CAPTURE_URL must be an absolute HTTP(S) URL" >&2; exit 1; }

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"
# The runtime capture driver opens CAPTURE_URL exactly, waits for the visible canvas
# and loaded fonts, captures both viewport sizes, and closes its own browser in finally.
export CAPTURE_READY_SELECTOR='#world'
export CAPTURE_STRICT=1
/usr/bin/time -p node "$RUNTIME_DIR/scripts/default-capture.mjs"
