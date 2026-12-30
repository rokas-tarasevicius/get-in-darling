"""Viola House and Trocadero House: see elephant_town.py."""
import elephant_town
from elephant_town import *

site = Site('elephant-town-centre-south', 'Viola House and Trocadero House, Elephant and Castle town centre', **spot(X0, Z0), y=2.6, radius=80, replaces=['w1500853965'])


def build(k):
    elephant_town.fresh()
    south_block(k)


export(site, build, note='Lower storeys towards the inner square and the four storeys between the blocks are drawn from the map and from their neighbours: no open picture shows them finished. [exempt laser: rebuilt since the survey]')
