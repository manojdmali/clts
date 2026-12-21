"""Writes src/data/bihar-map.json: the 38 Bihar districts as SVG paths for the dashboard map.

Reuses the projection in ../website-redesign/geo.py (district boundaries, Census 2011,
from the open india-maps-data collection), so the portal and the app draw the same map.
Run: python scripts/build_bihar_map.py
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent.parent / 'website-redesign'))
import geo  # noqa: E402


def path_d(rings):
    parts = []
    for ring in rings:
        head, *rest = ring
        parts.append(f'M{head[0]:g} {head[1]:g}' + ''.join(f'L{x:g} {y:g}' for x, y in rest) + 'Z')
    return ''.join(parts)


def main():
    m = geo.build()
    out = {
        'width': m['width'],
        'height': m['height'],
        'districts': [
            {'id': d['id'], 'd': path_d(d['rings']), 'cx': round(d['cx'], 1), 'cy': round(d['cy'], 1), 'area': round(d['area'])}
            for d in m['districts']
        ],
    }
    target = HERE.parent / 'src' / 'data' / 'bihar-map.json'
    target.write_text(json.dumps(out, separators=(',', ':')), encoding='utf-8')
    print(f'{target.name}: {len(out["districts"])} districts, {target.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
