#!/usr/bin/env bash
# Builds the FlyBy Docker image and saves it as a tar file in dist/.
#
# Usage: tools/docker-image.sh [--hosted] [--tag NAME]
#   (default)   browser-only nginx image, same as `docker compose build`
#   --hosted    Node image with accounts and SQLite (target "hosted", VITE_HOSTED=true)
#   --tag NAME  image name:tag to build (default flyby:<git short sha>, or flyby-hosted:<sha>)
#
# The tar is `docker save` output, which is what Dockhand's Images > "Load from tar"
# (or `docker load -i dist/<file>.tar`) expects. It also carries <name>:latest, so a
# stack can reference e.g. `image: flyby:latest` without a registry.
#
# Note: `npm run build` empties dist/, so move the tar out before running a local build.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"

hosted=false
tag=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --hosted) hosted=true; shift ;;
    --tag) tag="${2:?--tag needs a value}"; shift 2 ;;
    -h|--help) sed -n '2,13p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $1" >&2; exit 2 ;;
  esac
done

rev="$(git rev-parse --short HEAD 2>/dev/null || echo dev)"
if [[ -n "$(git status --porcelain 2>/dev/null)" ]]; then
  rev="${rev}-dirty"
fi

build_args=()
if $hosted; then
  name="flyby-hosted"
  build_args+=(--target hosted --build-arg VITE_HOSTED=true)
else
  name="flyby"
fi
tag="${tag:-${name}:${rev}}"
latest="${tag%:*}:latest"
[[ "$tag" == *:* ]] || latest="${tag}:latest"

mkdir -p dist
out="dist/$(echo "$tag" | tr '/:' '__').tar"

echo "Building $tag ..."
tags=(-t "$tag")
saved=("$tag")
if [[ "$latest" != "$tag" ]]; then
  tags+=(-t "$latest")
  saved+=("$latest")
fi
docker build "${build_args[@]}" "${tags[@]}" .

echo "Saving ${saved[*]} to $out ..."
docker save -o "$out" "${saved[@]}"

echo "Done: $out ($(du -h "$out" | cut -f1))"
