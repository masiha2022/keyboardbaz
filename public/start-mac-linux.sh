#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
URL="http://localhost:8080"
echo "Starting Kelidban offline server on $URL ..."
(sleep 1 && (open "$URL" >/dev/null 2>&1 || xdg-open "$URL" >/dev/null 2>&1 || true)) &
if command -v python3 >/dev/null 2>&1; then
  exec python3 -m http.server 8080
elif command -v python >/dev/null 2>&1; then
  exec python -m http.server 8080
elif command -v npx >/dev/null 2>&1; then
  exec npx --yes serve -l 8080 .
else
  echo "Please install Python 3 or Node.js to serve this offline folder."
  exit 1
fi
