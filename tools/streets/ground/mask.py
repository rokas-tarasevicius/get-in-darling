"""Use the photo team's local detector before flattening a lower panorama."""
import json
from pathlib import Path
import sys

import cv2
import numpy as np

from source import ROOT, WORK

# This is a separate process so the camera readers of `photos` and `ground` cannot shadow each other.
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "photos"))
from foreground import boxes, model

cv2.setNumThreads(1)
CAMERAS = WORK / "cc-by-sa/cameras"
MASKS = WORK / "cc-by-sa/masks"


def mask(frame, weights):
    h, w = frame.shape[:2]
    result = np.zeros((h,w), dtype=np.uint8)
    width = round(w*.33)
    # Four overlapping 119 degree crops. Wrap across the back seam.
    for start in range(-width//2, w-width//2, w//4):
        columns = np.arange(start, start+width) % w
        sample = np.ascontiguousarray(frame[:, columns])
        for x, y, a, b, cls in boxes(sample, weights):
            # Wheels and feet are slightly below the detector's box.
            result[y:min(h, b+max(4, (b-y)//18)), columns[x:a]] = 255
    return result


def run(ids):
    if not (ROOT / "photos/models/yolox_nano.onnx").is_file():
        print("No local detector, using multi-view agreement only")
        return
    weights = model(ROOT)
    MASKS.mkdir(parents=True, exist_ok=True)
    count = masked = total = 0
    for uid in ids:
        name = MASKS / (uid+".png")
        file = CAMERAS / (uid+".jpg")
        if not file.is_file() or name.exists() and name.stat().st_mtime_ns >= file.stat().st_mtime_ns:
            continue
        frame = cv2.imread(str(file))
        if frame is None:
            continue
        data = mask(frame, weights)
        tmp = name.with_suffix(".tmp.png")
        if not cv2.imwrite(str(tmp), data):
            raise RuntimeError("Could not save obstruction mask")
        tmp.replace(name)
        total += data.size
        masked += cv2.countNonZero(data)
        count += 1
    if count:
        print(count, "new obstruction masks,", round(100*masked/total, 1), "percent covered", flush=True)


if __name__ == "__main__":
    run(json.load(sys.stdin))
