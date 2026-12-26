#!/bin/bash
# Both clips. scripts/with-server.sh scripts/clips.sh <folder>
for s in laptop phone; do node scripts/touch-clip.mjs $s "$1/touch-v5-$s.mp4"; done
