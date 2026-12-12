import assert from 'node:assert/strict'
import { test } from 'node:test'
import { availability } from '../src/lib/availability.ts'

const at = (weekday: number, hour: number, minute = 0) => ({
  year: 2026,
  month: 12,
  day: 14,
  weekday,
  hour,
  minute,
  second: 0,
  offset: 0,
})

test('a weekday splits into work, off and night', () => {
  assert.equal(availability(at(1, 10), 'GB', 9, 17), 'work')
  assert.equal(availability(at(1, 9), 'GB', 9, 17), 'work')
  assert.equal(availability(at(1, 16, 45), 'GB', 9, 17), 'work')
  assert.equal(availability(at(1, 17), 'GB', 9, 17), 'off')
  assert.equal(availability(at(1, 8, 59), 'GB', 9, 17), 'off')
  assert.equal(availability(at(1, 7), 'GB', 9, 17), 'off')
  assert.equal(availability(at(1, 22), 'GB', 9, 17), 'night')
  assert.equal(availability(at(1, 6, 59), 'GB', 9, 17), 'night')
})

test('weekends follow the country', () => {
  assert.equal(availability(at(6, 12), 'US', 9, 17), 'weekend')
  assert.equal(availability(at(0, 12), 'US', 9, 17), 'weekend')
  assert.equal(availability(at(6, 23), 'US', 9, 17), 'night')
  assert.equal(availability(at(5, 12), 'SA', 9, 17), 'weekend')
  assert.equal(availability(at(0, 12), 'SA', 9, 17), 'work')
  assert.equal(availability(at(5, 12), 'IR', 9, 17), 'weekend')
  assert.equal(availability(at(6, 12), 'IR', 9, 17), 'work')
  assert.equal(availability(at(4, 12), 'AF', 9, 17), 'weekend')
  assert.equal(availability(at(6, 12), undefined, 9, 17), 'weekend')
})

test('work hours can run past midnight, and equal hours mean none', () => {
  assert.equal(availability(at(2, 23), 'GB', 22, 6), 'work')
  assert.equal(availability(at(2, 3), 'GB', 22, 6), 'work')
  assert.equal(availability(at(2, 12), 'GB', 22, 6), 'off')
  assert.equal(availability(at(2, 12), 'GB', 9, 9), 'off')
})
