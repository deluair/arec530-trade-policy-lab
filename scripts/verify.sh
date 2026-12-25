#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "==> [1/4] JavaScript syntax & cleanliness checks"
node --check src/model.js
for f in tests/*.test.js; do
  node --check "$f"
done

node -e '
const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync("index.html", "utf8");
const m = html.match(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/);
if (!m) { console.error("Missing inline script in index.html"); process.exit(1); }
new vm.Script(m[1], { filename: "index.html#inline" });

for (const file of ["src/model.js", "index.html"]) {
  const txt = fs.readFileSync(file, "utf8");
  if (/\bconsole\.log\s*\(/.test(txt) || /\bdebugger\b/.test(txt)) {
    console.error(`Debug statement found in ${file}`);
    process.exit(1);
  }
  if (/\b(TODO|FIXME|XXX)\b/.test(txt)) {
    console.error(`Unresolved TODO/FIXME marker found in ${file}`);
    process.exit(1);
  }
}
console.log("Syntax and cleanliness checks passed.");
'

echo "==> [2/4] Automated unit & DOM integration test suite"
node --test tests/*.test.js

echo "==> [3/4] Relative link & asset integrity check"
node -e '
const fs = require("node:fs");
const path = require("node:path");
const md = fs.readFileSync("README.md", "utf8");
const links = [...md.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map(m => m[1]);
const missing = [];
for (const href of links) {
  if (/^(https?:|mailto:|#)/.test(href)) continue;
  const clean = href.split("#")[0];
  if (!clean) continue;
  if (!fs.existsSync(path.resolve(clean))) missing.push(href);
}
if (missing.length) {
  console.error("Broken relative README links:", missing);
  process.exit(1);
}
console.log("Relative link check passed.");
'

echo "==> [4/4] Privacy, path-leak, secret, and hosted-CI guard scan"
if [ -d ".github/workflows" ]; then
  echo "ERROR: .github/workflows detected; local CI only (no hosted GitHub Actions)."
  exit 1
fi

LEAK_FOUND=0
check_pattern() {
  local label="$1"
  local pattern="$2"
  local hits
  hits="$(grep -rnE --exclude-dir=.git "$pattern" . || true)"
  if [ -n "$hits" ]; then
    echo "ERROR: $label detected:"
    echo "$hits"
    LEAK_FOUND=1
  fi
}

check_pattern "macOS absolute user path" "/[U]sers/"
check_pattern "Linux absolute home path" "/[h]ome/[a-zA-Z0-9._-]+/"
check_pattern "personal Gmail address" "@[g]mail\.com"
check_pattern "hardcoded secret or token" "([g]hp_[A-Za-z0-9]{20,}|github_[p]at_[A-Za-z0-9_]{20,}|A[K]IA[0-9A-Z]{16}|BEGIN [A-Z ]*PRIVATE [K]EY)"

if [ "$LEAK_FOUND" -ne 0 ]; then
  exit 1
fi

echo "ALL CHECKS PASSED."
