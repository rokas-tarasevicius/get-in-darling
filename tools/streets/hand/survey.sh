#!/usr/bin/env bash
# Runs the surveyor's bench with a Python that has what it needs. See docs/SURVEY.md.
set -euo pipefail; cd "$(dirname "$0")/../../.."
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
# Does the drawing lie on the photographs? Needs OpenCV and the streets folder.
if [ "${1:-}" = fit ]; then shift; for p in "${PYTHON:-}" .venv/bin/python python3; do if [ -n "$p" ] && "$p" -c 'import cv2, numpy, PIL' 2>/dev/null; then exec "$p" tools/streets/skins/fit.py "$@"; fi; done; echo 'fit wants a Python with OpenCV. Set PYTHON to one that has it.'; exit 1; fi
for p in "${PYTHON:-}" .venv/bin/python python3; do if [ -n "$p" ] && "$p" -c 'import numpy, scipy, PIL, pyproj' 2>/dev/null; then exec "$p" tools/streets/hand/survey.py "$@"; fi; done
exec uv run -q --no-project --with numpy --with scipy --with pillow --with pyproj python tools/streets/hand/survey.py "$@"
