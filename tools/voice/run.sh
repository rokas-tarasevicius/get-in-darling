#!/usr/bin/env bash
# npm run voice -- <command>. Sets itself up the first time (Apple silicon, uv and ffmpeg needed), then runs voice.py.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; mkdir -p "$here/../../data/work/voice"; work="$(cd "$here/../../data/work/voice" && pwd)"; py="$work/venv/bin/python"
for tool in uv ffmpeg; do command -v "$tool" >/dev/null || { echo "Install $tool first: brew install $tool"; exit 1; }; done
export PYTHONDONTWRITEBYTECODE=1
# The copy of requirements.txt is made last, so an install that was cut short, or a changed list, is put right next time.
if [ ! -x "$py" ] || ! cmp -s "$here/requirements.txt" "$work/venv/installed.txt"; then
  export UV_CACHE_DIR="$work/uv" UV_PYTHON_INSTALL_DIR="$work/python"  # nothing outside the checkout
  [ -x "$py" ] || uv venv -q --clear --python 3.12 "$work/venv"
  uv pip install -q --python "$py" -r "$here/requirements.txt"
  cp "$here/requirements.txt" "$work/venv/installed.txt"; rm -rf "$UV_CACHE_DIR"
fi
case "${1:-}" in lines|cast) "$py" "$here/setup.py" ;; esac  # only these need the models
exec "$py" "$here/voice.py" "$@"
