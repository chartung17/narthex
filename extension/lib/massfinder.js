// Mass and confession finder URL builder with privacy-preserving coordinate
// rounding.
//
// Pure functions only: no browser APIs or navigator.geolocation calls, so
// every rounding and URL-construction rule can be unit-tested in Node.

/**
 * Fallback masstimes.org URL used when location is turned off or unavailable.
 */
export const MASSTIMES_HOME_URL = 'https://masstimes.org/';

/**
 * Number of decimal places to keep when rounding coordinates before sending
 * them to masstimes.org (2 decimal places ≈ 1.1 km / 0.7 mi precision).
 */
export const LOCATION_DECIMALS = 2;

/**
 * Rounds a coordinate value to `decimals` decimal places, normalizing -0 to 0.
 *
 * @param {number} value
 * @param {number} [decimals=LOCATION_DECIMALS]
 * @returns {number}
 */
export function roundCoordinate(value, decimals = LOCATION_DECIMALS) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new RangeError(`Coordinate must be a finite number, got ${value}`);
  }
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 6) {
    throw new RangeError(`Decimals must be an integer between 0 and 6, got ${decimals}`);
  }
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

/**
 * Validates and rounds a latitude/longitude pair before it leaves the device.
 *
 * @param {{ latitude: number, longitude: number }} coords
 * @param {number} [decimals=LOCATION_DECIMALS]
 * @returns {{ latitude: number, longitude: number }}
 */
export function roundLocation(coords, decimals = LOCATION_DECIMALS) {
  if (!coords || typeof coords !== 'object') {
    throw new TypeError('Coordinates object is required');
  }
  const { latitude, longitude } = coords;
  if (
    typeof latitude !== 'number' ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90
  ) {
    throw new RangeError(`Latitude must be between -90 and 90, got ${latitude}`);
  }
  if (
    typeof longitude !== 'number' ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new RangeError(`Longitude must be between -180 and 180, got ${longitude}`);
  }

  return {
    latitude: roundCoordinate(latitude, decimals),
    longitude: roundCoordinate(longitude, decimals),
  };
}

/**
 * Builds the masstimes.org URL for nearby Mass and confession times.
 * When `coords` is null/undefined, returns `MASSTIMES_HOME_URL`.
 * Otherwise rounds coordinates to `decimals` decimal places before building
 * the map query URL so precise location never leaves the device.
 *
 * @param {{ latitude: number, longitude: number } | null | undefined} [coords]
 * @param {number} [decimals=LOCATION_DECIMALS]
 * @returns {string}
 */
export function buildMassTimesUrl(coords, decimals = LOCATION_DECIMALS) {
  if (coords == null) {
    return MASSTIMES_HOME_URL;
  }
  const { latitude, longitude } = roundLocation(coords, decimals);
  const lat = latitude.toFixed(decimals);
  const lng = longitude.toFixed(decimals);
  return `https://masstimes.org/map?lat=${lat}&lng=${lng}&sortDistance`;
}
