#!/bin/sh
# What Google Play is given: android/store.sh v1.0.0 1        its name, and a number that has to grow each time
# It is the same game with a shop (src/game/shop.js): free until the dead knight, then bought once. Nobody is met earlier than he should be (VEIL_EARLY is empty).
# Needs what build.sh needs. VEIL_ID: what it is called on Google Play, which can never change once it has been published. VEIL_KEY, VEIL_WORD: the key of the one who sends it, never the one of build.sh. Google signs what the phones receive with a key of its own.
set -e
cd "$(dirname "$0")/.."
export VEIL_STORE=1 VEIL_EARLY= VEIL_VERSION="${1:?version}" VEIL_CODE="${2:?code}"
VEIL_SAME="$(node tools/twin.mjs)"; export VEIL_SAME
npm run build
cd android && gradle --no-daemon bundleStoreRelease && ls -l app/build/outputs/bundle/storeRelease/*.aab
