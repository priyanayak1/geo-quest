"""One-off data prep: builds simplified TopoJSON for subdivisions and rivers.

Usage: python3 scripts/prep_geo.py /path/to/ne_10m_admin_1.geojson /path/to/ne_10m_rivers.geojson
Requires `npx mapshaper` (dev dependency).
"""
import json
import os
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "geo")
os.makedirs(OUT, exist_ok=True)

admin1_path, rivers_path = sys.argv[1], sys.argv[2]

# River id -> (Natural Earth names, optional bbox [minLon, minLat, maxLon, maxLat])
RIVERS = {
    "nile": (["Nile", "Albert Nile", "Victoria Nile", "Bahr el Jebel", "El Bahr el Abyad", "Rosetta Branch", "Damietta Branch"], None),
    "amazon": (["Amazonas", "Ucayali", "Marañón"], None),
    "yangtze": (["Yangtze", "Chang Jiang", "Jinsha", "Tongtian", "Tuotuo"], None),
    "mississippi": (["Mississippi"], None),
    "missouri": (["Missouri"], None),
    "yenisei": (["Yenisey", "Verkhniy Yenisey", "Malyy Yenisey"], None),
    "yellow": (["Huang"], None),
    "ob": (["Ob"], None),
    "parana": (["Paraná"], None),
    "congo": (["Congo", "Lualaba"], None),
    "amur": (["Amur", "Heilong Jiang", "Argun’"], None),
    "lena": (["Lena"], None),
    "mekong": (["Mekong", "Lancang"], None),
    "mackenzie": (["Mackenzie", "Slave", "Peace"], None),
    "niger": (["Niger"], None),
    "murray": (["Murray"], None),
    "volga": (["Volga"], None),
    "danube": (["Danube", "Donau"], None),
    "ganges": (["Ganges"], None),
    "brahmaputra": (["Brahmaputra", "Yarlung", "Dihang"], None),
    "indus": (["Indus"], None),
    "zambezi": (["Zambezi"], None),
    "rhine": (["Rhine", "Rhein", "Rhin", "Waal", "Nederrijn"], None),
    "st_lawrence": (["St. Lawrence"], None),
    "colorado": (["Colorado"], [-120, 25, -100, 45]),
    "rio_grande": (["Rio Grande"], [-110, 20, -95, 40]),
    "yukon": (["Yukon"], None),
    "orinoco": (["Orinoco"], None),
    "tigris": (["Tigris", "Dicle"], None),
    "euphrates": (["Euphrates", "Al Furat", "Firat"], None),
    "thames": (["Thames"], [-3, 50, 2, 53]),
    "seine": (["Seine"], None),
    "loire": (["Loire"], None),
    "elbe": (["Elbe"], None),
    "dnieper": (["Dnipro", "Dnepre"], None),
    "irrawaddy": (["Ayeyarwady", "Irrawaddy Delta"], None),
    "salween": (["Salween", "Nu"], [90, 10, 102, 35]),
    "orange": (["Orange"], [10, -35, 32, -24]),
    "limpopo": (["Limpopo"], None),
    "columbia": (["Columbia"], [-125, 40, -110, 55]),
    "amu_darya": (["Amu  Darya", "Panj"], None),
    "jordan": (["Jordan"], [34, 29, 37, 34]),
    "po": (["Po"], [6, 43, 14, 47]),
    "sao_francisco": (["São  Francisco"], None),
    "ohio": (["Ohio"], [-92, 35, -78, 42]),
    "darling": (["Darling", "Barwon"], [140, -36, 152, -27]),
    "hudson": (["Hudson"], [-76, 40, -72, 45]),
    "tagus": (["Tajo", "Tejo"], None),
    "vistula": (["Vistula"], None),
}

SUBDIVISIONS = {"USA": "us", "MEX": "mx", "CAN": "ca", "IND": "in"}


def mapshaper(src, dst, simplify, extra=None):
    cmd = ["npx", "mapshaper", src, "-simplify", simplify, "keep-shapes"]
    if extra:
        cmd += extra
    cmd += ["-o", "format=topojson", "quantization=1e5", "id-field=id", dst]
    subprocess.run(cmd, check=True, cwd=ROOT)


def coords_iter(geom):
    if geom["type"] == "LineString":
        yield from geom["coordinates"]
    elif geom["type"] == "MultiLineString":
        for line in geom["coordinates"]:
            yield from line


def in_bbox(geom, bbox):
    if not bbox:
        return True
    pts = list(coords_iter(geom))
    lon = sum(p[0] for p in pts) / len(pts)
    lat = sum(p[1] for p in pts) / len(pts)
    return bbox[0] <= lon <= bbox[2] and bbox[1] <= lat <= bbox[3]


with open(admin1_path) as f:
    admin1 = json.load(f)

for a3, key in SUBDIVISIONS.items():
    feats = []
    for feat in admin1["features"]:
        p = feat["properties"]
        if p["adm0_a3"] != a3 or not p.get("name"):
            continue
        feats.append({
            "type": "Feature",
            "id": p["iso_3166_2"],
            "properties": {"id": p["iso_3166_2"], "name": p["name"]},
            "geometry": feat["geometry"],
        })
    with tempfile.NamedTemporaryFile("w", suffix=".geojson", delete=False) as tmp:
        json.dump({"type": "FeatureCollection", "features": feats}, tmp)
    mapshaper(tmp.name, os.path.join(OUT, f"{key}.json"), "4%", ["-rename-layers", "units"])
    print(key, len(feats))

with open(rivers_path) as f:
    rivers = json.load(f)

river_feats = []
for rid, (names, bbox) in RIVERS.items():
    lines = []
    for feat in rivers["features"]:
        p = feat["properties"]
        if p.get("name") in names and feat["geometry"] and in_bbox(feat["geometry"], bbox):
            g = feat["geometry"]
            if g["type"] == "LineString":
                lines.append(g["coordinates"])
            else:
                lines.extend(g["coordinates"])
    if not lines:
        print("WARNING: no geometry for", rid)
        continue
    river_feats.append({
        "type": "Feature",
        "id": rid,
        "properties": {"id": rid},
        "geometry": {"type": "MultiLineString", "coordinates": lines},
    })
with tempfile.NamedTemporaryFile("w", suffix=".geojson", delete=False) as tmp:
    json.dump({"type": "FeatureCollection", "features": river_feats}, tmp)
mapshaper(tmp.name, os.path.join(OUT, "rivers.json"), "15%", ["-rename-layers", "rivers"])
print("rivers", len(river_feats))
