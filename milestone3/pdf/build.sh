#!/usr/bin/env bash
# Builds the report PDF: report.md → HTML (pandoc, pdf/report.css) → PDF (headless Chrome, no header/footer).
# Usage: bash milestone3/pdf/build.sh [output.pdf]   (default: GROUP_7_MILESTONE_3_REPORT.pdf in the repo root)
# Needs: pandoc; Chrome (the one Markdown PDF downloaded, or set CHROME=...); network for Mermaid (jsdelivr).
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"               # milestone3/
OUT="$(realpath -m "${1:-$DIR/../GROUP_7_MILESTONE_3_REPORT.pdf}")"
CHROME="${CHROME:-$(ls -d "$HOME"/.vscode-server/data/User/globalStorage/yzane.markdown-pdf/chrome/*/chrome-linux64/chrome 2>/dev/null | tail -1)}"
[ -x "$CHROME" ] || { echo "Chrome not found; set CHROME=/path/to/chrome" >&2; exit 1; }

HTML="$DIR/.report-print.html"                       # next to fig/, so image paths resolve
trap 'rm -f "$HTML"' EXIT
pandoc "$DIR/report.md" -f markdown-implicit_figures -s \
  --css pdf/report.css -H "$DIR/pdf/mermaid.html" \
  --metadata pagetitle="Language Companion" -o "$HTML"
"$CHROME" --headless --no-sandbox --disable-gpu --no-pdf-header-footer \
  --allow-file-access-from-files --virtual-time-budget=20000 \
  --print-to-pdf="$OUT" "file://$HTML" 2>/dev/null
echo "PDF: $OUT"
