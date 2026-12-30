"""Index named Underground stations for the transport lettering templates."""
import sys
import osmium
from sources import point, save


def stations(path):
    names = set()
    proc = osmium.FileProcessor(path, osmium.osm.NODE).with_filter(osmium.filter.TagFilter(('railway','station')))
    for node in proc:
        tags = node.tags
        if not tags.get('name') or not point(node.location.lon,node.location.lat):
            continue
        network = (tags.get('network','')+';'+tags.get('operator','')).casefold()
        if 'london underground' in network and 'disused' not in tags:
            names.add(tags['name'])
    save('stations',sorted(names))


if __name__=='__main__':
    stations(sys.argv[1])
