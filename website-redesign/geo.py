"""Projects the Bihar district boundaries (GeoJSON) into SVG coordinates for the portal map.

Source: data/bihar-districts.geojson (district boundaries, Census 2011 codes), from the open
india-maps-data collection on GitHub (udit-001/india-maps-data). Geometry is simplified for the web.
"""
import json
import math
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / 'data' / 'bihar-districts.geojson'
WIDTH = 1000
TOLERANCE = 0.9  # pixels, Douglas-Peucker


def _perp(p, a, b):
    (x, y), (x1, y1), (x2, y2) = p, a, b
    dx, dy = x2 - x1, y2 - y1
    if dx == dy == 0:
        return math.hypot(x - x1, y - y1)
    return abs(dy * x - dx * y + x2 * y1 - y2 * x1) / math.hypot(dx, dy)


def simplify(points, tol):
    if len(points) < 4:
        return points
    keep = [False] * len(points)
    keep[0] = keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        s, e = stack.pop()
        best, idx = 0.0, None
        for i in range(s + 1, e):
            d = _perp(points[i], points[s], points[e])
            if d > best:
                best, idx = d, i
        if idx is not None and best > tol:
            keep[idx] = True
            stack += [(s, idx), (idx, e)]
    return [p for p, k in zip(points, keep) if k]


def area_centroid(ring):
    a = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        f = x1 * y2 - x2 * y1
        a += f
        cx += (x1 + x2) * f
        cy += (y1 + y2) * f
    a *= 0.5
    if abs(a) < 1e-9:
        return 0.0, ring[0]
    return abs(a), (cx / (6 * a), cy / (6 * a))


def build():
    gj = json.loads(SRC.read_text(encoding='utf-8'))
    polys = []
    for f in gj['features']:
        g = f['geometry']
        parts = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        polys.append((f['properties']['district'], parts))
    lons = [c[0] for _, parts in polys for poly in parts for ring in poly for c in ring]
    lats = [c[1] for _, parts in polys for poly in parts for ring in poly for c in ring]
    lon0, lon1, lat0, lat1 = min(lons), max(lons), min(lats), max(lats)
    kx = math.cos(math.radians((lat0 + lat1) / 2))
    scale = WIDTH / ((lon1 - lon0) * kx)
    height = round((lat1 - lat0) * scale)

    def proj(c):
        return ((c[0] - lon0) * kx * scale, (lat1 - c[1]) * scale)

    out = []
    for name, parts in polys:
        rings, best = [], (0, None)
        for poly in parts:
            ring = [proj(c) for c in poly[0]]  # outer ring only; Bihar districts have no meaningful holes
            ring = simplify(ring, TOLERANCE)
            if len(ring) < 4:
                continue
            a, cen = area_centroid(ring)
            if a > best[0]:
                best = (a, cen)
            rings.append([[round(x, 1), round(y, 1)] for x, y in ring])
        did = name.lower().replace(' ', '_')
        out.append({'id': did, 'rings': rings, 'cx': round(best[1][0], 1), 'cy': round(best[1][1], 1), 'area': round(best[0])})
    return {'width': WIDTH, 'height': height, 'districts': out, 'bounds': [lon0, lat0, lon1, lat1]}


if __name__ == '__main__':
    m = build()
    pts = sum(len(r) for d in m['districts'] for r in d['rings'])
    print(len(m['districts']), 'districts,', pts, 'points, viewBox', m['width'], m['height'], len(json.dumps(m)) // 1024, 'KB')
