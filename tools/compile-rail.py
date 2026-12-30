"""Build the optional offline rail graph. Run with Python 3 and N02-25_GML.zip.
Source and attribution in CREDITS.md. Uses only Python's standard library.
"""
import json
import math
from pathlib import Path
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
labels = dict(row.split('\t', 1) for row in (ROOT / 'tools/rail-labels.tsv').read_text(encoding='utf-8-sig').splitlines() if row.strip())
lines, nodes, edges = [], [], []
line_ids, node_ids = {}, {}


def features(archive, name):
    member = next(p for p in archive.namelist() if p.endswith('_' + name + '.geojson'))
    for item in json.loads(archive.read(member).decode('utf-8-sig'))['features']:
        tags = item['properties']
        owner, route = tags['N02_004'], tags['N02_003']
        key = owner + '|' + route
        if key not in line_ids:
            line_ids[key] = len(lines)
            # Approximate effective speeds, including typical stops.
            speed = 155 if tags['N02_002'] == '1' else 17 if tags['N02_001'] in ('13', '21', '22') else 43 if tags['N02_002'] == '2' else 32
            lines.append([labels.get(key, owner + ' ' + route), speed])
        yield line_ids[key], tags, [tuple(p) for p in item['geometry']['coordinates']]


def station_node(line, point):
    if (line, point) not in node_ids:
        node_ids[line, point] = len(nodes)
        nodes.append([*point, line, ''])
    return node_ids[line, point]


def distance(a, b):
    return 111.195 * math.hypot((a[0]-b[0]) * math.cos(math.radians(a[1])), a[1]-b[1])


# Retain bends, dropping track vertices within about 12 m of a straight chord.
def simplify(points):
    if len(points) <= 2:
        return points
    x, y = points[0]
    dx, dy = points[-1][0]-x, points[-1][1]-y
    length = max(1e-20, dx*dx + dy*dy)
    maximum, split = .00012, None
    for i, (px, py) in enumerate(points[1:-1], 1):
        a, b = px-x, py-y
        ratio = max(0, min(1, (a*dx + b*dy) / length))
        off = math.hypot(a-ratio*dx, b-ratio*dy)
        if off > maximum:
            maximum, split = off, i
    if split is None:
        return [points[0], points[-1]]
    return simplify(points[:split+1])[:-1] + simplify(points[split:])


def encode(points):
    out, prev = [], [0, 0]
    for lng, lat in points:
        for i, value in enumerate((lat, lng)):
            current = round(value * 100000)
            delta = current - prev[i]
            prev[i] = current
            n = (delta << 1) ^ (delta >> 31)
            while n >= 32:
                out.append(chr((n & 31) + 95))
                n >>= 5
            out.append(chr(n + 63))
    return ''.join(out)


with zipfile.ZipFile(sys.argv[1]) as archive:
    # Each platform is a section of track. Merge both ends, including parallel
    # platforms with the same station code, but keep different lines separate.
    stations = {}
    for line, tags, pts in features(archive, 'Station'):
        code = line, tags['N02_005c']
        if code not in stations:
            name = tags['N02_005']
            centre = [round(sum(axis)/len(axis), 5) for axis in zip(*pts)]
            stations[code] = len(nodes)
            label = 'Nippombashi' if name == '日本橋' and centre[0] < 136 else labels.get(name, name)
            nodes.append([*centre, line, label])
        node_ids[line, pts[0]] = node_ids[line, pts[-1]] = stations[code]

    for line, _, pts in features(archive, 'RailroadSection'):
        a, b = station_node(line, pts[0]), station_node(line, pts[-1])
        if a == b:
            continue
        path = [nodes[a][:2], *pts, nodes[b][:2]]
        km = sum(distance(p, q) for p, q in zip(path, path[1:]))
        edges.append([a, b, round(km, 3), encode(simplify(path))])

out = ROOT / 'public/rail-jp.js'
with out.open('w', encoding='utf-8', newline='\n') as target:
    target.write('// Adapted from MLIT Japan N02 2025, CC BY 4.0. See CREDITS.md and tools/compile-rail.py.\n')
    target.write('const RAIL_JP = ')
    json.dump(dict(lines=lines, nodes=nodes, edges=edges), target, ensure_ascii=False, separators=(',', ':'))
    target.write(';\n')
print(f'{len(lines)} lines, {len(nodes)} nodes, {len(edges)} edges, {out.stat().st_size} bytes')

