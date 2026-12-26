#!/bin/bash
# Runs browser tests against a server that is already up (BASE_URL) and prints only what matters. scripts/some.sh <playwright args>
export BASE_URL=${BASE_URL:-http://localhost:3166}
npx playwright test --output="$(mktemp -d)" "$@" 2>&1 | grep -E "✘|Error:|[0-9]+ (passed|failed|skipped)|Received|Expected" | sort | uniq -c | head -${LINES_MAX:-30}
