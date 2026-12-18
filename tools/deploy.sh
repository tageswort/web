#!/bin/sh
# Copies the website into the live folder, or into the folder given as the first argument.
# It never deletes anything, and it leaves alone what is only made there: the sign-in
# address, the featured verses, and the dated reflections and intentions, which the
# recipes publish straight into the live folder.
set -eu
cd "$(dirname "$0")/.."
site="${1:-$HOME/Library/Application Support/Tageswort/site}"
[ -d "$site" ] || { echo "There is no folder $site" >&2; exit 1; }
rsync -a --exclude '/api/account.json' --exclude '/api/reflection*.json' \
  --exclude '/api/reflections/' --exclude '/api/intentions/' public/ "$site/"
# Add the files under api that the live site doesn't have yet.
mkdir -p "$site/api"
rsync -a --ignore-existing --exclude '/reflections/' --exclude '/intentions/' public/api/ "$site/api/"
