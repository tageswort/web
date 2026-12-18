#!/bin/sh
# Downloads the open Bible translations and builds public/bible, numbered as the lectionary
# numbers the readings. Run it before a release that should include the texts.
set -eu
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
versification=https://raw.githubusercontent.com/Copenhagen-Alliance/versification-specification/master/versification-mappings/standard-mappings
for scheme in eng vul; do curl -fsSL -o "$work/$scheme.json" "$versification/$scheme.json"; done
# edition on bible.helloao.org, its versification, and the folder it gets here
for line in "eng_webc eng web-catholic" "eng_dra vul douay-rheims" "lat_clv vul vulgate"; do
  set -- $line
  curl -fsSL -o "$work/$1.json" "https://bible.helloao.org/api/$1/complete.json"
  node tools/bible-texts.mjs "$work/$1.json" "$work" "$2" "$3" public/bible
done
