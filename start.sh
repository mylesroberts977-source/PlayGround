#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PORT

/usr/bin/time -p cd "$PROJECT_DIR"
/usr/bin/time -p npm ci --no-audit --no-fund
/usr/bin/time -p mkdir -p "$PROJECT_DIR/dist"
/usr/bin/time -p cp "$PROJECT_DIR/index.html" "$PROJECT_DIR/styles.css" "$PROJECT_DIR/game.js" "$PROJECT_DIR/dist/"
/usr/bin/time -p node -e 'const fs=require("node:fs"); const p=process.env.PROJECT_DIR; const out=process.env.OPENCODE_WEB_DIR; if(!p||!out) throw Error("PROJECT_DIR and OPENCODE_WEB_DIR are required"); const directory=`${p}/dist`; fs.mkdirSync(out,{recursive:true}); fs.writeFileSync(`${out}/deployment-output.json`,JSON.stringify({project:p,directory},null,2)+"\n")' PROJECT_DIR="$PROJECT_DIR" OPENCODE_WEB_DIR="${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR is required}"
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$PROJECT_DIR/dist"
