#!/usr/bin/env bash
# Runs the backend and frontend test suites with coverage and prints a
# combined summary. Used locally; the Phase 5 CI workflow will hook into
# the same outputs and publish to Codecov.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

echo "=== Backend (xUnit + Coverlet) ==="
rm -rf Kakeibo.Tests/TestResults
dotnet test Kakeibo.Tests --collect:"XPlat Code Coverage" --nologo | tail -3

python3 - <<'PY'
import glob, xml.etree.ElementTree as ET
f = sorted(glob.glob('Kakeibo.Tests/TestResults/*/coverage.cobertura.xml'))[-1]
root = ET.parse(f).getroot()
total = covered = 0
for cls in root.iter('class'):
    if 'Migrations' in cls.attrib['filename']:
        continue
    for line in cls.iter('line'):
        total += 1
        if int(line.attrib['hits']) > 0:
            covered += 1
pct = covered / total * 100 if total else 0
print(f'Backend line coverage (excluding EF migrations): {covered}/{total} = {pct:.1f}%')
PY

echo
echo "=== Frontend (Vitest) ==="
cd Kakeibo.Web
npm test --silent -- --coverage 2>/dev/null | tail -15 || true
