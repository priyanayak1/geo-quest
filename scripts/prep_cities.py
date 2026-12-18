"""Build src/data/cities.json: notable non-capital cities per country and per state/province.

Used for capital-quiz distractors, so wrong options are real cities from the same
country (or state), which makes guessing by elimination much harder.

Source: Natural Earth ne_10m_populated_places_simple (public domain)
  curl -L -o /tmp/geo/pp.geojson \
    https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson
Run:  python3 scripts/prep_cities.py
"""
import json
import re
import unicodedata
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PER_COUNTRY = 10
PER_STATE = 6


def norm(s: str) -> str:
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z]', '', s)


places = json.load(open('/tmp/geo/pp.geojson'))['features']
countries = json.load(open(ROOT / 'src/data/countries.json'))

# Subdivisions: parse s('US-CA', 'California', 'Sacramento', [aliases]?, ...) from subdivisions.ts
subs_src = (ROOT / 'src/data/subdivisions.ts').read_text()
STR = r"""(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")"""
subs = [
    (m[0], m[1] or m[2], m[3] or m[4], m[5])
    for m in re.findall(r"s\('([A-Z]{2}-[A-Z]+)',\s*" + STR + r",\s*" + STR + r"(?:,\s*\[([^\]]*)\])?", subs_src)
]
assert len(subs) == len(set(re.findall(r"s\('([A-Z]{2}-[A-Z]+)'", subs_src))), 'failed to parse some subdivisions'

by_country = defaultdict(list)
for f in places:
    p = f['properties']
    by_country[p['adm0_a3']].append(p)
    if p.get('iso_a2') and p['iso_a2'] != '-99':
        by_country['iso2:' + p['iso_a2'].lower()].append(p)


def pick(cands, exclude, n):
    out, seen = [], set(exclude)
    for p in sorted(cands, key=lambda p: -(p.get('pop_max') or 0)):
        if p.get('adm0cap') == 1:  # national capital (incl. renamed ones like Nur-Sultan)
            continue
        name = p['name']
        k = norm(name)
        if not k or k in seen:
            continue
        seen.add(k)
        out.append(name)
        if len(out) >= n:
            break
    return out


# Hand-picked extras where Natural Earth lists too few places (small countries, small states/UTs).
# Appended after the Natural Earth cities, so they only fill gaps.
SUPPLEMENT = {
    'AND': ['Escaldes-Engordany', 'Encamp', 'Sant Julià de Lòria', 'La Massana'],
    'ATG': ['All Saints', 'Liberta', 'Bolands', 'Parham'],
    'BHS': ['Freeport', 'Marsh Harbour', 'George Town', 'West End'],
    'BHR': ['Riffa', 'Muharraq', 'Hamad Town', 'Isa Town'],
    'BRB': ['Speightstown', 'Oistins', 'Holetown', 'Bathsheba'],
    'BRN': ['Seria', 'Kuala Belait', 'Tutong', 'Bangar'],
    'CPV': ['Mindelo', 'Santa Maria', 'Espargos', 'Assomada'],
    'COM': ['Mutsamudu', 'Fomboni', 'Domoni', 'Mitsamiouli'],
    'DMA': ['Portsmouth', 'Marigot', 'Grand Bay', 'Mahaut'],
    'GRD': ['Gouyave', 'Grenville', 'Victoria', 'Hillsborough'],
    'KIR': ['Betio', 'Bikenibeu', 'Teaoraereke', 'London'],
    'UNK': ['Prizren', 'Peja', 'Gjakova', 'Mitrovica', 'Ferizaj'],
    'LIE': ['Schaan', 'Triesen', 'Balzers', 'Eschen'],
    'LUX': ['Esch-sur-Alzette', 'Differdange', 'Dudelange', 'Ettelbruck'],
    'MDV': ['Addu City', 'Fuvahmulah', 'Kulhudhuffushi', 'Thinadhoo'],
    'MLT': ['Birkirkara', 'Mosta', 'Sliema', 'Qormi'],
    'MHL': ['Ebeye', 'Jabor', 'Wotje', 'Enewetak'],
    'MUS': ['Curepipe', 'Vacoas-Phoenix', 'Quatre Bornes', 'Rose Hill'],
    'FSM': ['Weno', 'Kolonia', 'Tofol', 'Colonia'],
    'MCO': ['Monte Carlo', 'La Condamine', 'Fontvieille', 'Moneghetti'],
    'MNE': ['Nikšić', 'Herceg Novi', 'Bar', 'Budva'],
    'NRU': ['Denigomodu', 'Aiwo', 'Meneng', 'Anabar'],
    'MKD': ['Bitola', 'Kumanovo', 'Tetovo', 'Ohrid'],
    'PLW': ['Koror', 'Airai', 'Kloulklubed', 'Ollei'],
    'QAT': ['Al Rayyan', 'Al Wakrah', 'Al Khor', 'Umm Salal'],
    'KNA': ['Sandy Point Town', 'Charlestown', 'Cayon', 'Dieppe Bay'],
    'LCA': ['Vieux Fort', 'Gros Islet', 'Soufrière', 'Dennery'],
    'VCT': ['Barrouallie', 'Georgetown', 'Layou', 'Chateaubelair'],
    'WSM': ['Salelologa', 'Faleula', 'Vailele', 'Leulumoega'],
    'SMR': ['Serravalle', 'Borgo Maggiore', 'Domagnano', 'Fiorentino'],
    'STP': ['Santo Amaro', 'Neves', 'Santana', 'Santo António'],
    'SYC': ['Anse Boileau', 'Beau Vallon', 'Anse Royale', 'Takamaka'],
    'SGP': ['Jurong', 'Woodlands', 'Tampines', 'Sengkang'],
    'SVN': ['Maribor', 'Celje', 'Kranj', 'Koper'],
    'SLB': ['Gizo', 'Auki', 'Kirakira', 'Buala'],
    'TLS': ['Baucau', 'Maliana', 'Suai', 'Lospalos'],
    'TON': ['Neiafu', 'Haveluloto', 'Vaini', 'Pangai'],
    'TTO': ['San Fernando', 'Chaguanas', 'Arima', 'Point Fortin'],
    'TUV': ['Asau', 'Tanrake', 'Savave', 'Lolua'],
    'VUT': ['Luganville', 'Norsup', 'Isangel', 'Lakatoro'],
    'US-DE': ['Wilmington', 'Newark', 'Middletown', 'Smyrna'],
    'US-NH': ['Manchester', 'Nashua', 'Portsmouth', 'Keene'],
    'US-RI': ['Newport', 'Warwick', 'Cranston', 'Pawtucket'],
    'US-VT': ['Burlington', 'Rutland', 'Barre', 'Bennington'],
    'MX-AGU': ['Calvillo', 'Jesús María', 'Rincón de Romos', 'Pabellón de Arteaga'],
    'MX-CAM': ['Ciudad del Carmen', 'Champotón', 'Escárcega', 'Calkiní'],
    'MX-COL': ['Manzanillo', 'Tecomán', 'Villa de Álvarez', 'Armería'],
    'MX-DIF': ['Coyoacán', 'Tlalpan', 'Iztapalapa', 'Xochimilco'],
    'MX-HID': ['Tulancingo', 'Tula de Allende', 'Tizayuca', 'Huejutla'],
    'MX-MEX': ['Ecatepec', 'Nezahualcóyotl', 'Naucalpan', 'Texcoco'],
    'MX-MOR': ['Cuautla', 'Jiutepec', 'Temixco', 'Yautepec'],
    'MX-QUE': ['San Juan del Río', 'Corregidora', 'El Marqués', 'Tequisquiapan'],
    'MX-TLA': ['Apizaco', 'Huamantla', 'Chiautempan', 'Calpulalpan'],
    'CA-PE': ['Summerside', 'Stratford', 'Cornwall', 'Montague'],
    'IN-AR': ['Tawang', 'Pasighat', 'Naharlagun', 'Ziro'],
    'IN-CT': ['Bilaspur', 'Durg', 'Bhilai', 'Korba'],
    'IN-GA': ['Margao', 'Vasco da Gama', 'Mapusa', 'Ponda'],
    'IN-HP': ['Dharamshala', 'Manali', 'Mandi', 'Solan'],
    'IN-JH': ['Jamshedpur', 'Dhanbad', 'Bokaro', 'Hazaribagh'],
    'IN-MN': ['Thoubal', 'Churachandpur', 'Bishnupur', 'Ukhrul'],
    'IN-ML': ['Tura', 'Jowai', 'Nongstoin', 'Cherrapunji'],
    'IN-MZ': ['Lunglei', 'Champhai', 'Kolasib', 'Serchhip'],
    'IN-NL': ['Dimapur', 'Mokokchung', 'Tuensang', 'Wokha'],
    'IN-SK': ['Namchi', 'Gyalshing', 'Mangan', 'Rangpo'],
    'IN-TR': ['Udaipur', 'Dharmanagar', 'Kailashahar', 'Belonia'],
    'IN-UT': ['Haridwar', 'Rishikesh', 'Haldwani', 'Nainital'],
    'IN-AN': ['Car Nicobar', 'Diglipur', 'Mayabunder', 'Rangat'],
    'IN-CH': ['Mohali', 'Panchkula', 'Zirakpur', 'Kharar'],
    'IN-DH': ['Silvassa', 'Diu', 'Naroli', 'Amli'],
    'IN-DL': ['Dwarka', 'Rohini', 'Shahdara', 'Narela'],
    'IN-JK': ['Anantnag', 'Baramulla', 'Sopore', 'Kathua', 'Udhampur'],
    'IN-LA': ['Kargil', 'Diskit', 'Padum', 'Nyoma'],
    'IN-LD': ['Minicoy', 'Agatti', 'Amini', 'Andrott'],
    'IN-PY': ['Karaikal', 'Mahé', 'Yanam', 'Ozhukarai'],
}


def extra(key):
    return [{'name': n, 'pop_max': 0, 'ne_id': f'sup-{key}-{i}'} for i, n in enumerate(SUPPLEMENT.get(key, []))]


result = {'countries': {}, 'states': {}}
short = []
for c in countries:
    cands = {p['ne_id']: p for p in by_country.get(c['id'], []) + by_country.get('iso2:' + c['iso2'], [])}.values()
    # Only places actually in this country (iso2 match guards against odd adm0 codes)
    cands = [p for p in cands if p['adm0_a3'] == c['id'] or (p.get('iso_a2') or '').lower() == c['iso2']]
    exclude = [norm(x) for x in c['capitals']]
    cities = pick(cands, exclude, PER_COUNTRY)
    if len(cities) < 4:
        cities += pick(extra(c['id']), exclude + [norm(x) for x in cities], 4 - len(cities))
    result['countries'][c['id']] = cities
    if len(cities) < 3:
        short.append(f"{c['id']}:{len(cities)}")

# Natural Earth's adm1name is unreliable (e.g. Ahmedabad tagged as Dadra and Nagar Haveli),
# so assign each place to a state by point-in-polygon against the admin-1 shapes.
def in_ring(x, y, ring):
    inside = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            inside = not inside
        j = i
    return inside


def in_geom(x, y, g):
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    return any(in_ring(x, y, poly[0]) and not any(in_ring(x, y, h) for h in poly[1:]) for poly in polys)


admin1 = json.load(open('/tmp/geo/admin1.geojson'))['features']
region_country = {'US': 'USA', 'MX': 'MEX', 'CA': 'CAN', 'IN': 'IND'}
shapes = defaultdict(list)
for f in admin1:
    pr = f['properties']
    if pr['adm0_a3'] in region_country.values() and f.get('geometry'):
        shapes[pr['adm0_a3']].append((pr['iso_3166_2'], f['geometry']))
state_of = {}
for cc in region_country.values():
    for p in by_country.get(cc, []):
        for sid, g in shapes[cc]:
            if in_geom(p['longitude'], p['latitude'], g):
                state_of[p['ne_id']] = sid
                break

state_short = []
for sid, name, cap, aliases in subs:
    cc = region_country[sid.split('-')[0]]
    cands = [p for p in by_country.get(cc, []) if state_of.get(p['ne_id']) == sid]
    exclude = [norm(cap)] + [norm(a.strip().strip("'")) for a in aliases.split(',') if a.strip()]
    cities = pick(cands, exclude, PER_STATE)
    if len(cities) < 4:
        cities += pick(extra(sid), exclude + [norm(x) for x in cities], 4 - len(cities))
    result['states'][sid] = cities
    if len(cities) < 3:
        state_short.append(f"{sid}:{len(cities)}")

out = ROOT / 'src/data/cities.json'
out.write_text(json.dumps(result, ensure_ascii=False, separators=(',', ':')))
print(f"wrote {out} ({out.stat().st_size // 1024} KB)")
print('countries with <3 cities:', len(short), ' '.join(short))
print('states parsed:', len(subs), ' states with <3 cities:', len(state_short), ' '.join(state_short))
