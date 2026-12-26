#!/bin/bash
# Puts numbered photos of one kind side by side. scripts/strip.sh <dir> <prefix> <columns>
cd "$1" || exit 1; f=("$2"-[0-9]*.png); n=${#f[@]}; i=(); for x in "${f[@]}"; do i+=(-i "$x"); done
l=""; for ((k=0;k<n;k++)); do c=$((k % $3)); r=$((k / $3)); X=0; Y=0; for ((j=0;j<c;j++)); do X="$X+w0"; done; for ((j=0;j<r;j++)); do Y="$Y+h0"; done; l+="${l:+|}$X"_"$Y"; done
s=""; for ((k=0;k<n;k++)); do s+="[$k]"; done
ffmpeg -nostdin -y -v error "${i[@]}" -filter_complex "${s}xstack=inputs=$n:layout=$l" "$2-strip.png"
