"""Builds CLTS_Portal.html: one self-contained file (logo, photos, Bihar district map and demo data embedded).

    python build.py

Reads the logo and photos from ../clts-poc/public and the demonstration cases, districts and schemes from
../clts-poc/src/data, so the public figures, district map and card check match the demonstration portal.
"""
import base64
import re
import json
from collections import Counter
from datetime import date
from pathlib import Path

import pymupdf

import geo

HERE = Path(__file__).resolve().parent
POC = HERE.parent / 'clts-poc'
PUBLIC = POC / 'public'
DATA = POC / 'src' / 'data'
OUT = HERE / 'CLTS_Portal.html'
# The Three.js 3D map (and its 2D/3D switch) is kept in the template between <!--3D-START--> and <!--3D-END-->.
# Hidden for now; set to True to bring it back.
ENABLE_3D = False

# District headquarters (approximate), for the map markers.
COORDS = {
    'patna': (25.594, 85.138), 'nalanda': (25.197, 85.524), 'bhojpur': (25.556, 84.663), 'buxar': (25.564, 83.978),
    'rohtas': (24.949, 84.016), 'kaimur': (25.040, 83.607), 'gaya': (24.796, 84.999), 'jehanabad': (25.210, 84.987),
    'arwal': (25.254, 84.680), 'nawada': (24.886, 85.543), 'aurangabad': (24.752, 84.374), 'saran': (25.780, 84.728),
    'siwan': (26.220, 84.356), 'gopalganj': (26.469, 84.438), 'muzaffarpur': (26.120, 85.390), 'sitamarhi': (26.593, 85.480),
    'sheohar': (26.512, 85.294), 'west_champaran': (26.802, 84.503), 'east_champaran': (26.648, 84.918), 'vaishali': (25.686, 85.210),
    'darbhanga': (26.152, 85.897), 'madhubani': (26.353, 86.072), 'samastipur': (25.863, 85.781), 'begusarai': (25.418, 86.131),
    'munger': (25.375, 86.474), 'lakhisarai': (25.172, 86.094), 'sheikhpura': (25.140, 85.851), 'jamui': (24.925, 86.224),
    'khagaria': (25.502, 86.479), 'bhagalpur': (25.244, 86.972), 'banka': (24.887, 86.922), 'saharsa': (25.880, 86.596),
    'supaul': (26.123, 86.605), 'madhepura': (25.920, 86.792), 'purnia': (25.778, 87.475), 'katihar': (25.539, 87.578),
    'araria': (26.148, 87.517), 'kishanganj': (26.098, 87.950),
}
DIVISION_HI = {'Patna': 'पटना', 'Magadh': 'मगध', 'Saran': 'सारण', 'Tirhut': 'तिरहुत', 'Darbhanga': 'दरभंगा',
               'Munger': 'मुंगेर', 'Bhagalpur': 'भागलपुर', 'Kosi': 'कोसी', 'Purnia': 'पूर्णिया'}
REHAB = {'rehab_in_progress', 'card_issued', 'monitoring'}

# name in the page -> (file, width, kind)
IMAGES = {
    'logo': ('logo_new.png', 900, 'png'),
    'dayWalk': ('child/child-path.jpg', 640, 'jpg'),
    'dayDesk': ('home/story-classroom.jpg', 640, 'jpg'),
    'dayMeal': ('child/child-meal.jpg', 640, 'jpg'),
    'dayCheck': ('child/child-health.jpg', 640, 'jpg'),
    'dayYard': ('child/child-yard.jpg', 640, 'jpg'),
    'dayBag': ('child/child-home.jpg', 640, 'jpg'),
    'dayCard': ('child/child-card.jpg', 640, 'jpg'),
    'galGate': ('home/tile-gate.jpg', 640, 'jpg'),
    # "One day after rescue" ring (cropped from the supplied artwork)
    'cycWalk': ('assets/day-walk.webp', 0, 'raw'),
    'cycDesk': ('assets/day-desk.webp', 0, 'raw'),
    'cycMeal': ('assets/day-meal.webp', 0, 'raw'),
    'cycCheck': ('assets/day-check.webp', 0, 'raw'),
    'cycYard': ('assets/day-yard.webp', 0, 'raw'),
    'cycBag': ('assets/day-bag.webp', 0, 'raw'),
    'cycCard': ('assets/day-card.webp', 0, 'raw'),
    # Hero slides (supplied artwork, embedded as delivered)
    'hero1': ('assets/hero-1-entitlement.webp', 0, 'raw'),
    'hero2': ('assets/hero-2-to-school.webp', 0, 'raw'),
    'hero3': ('assets/hero-3-school.webp', 0, 'raw'),
}


def encode(file, width, kind):
    if kind == 'raw':
        path = HERE / file
        mime = {'.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png'}[path.suffix.lower()]
        return f'data:{mime};base64,{base64.b64encode(path.read_bytes()).decode()}'
    pix = pymupdf.Pixmap(str(PUBLIC / file))
    if pix.width > width:
        pix = pymupdf.Pixmap(pix, width, round(pix.height * width / pix.width), None)
    if kind == 'png':
        data, mime = pix.tobytes('png'), 'image/png'
    else:
        if pix.alpha:
            pix = pymupdf.Pixmap(pix, 0)
        data, mime = pix.tobytes('jpg', jpg_quality=72), 'image/jpeg'
    return f'data:{mime};base64,{base64.b64encode(data).decode()}'


def build():
    cases = json.loads((DATA / 'cases.json').read_text(encoding='utf-8'))
    districts = json.loads((DATA / 'districts.json').read_text(encoding='utf-8'))
    schemes = {s['id']: s for s in json.loads((DATA / 'schemes.json').read_text(encoding='utf-8'))}

    per = Counter(c['districtId'] for c in cases)
    cards = Counter(c['districtId'] for c in cases if (c.get('cwc') or {}).get('cardApproved'))
    rehab = Counter(c['districtId'] for c in cases if c['status'] in REHAB)
    data = {
        'districts': [{
            'id': d['id'], 'name': d['name'], 'nameHi': d['nameHi'], 'division': d['division'],
            'divisionHi': DIVISION_HI.get(d['division'], d['division']),
            'lat': COORDS[d['id']][0], 'lng': COORDS[d['id']][1],
            'cases': per[d['id']], 'cards': cards[d['id']], 'rehab': rehab[d['id']],
        } for d in districts],
        # Public card check: only what a public verification page may show (no Aadhaar, bank, phone or address).
        'cases': [{
            'childId': c['childId'], 'name': c['name'], 'nameHi': c.get('nameHi', ''), 'district': c['districtId'],
            'status': c['status'], 'card': bool((c.get('cwc') or {}).get('cardApproved')),
            'orderDate': (c.get('cwc') or {}).get('orderDate', ''),
            'benefits': [{'name': schemes[r['schemeId']]['name'], 'nameHi': schemes[r['schemeId']]['nameHi'],
                          'dept': schemes[r['schemeId']]['department']}
                         for r in c.get('rehab', []) if r.get('enrolled') and r['schemeId'] in schemes],
        } for c in cases],
    }
    missing = [d['id'] for d in districts if d['id'] not in COORDS]
    if missing:
        raise SystemExit(f'no coordinates for {missing}')
    # District shapes for the SVG and 3D maps (projected from data/bihar-districts.geojson).
    data['map'] = geo.build()
    shape_ids = {s['id'] for s in data['map']['districts']}
    unmatched = sorted({d['id'] for d in districts} ^ shape_ids)
    if unmatched:
        raise SystemExit(f'district ids differ between the map and the data: {unmatched}')
    data['totals'] = {'children': len(cases), 'cards': sum(cards.values()), 'rehab': sum(rehab.values()), 'districts': len(per)}

    images = {name: encode(*spec) for name, spec in IMAGES.items()}
    today = date.today()
    html = (HERE / 'template.html').read_text(encoding='utf-8')
    replacements = {
        '__IMAGES__': json.dumps(images),
        '__DATA__': json.dumps(data, ensure_ascii=False),
        '__DEMO_CHILDREN__': str(len(cases)),
        '__DEMO_CARDS__': str(sum(cards.values())),
        '__DEMO_REHAB__': str(sum(rehab.values())),
        '__DEMO_DISTRICTS__': str(len(per)),
        '__UPDATED_ISO__': today.isoformat(),
        '__UPDATED__': today.strftime('%d/%m/%Y'),
    }
    if ENABLE_3D:
        html = html.replace('<!--3D-START-->', '').replace('<!--3D-END-->', '')
    else:
        html = re.sub(r'<!--3D-START-->.*?<!--3D-END-->', '', html, flags=re.S)
    required = {'__IMAGES__', '__DATA__', '__UPDATED__', '__UPDATED_ISO__'}
    for key, value in replacements.items():
        if key in required and key not in html:
            raise SystemExit(f'placeholder {key} missing from template')
        html = html.replace(key, value)
    OUT.write_text(html, encoding='utf-8', newline='')
    print(f'{OUT.name}: {OUT.stat().st_size // 1024} KB | {len(cases)} children, {sum(cards.values())} cards, '
          f'{sum(rehab.values())} in rehabilitation, {len(per)} districts with a live case')


if __name__ == '__main__':
    build()
