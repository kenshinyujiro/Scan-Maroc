export type ArrivalZone = 'far' | 'approaching' | 'close' | 'arrived_1m';

export interface FieldNavigationVector {
  distanceM: number;
  bearingDeg: number;
  relativeTurnDeg: number; // -180..+180 (0 = walk straight ahead)
  cardinalAr: string;
  cardinalFr: string;
  arrivalZone: ArrivalZone;
}

const CARDINALS_AR = ['شمال', 'شمال شرق', 'شرق', 'جنوب شرق', 'جنوب', 'جنوب غرب', 'غرب', 'شمال غرب'];
const CARDINALS_FR = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];

export function computeGeodesicNavigation(
  userLat: number,
  userLon: number,
  targetLat: number,
  targetLon: number,
  deviceHeadingDeg: number | null = null,
): FieldNavigationVector {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const R = 6371008.8;

  const phi1 = toRad(userLat);
  const phi2 = toRad(targetLat);
  const dPhi = toRad(targetLat - userLat);
  const dLambda = toRad(targetLon - userLon);

  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  const distanceM = Math.round(R * c * 10) / 10;

  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const rawBearing = (toDeg(Math.atan2(y, x)) + 360) % 360;
  const bearingDeg = Math.round(rawBearing * 10) / 10;

  let relativeTurnDeg = bearingDeg;
  if (typeof deviceHeadingDeg === 'number' && Number.isFinite(deviceHeadingDeg)) {
    const diff = ((bearingDeg - deviceHeadingDeg + 540) % 360) - 180;
    relativeTurnDeg = Math.round(diff * 10) / 10;
  }

  const sectorIdx = Math.round(bearingDeg / 45) % 8;
  const arrivalZone: ArrivalZone =
    distanceM <= 1.5
      ? 'arrived_1m'
      : distanceM <= 8
        ? 'close'
        : distanceM <= 35
          ? 'approaching'
          : 'far';

  return {
    distanceM,
    bearingDeg,
    relativeTurnDeg,
    cardinalAr: CARDINALS_AR[sectorIdx],
    cardinalFr: CARDINALS_FR[sectorIdx],
    arrivalZone,
  };
}
