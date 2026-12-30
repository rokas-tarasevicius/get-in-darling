"""Lumina House: see elephant_town.py."""
import elephant_town
from elephant_town import *

site = Site('elephant-town-centre-north', 'Lumina House, Elephant and Castle town centre', **spot(X0, Z0), y=2.6, radius=75, replaces=['w1500853969', 'w1500853970'])


def build(k):
    elephant_town.fresh()
    north_block(k)
    with k.label('between'): pavilion(k)


export(site, build, note='Lower storeys towards the inner square and the four storeys between the blocks are drawn from the map and from their neighbours: no open picture shows them finished. [exempt laser: rebuilt since the survey]')
