#!/bin/sh
# The application, from what is here: android/build.sh v0.300 300        its name, and a number that has to grow each time or a phone refuses the update
# Needs ANDROID_HOME, gradle and java 17 or later. VEIL_KEY, VEIL_WORD: the key that signs it and its word, kept outside of this repository. Without them the application is not signed. An application signed with another key cannot replace this one: he would have to remove it, and would lose what he has done.
# VEIL_EARLY: whoever is met in the first life (src/data/seldom.js). Gabriel, unless it says something else; VEIL_EARLY= is nobody.
set -e
cd "$(dirname "$0")/.."
export VEIL_APP=1 VEIL_EARLY="${VEIL_EARLY-gabriel}" VEIL_VERSION="${1:?version}" VEIL_CODE="${2:?code}"
npm run build
cd android && gradle --no-daemon assembleCousinRelease && ls -l app/build/outputs/apk/cousin/release/*.apk
