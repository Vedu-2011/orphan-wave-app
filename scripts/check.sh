#!/bin/bash
# Builds, then runs one browser test file on the three sizes at the same time. BASE_URL is a server of out/. scripts/check.sh <spec> [playwright args]
export BASE_URL=${BASE_URL:-http://localhost:3166}; f=$1; shift; npx tsc --noEmit || exit 1; npx eslint src e2e tests || exit 1; npm run build 2>&1 | grep -iE "error|failed" && exit 1
d=$(mktemp -d); for size in phone laptop wide; do npx playwright test "$f" --project=$size --workers=${WORKERS:-1} --output=test-results/$size "$@" > "$d/$size" 2>&1 & done; wait
grep -hE "✘|[0-9]+ (passed|failed|skipped|flaky)|Error:|Received|Expected|^ +> " "$d"/*
