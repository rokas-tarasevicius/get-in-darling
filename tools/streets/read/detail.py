"""Measurements of depth, lettering and street furniture from the audit question."""
import re

import numpy as np

from pixels import colour


def true_y(meta, x, y, setback):
    """Perspective correction along a sightline. Positive setback is behind the facade plane."""
    cameras = [p for p in meta["pictures"] if p.get("pixels",True) and p.get("h") and (p.get("depth") or p.get("distance", 0)) > 0]
    if not cameras:
        return None
    cam = min(cameras, key=lambda p: abs(p.get("x", x)-x))
    d, eye = cam.get("depth") or cam["distance"], cam["h"]
    if d+setback <= 0:
        return None
    return round(eye + (y-eye) * (d+setback) / d, 2)


def ink(photo, rect):
    pixels = photo.ground[photo.box(*rect, ground=True)].reshape(-1, 3)
    if len(pixels) < 40:
        return None
    # A tight ink box still contains holes, inter-letter space and paper.
    dif = np.abs(pixels-np.median(pixels, axis=0)).max(axis=1)
    return colour(pixels[dif >= max(30, np.percentile(dif, 80))], photo.gain)


def lettering(photo, source, unit):
    if source.get("outside"):
        unit["outside"] = list(dict.fromkeys(source["outside"]))
    for item in source.get("words", []):
        l, r, b, t = item["left"], item["right"], item["bottom"], item["top"]
        text = item["text"].strip()
        if not (unit["x0"] <= l < r <= unit["x1"] and 0 < b < t <= 6 and text):
            continue
        if re.search(r"(?:https?://|@|\d[ ()-]*\d(?:[ ()-]*\d){6,}|[\x00-\x1f])", text, re.I):
            continue
        if c := ink(photo, (l, b, r, t)):
            sign = dict(text=text, x0=l, x1=r, y0=b, y1=t, colour=c)
            sign.update({k: item[k] for k in ("face", "kind") if item[k]})
            unit.get(item["on"], unit).setdefault("signs", []).append(sign)


def enrich(meta, photo, h, home):
    l, r, top = home["x0"], home["x1"], home["top"]
    for band in home.get("bands", []):
        out = band.get("out")
        if out and 0 < out <= 2:
            y = true_y(meta, (l+r)/2, band["y"], -out)
            if y is not None and y > 0:
                band["y"] = y
        else:
            band.pop("out", None)
    for item in h.get("roofFeatures", []):
        x, w, z = item["x"], item["w"], item["setback"]
        if not (l <= x <= r and 0 <= z <= 12 and "roof" in home):
            continue
        y = true_y(meta, x, item["top"], z)
        if y is None or y < top or y > top + 20:
            continue
        roof = home["roof"]
        if item["kind"] == "ridge":
            roof["ridge"] = y
        elif 0 < w <= r-l:
            if item["kind"] == "chimney":
                roof.setdefault("chimneys", []).append(dict(x=x, w=w, top=y))
            else:
                bottom = true_y(meta, x, item["bottom"], z)
                if bottom is not None and top <= bottom < y:
                    roof.setdefault("dormers", []).append(dict(x=x, w=w, y0=bottom, y1=y))
    for item in h.get("uprights", []):
        if l <= item["x"] <= r and 0 < item["w"] <= r-l and 0 <= item["y0"] < item["y1"] <= top:
            home.setdefault("uprights", []).append(item.copy())
    for item in h.get("things", []):
        x, y, w, height = item["x"], item["y"], item["w"], item["h"]
        if not (l <= x <= r and 0 <= y <= top and 0 < w <= 15 and 0 < height <= 15):
            continue
        obj = {k: item[k] for k in ("x", "y", "w", "h", "kind")}
        if item["out"] and 0 < item["out"] <= 6:
            obj["out"] = item["out"]
            if item["kind"]=="canopy":
                corrected = true_y(meta,x,y,-item["out"])
                if corrected is not None and 0<corrected<top:
                    obj["y"]=corrected
        if item["text"] and item["kind"] in ("banner", "blade", "street-plate") and not re.search(r"[@\d]", item["text"]):
            obj["text"] = item["text"]
        if c := photo.sample(x-w/2, y, x+w/2, y+height):
            obj["colour"] = c
        home.setdefault("things", []).append(obj)


def swatch(photo, point, l, r, b, t, ground=False):
    if point and len(point)==2:
        x,y=point
        if l<=x<=r and b<=y<=t:
            return photo.sample(x-.045,y-.045,x+.045,y+.045,ground=ground)


def trim(photo, windows, floor, left, right, bottom, top):
    for group in floor.get("surrounds", []):
        paint = swatch(photo,group["patch"],left,right,bottom,top)
        for x in group["centres"]:
            if not windows:
                continue
            w = min(windows,key=lambda a:abs(a["x"]-x))
            if abs(x-w["x"]) > min(.4,w["w"]*.45):
                continue
            around = dict(kind=group["kind"])
            if paint:
                around["colour"] = paint
            w["around"] = around
            if group["arch"]:
                w["head"] = group["arch"]
            if len(group["panes"])==2 and all(0<k<=50 for k in group["panes"]):
                w["panes"]=group["panes"]


def shade_detail(meta, photo, a, shade):
    # y on the wall is already the attachment height. The bottom of the valance is projected.
    left,right = shade["x0"],shade["x1"]
    if "valance" in a:
        y = true_y(meta,(left+right)/2,a["valance"],-a["out"])
        edge = a.get("edge") or 0
        if y is not None and 1.5 < y < shade["y"] and 0<=edge<=.8:
            drop = round(shade["y"]-y-edge,2)
            if 0<=drop<=3:
                shade["drop"]=drop
                if edge:
                    shade["edge"]=edge
        if c:=swatch(photo,a.get("stripe"),left,right,a["valance"],shade["y"],True):
            shade["stripe"]=c
