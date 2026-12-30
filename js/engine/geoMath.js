const EARTH_RADIUS_KM = 6371;

const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

/** Great-circle distance in km between [lat1, lng1] and [lat2, lng2]. */
export function haversineKm([lat1, lng1], [lat2, lng2]) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/** Initial compass bearing in degrees [0, 360) from [lat1, lng1] to [lat2, lng2]. */
export function initialBearing([lat1, lng1], [lat2, lng2]) {
  const phi1 = toRad(lat1);
  const phi2 = toRad(lat2);
  const dLambda = toRad(lng2 - lng1);
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

const COMPASS_DIRS = [
  { label: 'N', arrow: '↑' },
  { label: 'NE', arrow: '↗' },
  { label: 'E', arrow: '→' },
  { label: 'SE', arrow: '↘' },
  { label: 'S', arrow: '↓' },
  { label: 'SW', arrow: '↙' },
  { label: 'W', arrow: '←' },
  { label: 'NW', arrow: '↖' },
];

export function compassDirection(fromLatLng, toLatLng) {
  const bearing = initialBearing(fromLatLng, toLatLng);
  return COMPASS_DIRS[Math.round(bearing / 45) % 8];
}

/** Worldle-style proximity percentage (0..100) using max distance 20,000 km. */
export function proximityPercent(distanceKm) {
  const maxDist = 20000;
  return Math.max(0, Math.min(100, Math.round((1 - distanceKm / maxDist) * 100)));
}

export function formatArea(areaKm2) {
  if (!areaKm2) return '—';
  return `${Number(areaKm2).toLocaleString()} km²`;
}
