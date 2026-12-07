import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  LOCATION_DECIMALS,
  MASSTIMES_HOME_URL,
  buildMassTimesUrl,
  roundCoordinate,
  roundLocation,
} from '../extension/lib/massfinder.js';

test('roundCoordinate rounds to 2 decimal places by default and normalizes -0', () => {
  assert.equal(LOCATION_DECIMALS, 2);
  assert.equal(roundCoordinate(40.712776), 40.71);
  assert.equal(roundCoordinate(-74.005974), -74.01);
  assert.equal(Object.is(roundCoordinate(-0.001), 0), true);
  assert.equal(roundCoordinate(40.712776, 1), 40.7);
});

test('roundCoordinate rejects non-finite numbers and invalid decimal counts', () => {
  assert.throws(() => roundCoordinate(Number.NaN), RangeError);
  assert.throws(() => roundCoordinate(Number.POSITIVE_INFINITY), RangeError);
  assert.throws(() => roundCoordinate(40.7, -1), RangeError);
  assert.throws(() => roundCoordinate(40.7, 7), RangeError);
});

test('roundLocation validates latitude/longitude bounds and rounds both', () => {
  assert.deepEqual(
    roundLocation({ latitude: 41.902782, longitude: 12.496366 }),
    { latitude: 41.9, longitude: 12.5 },
  );
  assert.throws(() => roundLocation({ latitude: 91, longitude: 0 }), RangeError);
  assert.throws(() => roundLocation({ latitude: -91, longitude: 0 }), RangeError);
  assert.throws(() => roundLocation({ latitude: 0, longitude: 181 }), RangeError);
  assert.throws(() => roundLocation({ latitude: 0, longitude: -181 }), RangeError);
  assert.throws(() => roundLocation(/** @type {any} */ (null)), TypeError);
});

test('buildMassTimesUrl returns home URL when coords are omitted and rounded map URL otherwise', () => {
  assert.equal(buildMassTimesUrl(), MASSTIMES_HOME_URL);
  assert.equal(buildMassTimesUrl(null), MASSTIMES_HOME_URL);

  assert.equal(
    buildMassTimesUrl({ latitude: 40.712776, longitude: -74.005974 }),
    'https://masstimes.org/map?lat=40.71&lng=-74.01&sortDistance',
  );
  assert.equal(
    buildMassTimesUrl({ latitude: 41.902782, longitude: 12.496366 }),
    'https://masstimes.org/map?lat=41.90&lng=12.50&sortDistance',
  );
});
