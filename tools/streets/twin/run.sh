#!/usr/bin/env bash
set -euo pipefail
# BLAS and OpenCV should never multiply the number of workers in the photo pool.
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
export TWIN_DIR="${TWIN_DIR:-${STREETS:-data/work}/twin}"
python="${PYTHON:-python3}"
if [[ -z "${PYTHON:-}" && -x .venv/bin/python ]]; then python=.venv/bin/python; fi
exec "$python" tools/streets/twin/run.py "$@"
