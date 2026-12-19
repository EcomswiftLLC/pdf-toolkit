#!/bin/sh
# Builds the logo kit ZIP for every luxury template (two brands) with logo-kit-check.mjs and prints one line each. Not shipped.
#   LOGO_PORT=8794 sh studio-test/luxury-kit-all.sh
cd "$(dirname "$0")/.."
ids=$(grep -ho "^lux('[a-z-]*'" js/kits/studio/templates-logo-luxury.js js/kits/studio/templates-logo-luxury-b.js | sed "s/lux('//;s/'//")
for id in $ids; do for b in lumen long; do
  r=$(node studio-test/logo-kit-check.mjs $id $b 2>&1 | grep -E "KIT CHECK|FAIL" | head -3 | tr '\n' ' ')
  echo "$id $b: $r"
done; done
