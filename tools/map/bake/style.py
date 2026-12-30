"""What a building looks like, decided from its tags, age, height, footprint and where it stands."""
from __future__ import annotations
import json
import re
from pathlib import Path
from .osm import num

# Rough centre of each neighbourhood (easting, northing) and what most of it is made of: (terrace style, bigger-building style).
HOODS = [
    ("Soho", 529550, 181000, "georgian-brick", "portland-commercial"), ("Chinatown", 529860, 180780, "georgian-brick", "victorian-brick"), ("Mayfair", 528750, 180500, "georgian-brick", "mansion-block"),
    ("Mount Street", 528500, 180320, "mansion-block", "mansion-block"), ("St James's", 529400, 180250, "portland-commercial", "portland-commercial"), ("Regent Street", 529230, 180850, "edwardian-baroque", "edwardian-baroque"),
    ("Oxford Street", 528700, 181150, "portland-commercial", "portland-commercial"), ("Marylebone", 528350, 181650, "georgian-brick", "mansion-block"), ("Fitzrovia", 529300, 181700, "georgian-brick", "victorian-brick"),
    ("Bloomsbury", 530200, 181850, "georgian-brick", "interwar-stone"), ("Covent Garden", 530350, 180900, "victorian-brick", "victorian-brick"), ("Strand", 530600, 180750, "portland-commercial", "portland-commercial"),
    ("Holborn", 530900, 181550, "georgian-brick", "portland-commercial"), ("Whitehall", 530150, 179950, "portland-commercial", "portland-commercial"), ("Westminster", 529800, 179250, "georgian-brick", "mansion-block"),
    ("Victoria", 529050, 179100, "mansion-block", "postwar-office"), ("Pimlico", 529200, 178350, "victorian-stucco", "victorian-stucco"), ("Belgravia", 528200, 179200, "georgian-stucco", "georgian-stucco"),
    ("Knightsbridge", 527700, 179500, "mansion-block", "mansion-block"), ("Chelsea", 527500, 178300, "victorian-brick", "mansion-block"), ("South Kensington", 526800, 178800, "victorian-stucco", "victorian-stucco"),
    ("Kensington", 525700, 179500, "victorian-stucco", "mansion-block"), ("Earl's Court", 525600, 178500, "victorian-stucco", "mansion-block"), ("Notting Hill", 525400, 180500, "victorian-stucco", "victorian-stucco"),
    ("Bayswater", 526300, 180900, "victorian-stucco", "victorian-stucco"), ("Paddington", 526800, 181300, "victorian-stucco", "modern-glass"), ("Edgware Road", 527300, 181500, "victorian-brick", "mansion-block"),
    ("Regent's Park", 528600, 182300, "georgian-stucco", "georgian-stucco"), ("Euston", 529500, 182500, "georgian-brick", "postwar-office"), ("King's Cross", 530250, 183050, "victorian-brick", "modern-brick"),
    ("Angel", 531400, 183200, "georgian-brick", "victorian-brick"), ("Clerkenwell", 531400, 182100, "warehouse", "warehouse"), ("Farringdon", 531700, 181700, "warehouse", "modern-glass"),
    ("City west", 531900, 181200, "portland-commercial", "postwar-office"), ("Bank", 532700, 181150, "portland-commercial", "portland-commercial"), ("City east", 533250, 181250, "postwar-office", "modern-glass"),
    ("Barbican", 532350, 181800, "postwar-concrete", "postwar-concrete"), ("Old Street", 532700, 182400, "warehouse", "modern-glass"), ("Shoreditch", 533300, 182300, "warehouse", "warehouse"),
    ("Spitalfields", 533700, 181800, "georgian-brick", "modern-glass"), ("Aldgate", 533800, 181150, "victorian-brick", "modern-glass"), ("Tower", 533600, 180600, "victorian-brick", "postwar-office"),
    ("London Bridge", 532800, 180150, "warehouse", "modern-glass"), ("Shad Thames", 533700, 179900, "warehouse", "warehouse"), ("Borough", 532400, 179700, "victorian-brick", "estate-brick"),
    ("Bankside", 531900, 180200, "warehouse", "modern-glass"), ("Southwark", 531600, 179800, "victorian-brick", "modern-glass"), ("Waterloo", 531100, 179800, "georgian-brick", "postwar-office"),
    ("South Bank", 530800, 180250, "postwar-concrete", "postwar-concrete"), ("Lambeth", 531000, 179100, "georgian-brick", "estate-brick"), ("Elephant", 531900, 178900, "estate-brick", "modern-brick"),
    ("Kennington", 531200, 178300, "georgian-brick", "estate-brick"), ("Vauxhall", 530400, 177900, "victorian-brick", "modern-glass"), ("Nine Elms", 529700, 177400, "modern-brick", "glass-tower"),
]
SHOPS = {"supermarket": "supermarket", "convenience": "supermarket", "chemist": "pharmacy", "books": "bookshop", "clothes": "fashion", "shoes": "fashion", "jewelry": "fashion", "fashion_accessories": "fashion", "boutique": "fashion", "bag": "fashion", "watches": "fashion", "tailor": "fashion",
         "hairdresser": "salon", "beauty": "salon", "cosmetics": "salon", "massage": "salon", "tattoo": "salon", "nails": "salon", "alcohol": "offlicence", "wine": "offlicence", "bookmaker": "betting", "vacant": "empty", "coffee": "cafe", "tea": "cafe", "bakery": "cafe", "pastry": "cafe", "estate_agent": "office", "travel_agency": "office"}
AMENITY = {"restaurant": "restaurant", "cafe": "cafe", "pub": "pub", "bar": "bar", "nightclub": "club", "stripclub": "club", "fast_food": "takeaway", "pharmacy": "pharmacy", "bank": "bank", "bureau_de_change": "bank", "theatre": "theatre", "cinema": "cinema", "ice_cream": "cafe", "gambling": "betting", "casino": "club", "post_office": "shop", "music_venue": "club"}


def shop_kind(t: dict) -> str | None:
    if t.get("disused:shop") or t.get("shop") == "vacant": return "empty"
    if "amenity" in t and t["amenity"] in AMENITY: return AMENITY[t["amenity"]]
    if "shop" in t and t["shop"] not in ("no", "disused"): return SHOPS.get(t["shop"], "shop")
    if t.get("tourism") in ("hotel", "hostel"): return "hotel"
    if t.get("tourism") == "gallery" or t.get("leisure") == "adult_gaming_centre": return "shop"
    if t.get("building") == "pub" and t.get("name") and not t.get("disused:amenity"): return "pub"
    if t.get("office") in ("estate_agent", "travel_agent"): return "office"
    return None


def year(t: dict) -> float | None:
    m = re.search(r"(1[0-9]{3}|20[0-2][0-9])", t.get("start_date", "") + " " + t.get("year_of_construction", ""))
    if m: return float(m[1])
    m = re.match(r"C(\d\d)", t.get("start_date", ""))
    return (int(m[1]) - 1) * 100 + 50 if m else None


def hood(x: float, z: float):
    e, n = x + 530000, 180000 - z
    return min(HOODS, key=lambda h: (h[1] - e) ** 2 + (h[2] - n) ** 2)


_looks = json.loads((Path(__file__).parent.parent / "looks.json").read_text())
NAMED = {n.lower(): s for s, l in _looks["looks"].items() for n in l}; STREET = {n.lower(): s for s, l in _looks["streets"].items() for n in l}
WHOLE = set(_looks["whole"])
OLD = {"georgian-brick", "georgian-stucco", "victorian-brick", "victorian-stucco", "mansion-block", "warehouse", "edwardian-baroque", "mews"}
STOREY = {"georgian-brick": 3.3, "georgian-stucco": 3.4, "victorian-brick": 3.4, "victorian-stucco": 3.5, "mansion-block": 3.4, "portland-commercial": 3.9, "edwardian-baroque": 3.9, "warehouse": 3.7, "interwar-stone": 3.6, "estate-brick": 2.9, "postwar-concrete": 3.1,
          "postwar-office": 3.6, "glass-tower": 3.7, "modern-glass": 3.8, "modern-brick": 3.1, "mews": 3.0, "pub": 3.3, "church": 5.0, "station": 5.0, "industrial": 4.0, "landmark": 4.5}


def facade(r: dict) -> tuple[str, int, str]:
    """(style, storeys, hero). What we know by name comes first, then use and age, then the street, then the neighbourhood."""
    s, n, hero = guess(r); t = r["tags"]
    if not n: return s, n, hero
    known = next((NAMED[t[k].lower()] for k in ("name", "alt_name", "official_name", "old_name") if t.get(k, "").lower() in NAMED), None); h = r["eaves"] - r["ground"]
    if known: s = known
    elif h > 36 and s in OLD and not listed(t): s = modern(t, h, whole(r))
    else: return s, n, hero
    lev = num(t.get("building:levels")); return s, int(min(max(lev if lev and lev >= 1 else round((h - 0.6) / STOREY[s]), 1), 95)), hero


def whole(r) -> int: return abs(int(r["tags"].get("_whole", r["id"])))
def listed(t) -> str: return t.get("listed_status", "") or ("Grade II" if t.get("ref:GB:nhle") or t.get("HE_ref") else "")


def modern(t: dict, h: float, k: int) -> str:
    """Something built since the war, when nothing says what: the same answer for every part of one building."""
    home = t.get("building") in ("apartments", "residential", "dormitory", "house")
    if h > 62: return "modern-glass" if home and k % 3 else "glass-tower"
    return ("modern-brick", "modern-glass", "modern-brick", "postwar-concrete")[k % 4] if home else ("modern-glass", "postwar-office", "modern-glass")[k % 3]


def guess(r: dict) -> tuple[str, int, str]:
    t, q = r["tags"], r["poly"]; h = r["eaves"] - r["ground"]; a = max(q.area, float(t.get("_area", 0))); b = t.get("building", "yes"); c = q.centroid; hd = hood(c.x, c.y); y = year(t); name = t.get("name", "")
    grade = listed(t); mat = t.get("building:material", ""); road = (t.get("addr:street") or r.get("street") or "").lower()
    party = float((r["len"] * (r["edges"] == 1)).sum() / max(1e-6, r["len"].sum())); lev = num(t.get("building:levels")); mews = "Mews" in t.get("addr:street", "") or "Mews" in name
    terrace = party > 0.22 and (a < 260 or a < 480 and h < 25); own = STREET.get(road) if h < 36 else None

    def out(s, storey):
        n = int(lev) if lev and lev >= 1 else max(1, round((h - (0.8 if storey > 3.4 else 0.4)) / storey))
        return s, int(min(max(n, 1), 95)), ""
    if (b in ("roof", "canopy") or t.get("building:part") == "roof") and abs(int(r["id"])) % 2 ** 30 not in WHOLE: return "industrial", 0, ""  # no storeys: an open canopy
    if (t.get("amenity") == "pub" or b == "pub") and a < 900 and h < 24: return out("pub", 3.3)
    if t.get("amenity") == "place_of_worship" or b in ("church", "chapel", "cathedral", "mosque", "synagogue", "temple"): return out("church", 5.0)
    if b in ("train_station", "station") or t.get("railway") == "station" or t.get("public_transport") == "station": return out("station", 5.0)
    if b in ("industrial", "hangar", "garages", "garage", "shed", "service", "greenhouse") and a > 40 and h < 24: return out("industrial", 4.0)
    if b == "construction": return out(modern(t, h, whole(r)), 3.7)
    if t.get("man_made") in ("tower", "monument") or t.get("historic") in ("monument", "castle", "memorial", "palace") or b in ("palace", "tower", "castle", "triumphal_arch"): return out("landmark", 4.5)
    if h < 45 and (t.get("tourism") == "museum" or b in ("museum", "government") and a > 1500): return out("portland-commercial", 4.3)
    if t.get("amenity") == "theatre" or b == "theatre": return out("edwardian-baroque", 4.2)
    if mews and h < 11: return out("mews", 3.0)
    if h > 62: return out("glass-tower" if mat in ("glass", "") and (y is None or y > 1985) and b not in ("apartments", "residential") or mat == "glass" else "modern-glass" if y and y > 1985 else "postwar-concrete" if y and y < 1985 else "glass-tower", 3.6)
    if mat == "glass": return out("modern-glass", 3.8)
    if y:
        if y >= 1995: return out("modern-brick" if b in ("apartments", "residential", "house", "terrace") or mat == "brick" else "modern-glass", 3.2 if b == "apartments" else 3.8)
        if y >= 1950: return out("estate-brick" if b in ("apartments", "residential") and mat in ("brick", "") and h < 40 else "postwar-concrete" if b in ("apartments", "residential", "university") else "postwar-office", 2.9 if b in ("apartments", "residential") else 3.6)
        if y >= 1918: return out("interwar-stone" if a > 350 or mat in ("stone", "limestone") else "mansion-block" if b == "apartments" else "victorian-brick", 3.5)
        if y >= 1895 and not terrace: return out("mansion-block" if b in ("apartments", "residential") else "edwardian-baroque", 3.7)
        if y >= 1840: return out("victorian-stucco" if "stucco" in hd[3] else "warehouse" if hd[3] == "warehouse" else "victorian-brick", 3.4)
        return out("georgian-stucco" if hd[3] == "georgian-stucco" else "georgian-brick", 3.2)
    if b in ("university", "college", "hospital") and a > 600 and not grade and own is None: return out(("postwar-concrete", "modern-glass", "postwar-office")[whole(r) % 3] if h > 13 else "modern-brick", 3.8)
    if b == "school" and not grade: return out("victorian-brick" if 9 < h < 24 else "modern-brick", 3.9)
    if b in ("apartments", "residential", "dormitory") and not terrace:
        if h > 32: return out("modern-brick" if hd[4] in ("modern-glass", "modern-brick", "glass-tower") else "postwar-concrete", 2.9)
        if own or hd[4] in ("georgian-stucco", "victorian-stucco"): return out(own or hd[4], 3.5)  # Eaton Square is flats behind stucco, not red-brick mansion blocks
        if grade or hd[4] == "mansion-block": return out("mansion-block", 3.5)
        if re.search(r"\b(House|Court|Point|Buildings|Estate)\b", name) or hd[4] in ("estate-brick", "postwar-concrete"): return out("estate-brick", 2.9)
        return out("mansion-block" if a > 500 else "victorian-brick", 3.3)
    if own and (terrace or a < 700 or grade): return out(own, STOREY[own])
    if grade and terrace: return out(hd[3] if hd[3] in ("georgian-brick", "georgian-stucco", "victorian-stucco") else "georgian-brick", 3.3)
    if terrace: return out(hd[3], 3.3 if "commercial" not in hd[3] else 3.8)
    if grade: return out(hd[4] if hd[4] not in ("modern-glass", "postwar-office", "glass-tower", "modern-brick") else "portland-commercial", 3.8)
    if b in ("office", "commercial") and a > 900 and h > 20 and hd[4] in ("portland-commercial", "postwar-office", "modern-glass", "victorian-brick", "warehouse"): return out(["modern-glass", "postwar-office", "portland-commercial"][whole(r) % 3], 3.8)
    if a > 700: return out(own or hd[4], 3.7)
    return out(hd[3], 3.4)
