#!/bin/sh
# Downloads the open Bible translations and builds public/bible, numbered as the lectionary
# numbers the readings. Run it before a release that should include the texts.
set -eu
cd "$(dirname "$0")/.."
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Every source has a checksum, so a text that changed at its origin is noticed and read
# before it is published. After a review, put the new checksum here.
download() { # file, checksum, address
  curl -fsSL -o "$work/$1" "$3"
  actual="$(shasum -a 256 "$work/$1" | cut -d ' ' -f 1)"
  if [ "$actual" != "$2" ]; then
    echo "$3 has changed: its checksum is $actual, expected $2" >&2
    exit 1
  fi
}
versification=https://raw.githubusercontent.com/Copenhagen-Alliance/versification-specification/519af776ab65d89a51e37f750779250f940459ef/versification-mappings/standard-mappings
bibles=https://bible.helloao.org/api
jobs=""
download eng.json 5162023f8e0604fce96a49d7fb8cea73ef699928846d10d62210bd4882e81338 "$versification/eng.json" & jobs="$jobs $!"
download vul.json e09ea002e89aa86cdfbdd4cb69b1ff2c75070801e0648c37aef580d4fc8d06a0 "$versification/vul.json" & jobs="$jobs $!"
download eng_webc.json 8d0e49c26c95d4bfee5ffa78b291d7a8e16951ba578e74227de0030e4638824a "$bibles/eng_webc/complete.json" & jobs="$jobs $!"
download eng_dra.json 730f30f09509ad6a272b9553dadd1f3b20ec7c70c60a533d934ae49173fb6035 "$bibles/eng_dra/complete.json" & jobs="$jobs $!"
download lat_clv.json 3726d858cb0910fcf1a22c9cc2c2a7fc3050c67669df3e169eff0d81a3516c32 "$bibles/lat_clv/complete.json" & jobs="$jobs $!"
failed=0
for job in $jobs; do wait "$job" || failed=1; done
[ "$failed" = 0 ] || exit 1

# The file, its versification, and the folder it gets here.
build() { node tools/bible-texts.mjs "$work/$1.json" "$work" "$2" "$3" public/bible "${4:-}"; }
# The daily verse comes from this edition, so the home page needs its numbering, too.
build eng_webc eng web-catholic public/data/numbering-web-catholic.json
build eng_dra vul douay-rheims
build lat_clv vul vulgate
