#!/bin/bash
# Serves out/ on port 3166 for as long as one command runs, then stops that server. scripts/with-server.sh <command...>
PORT=3166 node scripts/start.mjs >/dev/null 2>&1 & for i in $(seq 40); do curl -sf -o /dev/null localhost:3166 && break; sleep .25; done
BASE_URL=http://localhost:3166 "$@"; code=$?; lsof -ti tcp:3166 -sTCP:LISTEN | xargs kill; exit $code
