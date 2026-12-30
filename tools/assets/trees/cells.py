"""Layout of the leaf atlas: [x, y, w, h] in units of 256 px from the top left. src/view/city/props/leaves.ts repeats it.

The picture is 2048 x 1536. On top the cells: colour and shape. Under them on the left the same cells at half size: which way each leaf faces (red, green) and a number for each
leaf (alpha, 0 is wood), so the shader can light, turn and drop them one by one. On the right two pieces of bark, 512 px each: ridges, and the rough foot of an old plane.
"""
COLS, ROWS = 8, 4
CELLS = {
    'planeA': (0, 0, 2, 2), 'planeB': (2, 0, 2, 2), 'longA': (4, 0, 1, 2), 'longB': (5, 0, 1, 2), 'limeA': (6, 0, 1, 1), 'limeB': (7, 0, 1, 1), 'planeS': (6, 1, 1, 1), 'limeS': (7, 1, 1, 1),
    'oak': (0, 2, 1, 1), 'birch': (1, 2, 1, 1), 'ash': (2, 2, 1, 1), 'cherry': (3, 2, 1, 1), 'blossom': (4, 2, 1, 1), 'clump': (5, 2, 1, 1), 'needles': (6, 2, 1, 1), 'pine': (7, 2, 1, 1),
    'balls': (0, 3, 1, 1), 'crown': (1, 3, 1, 1), 'shortA': (2, 3, 1, 1), 'fine': (3, 3, 1, 1), 'whips': (4, 3, 1, 1), 'carpet': (5, 3, 1, 1), 'clumpB': (6, 3, 1, 1), 'buds': (7, 3, 1, 1),
}
#: Bare wood, drawn by twigs.py: style and the metres a cell is high. `shortB` lies in the lower half, where the long twigs need no data of their own.
TWIGS = {'longA': ('long', 2.3), 'longB': ('long', 2.3), 'shortA': ('short', 1.25), 'shortB': ('short', 1.25), 'fine': ('fine', 1.25), 'whips': ('whips', 2.4), 'crown': ('crown', 17)}
SHORT_B = (2, 4, 1, 1)
