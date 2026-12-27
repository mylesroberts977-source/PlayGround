#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PORT="${PORT:-3000}"
: "${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR is required}"
[[ "$PORT" =~ ^[0-9]+$ ]] || { echo "PORT must be numeric: $PORT" >&2; exit 1; }
export PROJECT_DIR OPENCODE_WEB_DIR PORT

# Record elapsed time for each setup/build command.
run_timed() { /usr/bin/time -p "$@"; }
run_timed bash -c 'cd "$1"' _ "$PROJECT_DIR"
run_timed npm ci --no-audit --no-fund
run_timed mkdir -p "$PROJECT_DIR/dist" "$OPENCODE_WEB_DIR"
run_timed cp "$PROJECT_DIR/index.html" "$PROJECT_DIR/styles.css" "$PROJECT_DIR/game.js" "$PROJECT_DIR/dist/"
run_timed node -e 'const fs=require("node:fs"); const p=process.env.PROJECT_DIR; const out=process.env.OPENCODE_WEB_DIR; const directory=`${p}/dist`; fs.mkdirSync(out,{recursive:true}); fs.writeFileSync(`${out}/deployment-output.json`,JSON.stringify({project:p,directory},null,2)+"\n")'
# Supply a valid tiny ICO so browser favicon requests do not create false asset errors.
run_timed node -e 'const fs=require("node:fs"); const b=Buffer.alloc(70); b.writeUInt16LE(0,0); b.writeUInt16LE(1,2); b.writeUInt16LE(1,4); b[6]=1; b[7]=1; b.writeUInt16LE(1,10); b.writeUInt16LE(32,12); b.writeUInt32LE(48,14); b.writeUInt32LE(22,18); b.writeUInt32LE(40,22); b.writeInt32LE(1,26); b.writeInt32LE(2,30); b.writeUInt16LE(1,34); b.writeUInt16LE(32,36); b.writeUInt32LE(4,42); b.set([40,145,235,255],62); fs.writeFileSync(`${process.env.PROJECT_DIR}/dist/favicon.ico`,b)'
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$PROJECT_DIR/dist"
