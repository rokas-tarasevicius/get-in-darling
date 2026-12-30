#!/usr/bin/env bash
# Builds the boats, ships and piers:  tools/assets/river/make.sh [name …]     BL_DRAFT=1 leaves out the soot, BL_OUT=dir puts them elsewhere.
# then packs them for the game: tools/river/pack.ts
cd "$(dirname "$0")"; "${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" -b --factory-startup -noaudio -t 4 --python-exit-code 1 --python-expr "
import sys; sys.dont_write_bytecode = True; sys.path.insert(0, '$(pwd)')
import boatkit, importlib, os
for m in ('movers', 'ships', 'piers'):
    if os.path.exists(m + '.py'): importlib.import_module(m)
boatkit.build('$*'.split())" 2>&1 | grep -vE '^\s*$|^Blender|^Color management|^Read prefs|^Fra:|^Info: Baking'
[ -n "${BL_OUT:-}" ] || node ../../run.mjs tools/river/pack.ts "$@"
