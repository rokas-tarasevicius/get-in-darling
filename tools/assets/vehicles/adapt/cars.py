"""Cars. Each keeps the shape of its original and loses its badges, lettering and the face that gives its maker away."""
import numpy as np
from mesh import Source, empty
from fittings import plate
from signs import battenburg, chevrons, lay, painted, write
from parts import combined_lamp, cabin, clear, corners, dress, far_wheels, hubs_of, lamps, ring, rolling, shrink_wheels, slats, small, strip, tyres, zone

def razor(g, name, length, badges=(), front=None, rear=None, paint='varnish', plates='LQ25 WDH', extra=None, tail=None):
    """The razor24 cars share one set of node and material names, a full cabin and tidy custom normals."""
    lod = g.lod; s = Source(name, turn=180, length=length, flip=True)
    tyres = s.take('wheel_rubber', '_wheel_'); hubs = hubs_of(tyres)
    if lod == 2: far_wheels(g, hubs)
    else: corners(g, tyres, 'Tyre', hubs)
    if lod < 2: corners(g, s.take('metal_dark', '_wheel_'), 'Disc', hubs)
    if lod < 2: corners(g, s.take('chrome|metal$', '_wheel_'), 'Rim', hubs)
    if lod < 2: corners(g, s.take('black_plastic', '_wheel_'), 'RimDark', hubs)
    caliper = s.take('brakes', '_wheel_')
    if not lod: g.put('Body', 'Caliper', caliper)
    s.take('', '_wheel_')
    for mat, box in badges: s.take(mat, 'exterior', piece=small(**box))
    if extra: extra(g, s, hubs)
    g.put('Body', 'Paint', s.take(paint, 'exterior'))
    # Lamps: bright innards behind clear covers.
    lamps(g, 'Head', 'Head', s.take('front_lamps'))
    lamps(g, 'IndicatorF', 'Amber', s.take('blinker_lamps', 'front|exterior')); s.take('blinker_lamps')
    lamps(g, 'IndicatorR', 'Amber', s.take('back_blinkers'))
    lamps(g, 'Reverse', 'Reverse', s.take('rearlights_white'))
    red = s.take('brakelights_red'); inner = tail(red.c) if tail else red.c[:, 1] > np.median(red.c[:, 1])
    a, b = red.split(inner); lamps(g, 'Brake', 'Brake', a); lamps(g, 'Tail', 'Tail', b)
    g.put('Body', 'Gloss', s.take('black_plastic', 'lights'))
    g.put('Body', 'Reflector', s.take('chrome|metal', 'lights'))
    lens = s.take('glass', 'lights')
    if lod < 2: g.put('Body', 'Lens', lens)
    if lod < 2:
        g.put('Body', 'Seat', s.take('sits_leather', 'interior|driving'))
        g.put('Body', 'Cabin', s.take('', 'interior|driving'))
    else: s.take('', 'interior|driving')
    clear(g, s.take('glass'))
    for mat, ours in (('mirror', 'Mirror'), ('chrome', 'Chrome'), ('metal', 'Satin'), ('black_plastic', 'Plastic')): g.put('Body', ours, s.take(mat))
    if front: plate(g, front[1], front[0], True, plates)
    if rear: plate(g, rear[1], rear[0], False, plates)
    return s, hubs

def regrille(g, s, box, finish='Gloss', **bars):
    """Keep the outline of a grille, empty it of bars and badge, and fit plain slats."""
    x, y, z = box; edge = s.take('chrome|metal', 'exterior', piece=lambda lo, hi: small(x, y, z)(lo, hi) and hi[0] - lo[0] > .92 * (x[1] - x[0]) and hi[1] - lo[1] > .7 * (y[1] - y[0]))
    strip(s, ((x[0] - .02, x[1] + .02), (y[0] + .01, y[1] + .04), z), mat='chrome|metal|black_plastic', node='exterior'); g.put('Body', finish, edge); slats(g, edge, **bars)

def suv(g):
    def face(g, s, hubs): regrille(g, s, ((-.55, .55), (.53, .9), (-9, -1.95)), 'Satin', bars=7, height=.016); strip(s, ((-.1, .1), (1.04, 1.15), (2.18, 9)), mat='chrome|varnish')
    razor(g, 'tucson', 4.475, front=(.44, -2.235), rear=(.72, 2.19), plates='LQ24 NPO', extra=face)
def crossover(g):
    def face(g, s, hubs):
        regrille(g, s, ((-.545, .545), (.59, .86), (-9, -1.95)), 'Gloss', bars=3, height=.02); strip(s, ((-.09, .09), (.87, .92), (-9, -1.9)), ((-.09, .09), (1.01, 1.09), (1.99, 9)), ((-.27, .27), (.46, .57), (-9, -2.1)), mat='chrome|plastic')
        g.put('Body', 'Gloss', s.take('chrome', 'lights', where=zone(z=(-9, 0))))
    razor(g, 'countryman', 4.299, front=(.515, -2.13), rear=(.86, 2.08), plates='LQ70 HKE', extra=face)
def offroad(g):
    def face(g, s, hubs): strip(s, ((-.08, .08), (.76, .89), (-9, -1.98)), ((-.1, .1), (.98, 1.12), (2., 9)), mat='chrome|metal|black_plastic', node='exterior')
    razor(g, 'duster', 4.315, front=(.6, -2.15), rear=(.92, 2.1), plates='LQ16 TRZ', extra=face)

def police(g):
    """The Met's big patrol car: white, two rows of blue and yellow, chevrons behind, blue bar on the roof."""
    lod = g.lod; row, tall, start, size = .57, .255, -2.33, .52
    def dress_up(g, s, hubs):
        regrille(g, s, ((-.56, .56), (.46, .965), (-9, -2.37)), 'Gloss', bars=6, height=.018); strip(s, ((-.2, .2), (1., 1.11), (2.4, 9)), mat='chrome'); strip(s, ((-.93, .93), (.46, .62), (-9, -2.13)), mat='metal')
        shell = s.take('varnish', 'exterior'); blocks = lambda c: battenburg(c, 2, 1, start, size, row, tall, 'Navy', 'Fluor', 'WhitePaint'); back = 2.13
        front, tail = shell.slice(2, back).split(lambda c: c[:, 2] < back)
        painted(g, front, lambda c: np.where(np.abs(c[:, 0]) > .8, blocks(c), 'WhitePaint'), [(1, [row, row + tall, row + 2 * tall]), (2, np.arange(start, back, size))], fixed=False, keep=2)
        low, high, stripe = .45, .97, .2; band = lambda c: np.floor((c[:, 1] + np.abs(c[:, 0]) * .9) / stripe) % 2 == 0
        for x in (-1, 1): painted(g, tail.slice(0, 0).only(lambda c: c[:, 0] * x > 0), lambda c: np.where((c[:, 1] < low) | (c[:, 1] > high), 'WhitePaint', np.where(band(c), 'RedPaint', 'Fluor')),
            [(1, [low, high]), ((x * .9, 1, 0), np.arange(0, 12) * stripe)], fixed=False, keep=2)
        if lod < 2:
            sign = lambda text, size, at, face, axis, m='Navy', **k: g.put('Body', m, lay(write(text, size, at, face, weight=800, **k), shell, axis), fixed=True)
            sign('POLICE', .2, (0, 0, -1.72), '-y', 1); sign('POLICE', .085, (0, 1.03, 0), 'z', 2); sign('BL26', .42, (0, 0, .55), 'y', 1, 'BlackPaint')
            for x, f in ((-.9, '-x'), (.9, 'x')): sign('POLICE', .1, (x, row + 1.55 * tall, start + 3.5 * size), f, 0, 'WhitePaint')
        roof = shell.top_at(0, -.25); g.box('Plastic', (0, roof + .02, -.25), (1.1, .035, .24), .015); g.box('Gloss', (0, roof + .062, -.25), (.2, .06, .25), .02)
        for x, t in ((-1, 'L'), (1, 'R')):
            g.node('Siren' + t, (x * .36, roof + .062, -.25)); g.loft('Blue', (0, roof + .062, -.25), [(x * d, w, h, .03) for d, w, h in ((.1, .25, .062), (.42, .25, .062), (.58, .2, .05))][::x], 'x', [5, 2, 0][lod]); g.box('Blue', (x * .3, .73, -2.505), (.13, .035, .03), .012); g.node()
    razor(g, 'q7', 5.052, front=(.55, -2.525), rear=(.885, 2.455), plates='BQ73 KNP', extra=dress_up)

def hatch(g):
    s = Source('micra17', turn=270, length=3.999, flip=True, drop='ground_occlu'); lod = g.lod
    wheel = s.take('wheelgroup', 'tire_group'); hubs = hubs_of(wheel)
    # Tyre, disc and caliper share a picture: tell them apart by distance from the hub.
    if lod < 2:
        corners(g, ring(wheel, hubs, .232, 9), 'Tyre', hubs)
        if lod < 1: corners(g, ring(wheel, hubs, 0, .232), 'Disc', hubs)
    rolling(g, s, [('alloy$', 'jante', 'Rim', 1, 2), ('Chromes', 'jante', 'Chrome', 1, 1), ('insert', 'jante', 'RimDark', 1, 2)], hubs)
    strip(s, ((-.1, .1), (.55, .72), (-9, -1.8)), ((-.1, .1), (.88, 1), (1.8, 9)), ((.1, .7), (.7, .85), (1.8, 9)), mat='Chromes|BlackMatte|GlassClear')
    g.put('Body', 'Gloss', s.take('Chromes', 'chromes', where=zone(y=(.45, .85), z=(-9, -1.7))))     # the bright V round the badge goes dark
    g.put('Body', 'Paint', s.take('^material$'))
    clear(g, s.take('^Glass$')); clear(g, s.take('Glass_Tinted|Glass_Dark'), privacy=True); g.put('Body', 'Gloss', s.take('glass_dotted'))
    lens = s.take('^LightGlass$')
    if lod < 2: g.put('Body', 'Lens', lens)
    hi, lo = s.take('LightGlassRed').split(lambda c: np.abs(c[:, 0]) > .3)
    combined_lamp(g, 'R', 'Tail', 'Tail', hi, (.905,.935)); top, low = lo.split(lambda c: c[:, 1] > 1.1); g.put('BrakeHigh', 'Brake', top); g.put('Body', 'RedLens', low)
    lamps(g, 'Head', 'Head', s.take('^Lights$|light_fog', where=zone(z=(-9, 0)))); lamps(g, 'Brake', 'Brake', s.take('light_rear')); lamps(g, 'IndicatorF', 'Amber', s.take('light_orange'))
    dress(g, s, [('light_black', '', 'Gloss', 1, 2), ('light|Lights', '', 'Reflector', 1, 1), ('CarPlasticsGlossy', '', 'Gloss', 1, 3), ('CarPlastics|gum|BlackMatte|wheelgroup', '', 'Plastic', 1, 3),
        ('CarSecondary', '', 'Satin', 1, 3), ('Chromes', '', 'Chrome', 1, 3), ('material_21', '', 'Plastic', 1, 1), ('Interior', '', 'Cabin', 1, 2)])
    plate(g, -1.985, .47, True, 'LQ67 KVN'); plate(g, 1.962, .76, False, 'LQ67 KVN')

def saloon(g):
    s = Source('s90', turn=180, length=4.963, flip=True, drop='Emblem|Lettering|Logo|FrontCamera|Grille_Black'); lod = g.lod
    hubs = hubs_of(s.take('Tire', 'Tire'))
    if lod < 2: tyres(g, hubs, .272, .245)
    rolling(g, s, [('', 'Rim F|Rim R', 'Rim', 1.1, 2), ('', 'Rim |Wheelhub|Brake Disc|Caliper', None, 1, 0)], hubs)
    paint = s.take('Car_Paint'); nose, tail = paint.face_at(0, .42), paint.face_at(0, .55, False); g.put('Body', 'Paint', paint)
    s.take('Chrome', 'Grille', piece=small(x=(-.12, .12))); frame = s.take('Chrome', 'Grille'); g.put('Body', 'Chrome', frame); slats(g, frame, bars=6)
    lens = s.take('Glass_headlights|heaxagon|GlassRunning', where=lambda c: abs(c[:, 2]) > 1.7) + s.take('^Glass$', 'Taillight glass')
    if lod < 2: g.put('Body', 'Lens', lens)
    g.put('Body', 'RedGlass' if lod < 2 else 'RedLens', s.take('Glass_Taillight'))
    lamps(g, 'Head', 'Head', s.take('', 'Emitters Headlight|Reflector Headlight 2')); lamps(g, 'IndicatorF', 'Amber', s.take('turnsignal$', where=zone(z=(-9, 0))))
    lamps(g, 'Tail', 'Tail', s.take('Translucent_Glass|emission')); lamps(g, 'Brake', 'Brake', s.take('Taillight$', 'Reflector')); lamps(g, 'IndicatorR', 'Amber', s.take('Turn_signal'))
    clear(g, s.take('^Glass$', 'SunRoof'), privacy=True); clear(g, s.take('^Glass$'))
    dress(g, s, [('Headlight_Insides|Metal_Turn|Metal_Rough$', '', 'Reflector', 1, 2), ('Taillight|Glass_wavey', '', 'Gloss', .5, 2), ('Black_Glossy|Black_Glass', '', 'Gloss', 1, 3),
        ('Chrome|tailpipes', '', 'Chrome', 1, 3), ('rubber|^Plastic$|Metal_Black|^null$', '', 'Plastic', 1, 3), ('Seat', '', 'Seat', 1, 2), ('Shell|Door|Dash|Console|Steering|Speedo|info|crystal', '', 'Cabin', 1, 2)])
    plate(g, nose - .02, .42, True, 'LQ22 SWR'); plate(g, tail + .015, .55, False, 'LQ22 SWR')

def compact(g):
    s = Source('abarth', turn=180, length=3.6, drop='Logo'); lod = g.lod
    hubs = hubs_of(s.take('Tyre'))
    if lod < 2: tyres(g, hubs, .238, .185)
    rolling(g, s, [('Rims_Secondary', '', 'RimDark', 1, 2), ('Rims_Main|CapNut', '', 'Rim', 1, 2), ('Brakedisc|LockNut', '', None, 1, 0)], hubs)
    paint = s.take('Car_Paint'); nose, tail = paint.face_at(0, .5), paint.face_at(0, .56, False); g.put('Body', 'Paint', paint)
    strip(s, ((-.5, .5), (.55, .72), (-9, -1.4)), ((-.1, .1), (.94, 1.05), (1.4, 9)), node='Cromature')       # whisker bar and badges
    g.box('Chrome', (0, .89, 1.648), (.27, .036, .03), .012)
    clear(g, s.take('Glass_Windscreen')); lens = s.take('^Glass$')
    if lod < 2: g.put('Body', 'Lens', lens)
    combined_lamp(g, 'R', 'Tail', 'Tail', s.take('Red_Chrome'), (.841,.875)); lamps(g, 'Brake', 'Brake', s.take('Glass_Red'))
    lamps(g, 'Head', 'Head', s.take('Chrome', 'Fari_Anteriori_Principali', where=lambda c: c[:, 2] < -1.42)); lamps(g, 'IndicatorF', 'Amber', s.take('Satin', 'Secondari'))
    dress(g, s, [('', 'Griglia', 'Plastic', .4, 3), ('Chrome', 'Fari', 'Reflector', 1, 2), ('Chrome', '', 'Chrome', 1, 3), ('Seat', '', 'Seat', 1, 2), ('', 'Seats', 'Cabin', 1, 2), ('Black', '', 'Plastic', 1, 3)])
    plate(g, nose - .015, .5, True, 'LQ19 OYE'); plate(g, tail + .015, .56, False, 'LQ19 OYE')

def ev(g):
    s = Source('hondae', turn=270, length=3.894, flip=True, drop='SombraSuelo|Xlay3d|Logo|Letters|Buttons|Screentexture|Matricula'); lod = g.lod
    rubber = s.take('Pneumatic'); hubs = hubs_of(rubber)
    if lod < 2: corners(g, rubber, 'Tyre', hubs)
    rim = s.take('', 'Llanta')
    if lod < 2: corners(g, rim, 'RimDark', hubs)
    else: far_wheels(g, hubs)
    paint = s.take('CarPaintWhite'); nose, tail = paint.face_at(0, .39), paint.face_at(0, .42, False); g.put('Body', 'Paint', paint)
    lens = s.take('^Cristal$', 'Luces|Faro|Bajos'); clear(g, s.take('^Cristal$', where=zone(y=(.86, 9)))); clear(g, s.take('CristalTintado'), privacy=True)
    if lod < 2: g.put('Body', 'Lens', lens)
    combined_lamp(g, 'F', 'Head', 'Head', s.take('LedFrontLight|HeadLampGlasses'), (.7,.739)); combined_lamp(g, 'R', 'Tail', 'Tail', s.take('RearLamp|LedRear'), (.8,.84)); lamps(g, 'Brake', 'Brake', s.take('BackRed'))
    dress(g, s, [('CarPaintBlack|Sticker|BlackPlasticShiny|Lens', '', 'Gloss', 1, 3), ('WhiteCloth|GrayCloth', '', 'Seat', 1, 2),
        ('RoofCloth|WhitePlastic|WhiteMetal', '', 'Headlining', 1, 2), ('Plastic45|Wood|Steering|Dash|Speaker|Pedal|Floor|Belt|Sews|Screen|Chrome15|RoofLights', '', 'Cabin', 1, 2), ('Chrome|Reflectors|RetroGlass', '', 'Chrome', 1, 3), ('', '', 'Plastic', 1, 3)])
    plate(g, nose - .015, .39, True, 'LQ21 EVO'); plate(g, 1.957, .42, False, 'LQ21 EVO')

def estate(g):
    """A design of the author's own, no maker behind it. Raised and narrowed from show car to road car."""
    s = Source('shc', turn=270, length=4.78, squash=(.9, 1.045, 1)); lod = g.lod
    rubber = s.take('Tires'); hubs = hubs_of(rubber); up = lambda m: m.shift((0, .03, 0)); hubs = (*hubs[:3], hubs[3] * .965); alloy, disc = s.take('Alloy'), s.take('Brakedisk')
    if lod < 2:
        for m, ours in ((rubber, 'Tyre'), (alloy, 'Rim'), *([(disc, 'Disc')] if not lod else [])): corners(g, shrink_wheels(m, hubs, .965), ours, hubs)
    else: far_wheels(g, hubs)
    g.put('Body', 'Paint', up(s.take('car_paint')))
    lens, window = up(s.take('Main_Glass')).split(lambda c: (np.abs(c[:, 2]) > 1.92) & (c[:, 1] < .95))
    if lod < 2: g.put('Body', 'Lens', lens)
    screen, rest = window.split(lambda c: c[:, 2] < -.2); clear(g, screen); clear(g, rest, privacy=True)
    lamps(g, 'Head', 'Head', up(s.take('Headlight|Led_light'))); lamps(g, 'Tail', 'Tail', up(s.take('Rear_light_led'))); combined_lamp(g, 'R', 'Brake', 'Brake', up(s.take('Rear_light_casing', where=zone(y=(.8, 9)))), (.87,.9)); lamps(g, 'IndicatorF', 'Amber', up(s.take('FrontColor')))
    for mat, ours in (('Rear_light_casing', 'RedLens'), ('Light_Casing', 'Reflector'), ('Chrome', 'Chrome'), ('Mirror', 'Mirror'), ('Black_Edge', 'Gloss'), ('', 'Plastic')): g.put('Body', ours, up(s.take(mat)))
    if lod < 2: cabin(g, -.05, .93, .62)
    plate(g, -2.41, .42, True, 'LQ73 RVW'); plate(g, 2.36, .62, False, 'LQ73 RVW')

fleet = dict(hatch=hatch, saloon=saloon, estate=estate, compact=compact, crossover=crossover, ev=ev, suv=suv, offroad=offroad, police=police)
