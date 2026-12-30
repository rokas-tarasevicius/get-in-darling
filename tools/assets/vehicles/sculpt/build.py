"""Blender -b -P tools/assets/vehicles/sculpt/build.py -- [draft]
Builds the player's cab: cage, limit surface, panels, fittings and cockpit."""
import subprocess
import sys
import time
from pathlib import Path
here = Path(__file__).resolve().parent
root = here.parents[3]
sys.path[:0] = [str(here), str(here.parent)]
import numpy as np
from body import Shell, CHARTS, GAP, offside
from coach import Coach, solid
from details import Details
from guides import FRONT_AXLE, REAR_AXLE
import interior
from panels import Cutter
from trim import *
from wheels import AXLE, carrier, housing, wheel

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
out = root / 'data/work/sculpt'
out.mkdir(parents=True, exist_ok=True)
# colour, metalness, roughness, grain (1 is a deep hide)
for line in """Frit 07080a 0 .16
Gloss 08090b 0 .12
Vane 17181a .6 .35
Liner 0d0d0e 0 .92 .5
Pocket 2a2c2f .55 .46
Disc 9a9c9e .95 .30
Caliper 4a4b4e .6 .55 .3
PlateWhite f0f1ee 0 .30
PlateYellow f2bd1c 0 .30
PlateBlack 0b0b0c 0 .4
SignBlack 0a0806 0 .45
Leather 26272a 0 .56 .66
Inset 35373b 0 .74 .66
Trim 232427 0 .58 .42
Dash 222326 0 .66 .46
Wheel 1b1c1e 0 .44 .5
Lining 9d9a93 0 .92 .3
Grip d9a514 0 .36
Stitch 8d8e8c 0 .7
Hazard d8301c 0 .4
AmberDim c25c08 .1 .16
Carpet 1f2022 0 .97 .9
Seal 0c0d0e 0 .55
Black 060607 0 .5
Chrome e2e4e6 1 .06
Alloy c9cccf .9 .30
Steel 6c6f72 .9 .4
Cast a9acaf .95 .33
Barrel 4a4c4f .8 .55
Coat 3e4d59 0 .83 .5
Collar 946947 0 .69 .6
Skin a86443 0 .67
Hair 352825 0 .7 .5
Display 10171e .05 .2""".splitlines():
    name, rgb, metal, rough, *grain = line.split()
    solid(name, rgb, float(metal), float(rough), *map(float, grain))
from geometry import finish
for line in """Gap 030303 0 .9
Daylight f4f8ff 0 .3
Reflector a3080c .1 .2
Needle ff5a26 0 .4
Screen ffffff 0 .1
Rubber 1a1a1b 0 .86
Tail b00a12 .9 .14
Brake b80a12 .9 .14
Amber e06a08 .9 .14
Reverse e8ebee .9 .14
Head b4c3cf .62 .07
Hire ff8a10 0 .2""".splitlines():
    name, rgb, *v = line.split()
    finish(name, rgb, *map(float, v))
t0 = time.time()


def clock(what):
    print(f'{time.time() - t0:6.1f}s {what}', flush=True)


shell = Shell()
clock('surface and lines')
g = Coach(0)
c = Cutter(g, shell)
d = Details(g, shell, c)
SCREEN = radial((0, 1.2, 0), (0, .3, -1))

g.outdoors = True
g.node('Body')
c.panel('bonnet', level=1)
c.panel('nose', level=1, holes=[shell.grille])
c.panel('scuttle', 'Trim', level=1, lift=-.008)
c.panel('roof', level=1)
c.panel('gate', level=1, holes=[shell.glass_t])
c.panel('tail', level=1)
g.both = False
fogs = [shell.fog, Line(shell.fog.p * (-1, 1, 1), shell.fog.n * (-1, 1, 1), True)]
c.panel('apron_f', 'Trim', level=1, holes=[shell.intake, *fogs])
c.panel('apron_r', 'Trim', level=1)
g.both = True
c.panel('wing', level=1)
c.panel('side', level=1, holes=[shell.glass_q, shell.tail_lamp])
c.panel('sill', 'Trim', level=1)
c.pane(shell.glass_q, CHARTS['side'], where=offside)
g.node('DoorFR', (.922, .839, -1.071))
c.panel('door_f', level=1, holes=[shell.glass_f, shell.grip_f])
c.pane(shell.glass_f, CHARTS['door_f'], where=offside)
d.handle(shell.grip_f, CHARTS['door_f'])
d.sail()
d.mirror()
g.node('DoorRR', (.922, .839, 1.345))
c.panel('door_r', level=1, holes=[shell.glass_r, shell.grip_r])
c.pane(shell.glass_r, CHARTS['door_r'], where=offside)
d.handle(shell.grip_r, CHARTS['door_r'])
g.node('Body')
d.brightwork()
d.headlamp()
d.tail_lamp()
d.fog()
wheel(g, 'WheelFR', (.803, AXLE, FRONT_AXLE))
wheel(g, 'WheelRR', (.803, AXLE, REAR_AXLE))
carrier(g, 'HubFR', (.803, AXLE, FRONT_AXLE), False)
carrier(g, 'Body', (.803, AXLE, REAR_AXLE), True)
g.node('Body')
housing(g, FRONT_AXLE, .46)
housing(g, REAR_AXLE, .60)
g.both = False
c.pane(shell.screen, SCREEN, level=1, frit=.030, where=lambda p: (p[:, 2] < -.5) & (p[:, 1] > 1.086))
c.pane(shell.glass_t, CHARTS['gate'], level=1, frit=.026, where=lambda p: p[:, 2] > 1.5)
d.grille()
d.bumper()
d.plates()
d.rear_bits()
d.sign()
d.wipers()
d.seals()
d.backing()
d.chassis()
g.outdoors = False
c.reveal(shell.screen, SCREEN, .0425)
g.both = True
interior.doors(g, shell)
interior.tub(g, shell)
g.both = False
interior.linings(c)
interior.floor(g)
interior.passengers(g, shell)
interior.dash(g, shell)
interior.binnacle(g)
interior.column(g)
interior.steering(g)
interior.overhead(g, shell)
clock('parts')
tri = {}
for (part, m), v in g.merged().items():
    tri[m] = tri.get(m, 0) + len(v[2])
print(sorted(tri.items(), key=lambda x: -x[1]))
raw = out / 'cab-0.glb'
parts = g.merged()
shade = None
if 'draft' not in args:
    from bake import bake, write_print
    shade, ground = bake(parts, g.pivots, 256, gpu=sys.platform == 'darwin')
    write_print(ground, root / 'public/models/vehicles/cab-shadow.png')
    clock('light')
full = out / 'baked.glb'
g.save(full, shade, parts)
subprocess.run(['node', str(here / 'reduce.mjs'), str(full), str(raw)], check=True, cwd=root)
subprocess.run(['node', str(here.parent / 'pack.mjs'), '--fine', str(raw)], check=True, cwd=root)
clock('saved')
