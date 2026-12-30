"""The rooms, in texture-array order. Plain data: read by Blender (render.py) and by finish.py.

id        file name and builder function name
kind      what the city asks for
key       sRGB level the brighter lit surfaces are exposed to (a white wall by a lamp)
pct       luminance percentile that counts as "the brighter lit surfaces"
wb        red, green, blue gain: neighbours in a street never share one lamp colour
fill      (watts, colour) of soft light from the window side, so things facing the glass are not black
"""
UP = (4.0, 3.0, 4.0)      # upper-floor rooms: width, height, depth in metres
SHOP = (5.0, 3.4, 5.0)    # ground-floor rooms


_W, _C = (1, .80, .58), (.94, 1, 1)


def _r(id, kind, box, key=.78, pct=93, wb=(1, 1, 1), fill=None):
    return dict(id=id, kind=kind, w=box[0], h=box[1], d=box[2], key=key, pct=pct, wb=wb, fill=fill)


ROOMS = [
    _r('home_georgian', 'home', UP),
    _r('home_flat_tv', 'home', UP, .66, 94),
    _r('home_bedroom', 'home', UP, .72, wb=(1., .96, 1.16)),
    _r('home_kitchen', 'home', UP, .82, wb=(.97, 1., 1.14)),
    _r('home_student', 'home', UP, .72, wb=(1., .95, 1.12)),
    _r('home_drawing_room', 'home', UP, .82, wb=(.98, 1., 1.14)),
    _r('home_hall', 'home', UP, .78, wb=(1.04, .96, .86)),
    _r('home_study', 'home', UP, .66, 95),
    _r('home_dark', 'home', UP, .66, 96),
    _r('home_modern', 'home', UP, .84, wb=(.96, 1., 1.24)),
    _r('office_open', 'office', UP, .82, 88),
    _r('office_agency', 'office', UP, .76, wb=(.99, 1., 1.12)),
    _r('office_meeting', 'office', UP, .74, 90),
    _r('office_solicitor', 'office', UP, .72, wb=(.96, 1.02, .98)),
    _r('office_night', 'office', UP, .66, 95, wb=(.95, 1.05, .93)),
    _r('hotel_bedroom', 'hotel', UP, .76, wb=(1.03, .97, .96)),
    _r('stair_communal', 'stair', UP, .78, wb=(.94, 1.03, 1.02), fill=(3, _W)),
    _r('shop_fashion', 'fashion', SHOP, .86, 91, wb=(.95, 1., 1.30), fill=(9, _W)),
    _r('shop_menswear', 'shop', SHOP, .78, fill=(12, _W)),
    _r('cafe', 'cafe', SHOP, .78, wb=(.99, 1., 1.10), fill=(9, _W)),
    _r('restaurant_italian', 'restaurant', SHOP, .76, fill=(9, _W)),
    _r('restaurant_chinese', 'restaurant', SHOP, .76, wb=(.97, 1., 1.08), fill=(12, _W)),
    _r('pub', 'pub', SHOP, .70, 94, fill=(9, _W)),
    _r('bar_cocktail', 'bar', SHOP, .68, 93, fill=(3, _W)),
    _r('club_lobby', 'club', SHOP, .62, 92, fill=(4, _W)),
    _r('takeaway', 'takeaway', SHOP, .86, 84, wb=(.95, 1.01, 1.08), fill=(10, _C)),
    _r('convenience', 'supermarket', SHOP, .86, 86, fill=(16, _C)),
    _r('pharmacy', 'pharmacy', SHOP, .88, 90, fill=(10, _C)),
    _r('bookshop', 'bookshop', SHOP, .76, fill=(8, _W)),
    _r('salon', 'salon', SHOP, .82, wb=(.96, 1., 1.20), fill=(9, _W)),
    _r('bank_lobby', 'bank', SHOP, .82, wb=(.96, 1., 1.20), fill=(11, _W)),
    _r('hotel_lobby', 'hotel', SHOP, .78, fill=(12, _W)),
    _r('theatre', 'theatre', SHOP, .74, fill=(12, _W)),
    _r('shop_empty', 'empty', SHOP, .52, 96, wb=(.98, 1.02, .96)),
]
