import test from 'node:test';
import assert from 'node:assert/strict';
import { canTransitionBooking, parsePakistanDateTime } from '../lib/bookingRules';

test('booking transitions allow only documented next states', () => {
  assert.equal(canTransitionBooking('Pending', 'Accepted'), true);
  assert.equal(canTransitionBooking('Pending', 'Completed'), false);
  assert.equal(canTransitionBooking('Completed', 'Cancelled'), false);
  assert.equal(canTransitionBooking('Cancelled', 'Accepted'), false);
});

test('Pakistan local date and time converts to a valid UTC instant', () => {
  assert.equal(
    parsePakistanDateTime('2026-12-10', '10:15')?.toISOString(),
    '2026-12-10T05:15:00.000Z'
  );
  assert.equal(parsePakistanDateTime('2026-02-31', '10:15'), null);
  assert.equal(parsePakistanDateTime('2026-12-10', '24:00'), null);
});
