import { useEffect, useState } from 'react';
import { feature } from 'topojson-client';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { Topology, GeometryObject } from 'topojson-specification';

export type GeoName = 'world' | 'us' | 'mx' | 'ca' | 'in' | 'rivers';
export type GeoFeature = Feature<Geometry, { name?: string }> & { id: string };

const OBJECT: Record<GeoName, string> = { world: 'countries', us: 'units', mx: 'units', ca: 'units', in: 'units', rivers: 'rivers' };
const cache = new Map<GeoName, Promise<GeoFeature[]>>();

export function loadGeo(name: GeoName): Promise<GeoFeature[]> {
  let p = cache.get(name);
  if (!p) {
    p = fetch(`${import.meta.env.BASE_URL}geo/${name}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`Failed to load ${name}`);
        return r.json() as Promise<Topology>;
      })
      .then((topo) => {
        const fc = feature(topo, topo.objects[OBJECT[name]] as GeometryObject) as unknown as FeatureCollection<Geometry, { name?: string }>;
        return fc.features.map((f) => ({ ...f, id: String(f.id) })) as GeoFeature[];
      });
    p.catch(() => cache.delete(name));
    cache.set(name, p);
  }
  return p;
}

export function useGeo(name: GeoName | null): GeoFeature[] | null {
  const [data, setData] = useState<{ name: GeoName; features: GeoFeature[] } | null>(null);
  useEffect(() => {
    if (!name) return;
    let alive = true;
    loadGeo(name).then((features) => alive && setData({ name, features }));
    return () => {
      alive = false;
    };
  }, [name]);
  return data && data.name === name ? data.features : null;
}
