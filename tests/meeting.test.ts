import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  MAX_PLANNER_PLACES,
  meetingIcs,
  meetingLines,
  plannerDay,
  plannerShareUrl,
  readSharedPlan,
  sharedWorkingWindows,
  type TimeWindow,
} from '../src/lib/meeting.ts'
import { placeFromKey } from '../src/lib/zones.ts'

const NEW_YORK = placeFromKey('America/New_York|New York')
const LONDON = placeFromKey('Europe/London|London')
const TOKYO = placeFromKey('Asia/Tokyo|Tokyo')
const MUMBAI = placeFromKey('Asia/Kolkata|Mumbai')
const RIYADH = placeFromKey('Asia/Riyadh|Riyadh')
const START = new Date('2026-12-14T14:30:00Z')

const iso = (w: TimeWindow) => [new Date(w.start).toISOString(), new Date(w.end).toISOString()]
const utcDay = (month: number, day: number) => plannerDay('UTC', { year: 2026, month, day })!

test('a day has 24 hour columns, 23 or 25 when the clocks change', () => {
  assert.equal(plannerDay('Europe/London', { year: 2026, month: 12, day: 14 })?.hours.length, 24)
  assert.equal(plannerDay('Europe/London', { year: 2026, month: 3, day: 29 })?.hours.length, 23)
  assert.equal(plannerDay('Europe/London', { year: 2026, month: 10, day: 25 })?.hours.length, 25)
  const mumbai = plannerDay('Asia/Kolkata', { year: 2026, month: 12, day: 14 })!
  assert.equal(new Date(mumbai.start).toISOString(), '2026-12-13T18:30:00.000Z')
})

test('a day starts after a skipped midnight, and its columns follow the clock', () => {
  const hoursOf = (zone: string, month: number, day: number) => {
    const d = plannerDay(zone, { year: 2026, month, day })!
    return d.hours.map((h) => {
      const t = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      return t.format(h)
    })
  }
  /* Santiago skips from 00:00 to 01:00 on 6 September: the 5th runs a full 24 hours, the 6th starts at 01:00 */
  const fifth = plannerDay('America/Santiago', { year: 2026, month: 9, day: 5 })!
  assert.equal(fifth.hours.length, 24)
  assert.equal(new Date(fifth.end).toISOString(), '2026-09-06T04:00:00.000Z')
  const sixth = hoursOf('America/Santiago', 9, 6)
  assert.equal(sixth.length, 23)
  assert.equal(sixth[0], '01:00')
  /* Santiago goes back from 00:00 to 23:00 on 5 April: the 4th has 23:00 twice */
  const fourth = hoursOf('America/Santiago', 4, 4)
  assert.equal(fourth.length, 25)
  assert.deepEqual(fourth.slice(-2), ['23:00', '23:00'])
  /* Lord Howe moves by half an hour: one column is 30 minutes long, and the rest stay on the hour */
  const spring = plannerDay('Australia/Lord_Howe', { year: 2026, month: 10, day: 4 })!
  assert.equal(spring.end - spring.start, 23.5 * 3_600_000)
  assert.deepEqual(hoursOf('Australia/Lord_Howe', 10, 4).slice(0, 5), ['00:00', '01:00', '02:30', '03:00', '04:00'])
  const autumn = plannerDay('Australia/Lord_Howe', { year: 2026, month: 4, day: 5 })!
  assert.equal(autumn.end - autumn.start, 24.5 * 3_600_000)
  assert.equal(autumn.hours.length, 24)
  assert.deepEqual(hoursOf('Australia/Lord_Howe', 4, 5).slice(0, 3), ['00:00', '01:00', '02:00'])
})

test('shared working hours', () => {
  const monday = utcDay(12, 14)
  const windows = (places: Parameters<typeof sharedWorkingWindows>[0], day = monday) =>
    sharedWorkingWindows(places, day.start, day.end, 9, 17).map(iso)
  assert.deepEqual(windows([NEW_YORK, LONDON]), [['2026-12-14T14:00:00.000Z', '2026-12-14T17:00:00.000Z']])
  /* Half-hour zones end on the half hour */
  assert.deepEqual(windows([MUMBAI, LONDON]), [['2026-12-14T09:00:00.000Z', '2026-12-14T11:30:00.000Z']])
  assert.deepEqual(windows([NEW_YORK, LONDON, TOKYO]), [])
  /* Saturday, and a Friday in Saudi Arabia, are days off */
  assert.deepEqual(windows([NEW_YORK, LONDON], utcDay(12, 12)), [])
  assert.deepEqual(windows([RIYADH, LONDON], utcDay(12, 18)), [])
  assert.deepEqual(windows([RIYADH, LONDON], utcDay(12, 20)), [])
  assert.deepEqual(windows([RIYADH, LONDON], utcDay(12, 14)), [['2026-12-14T09:00:00.000Z', '2026-12-14T14:00:00.000Z']])
  assert.deepEqual(windows([]), [])
})

test('meeting lines give each place its own time', () => {
  assert.deepEqual(meetingLines(START, 45, [NEW_YORK, LONDON, TOKYO], true), [
    'New York: 09:30–10:15, Mon 14 Dec (EST)',
    'London: 14:30–15:15, Mon 14 Dec (GMT)',
    'Tokyo: 23:30–00:15, Mon 14 Dec (JST)',
  ])
  assert.deepEqual(meetingLines(START, 30, [NEW_YORK], false), ['New York: 9:30 AM–10:00 AM, Mon 14 Dec (EST)'])
})

test('calendar files follow RFC 5545', () => {
  const ics = meetingIcs(START, 45, [NEW_YORK, LONDON, TOKYO], true, new Date('2026-12-12T10:00:00Z'))
  assert.match(ics, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/)
  assert.match(ics, /\r\nDTSTART:20261214T143000Z\r\n/)
  assert.match(ics, /\r\nDTEND:20261214T151500Z\r\n/)
  assert.match(ics, /\r\nDTSTAMP:20261212T100000Z\r\n/)
  assert.ok(ics.endsWith('\r\nEND:VCALENDAR\r\n'))
  assert.ok(!/[^\r]\n/.test(ics), 'every line ends in CRLF')
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line)
  const unfolded = ics.replace(/\r\n /g, '')
  assert.match(unfolded, /\r\nDESCRIPTION:New York: 09:30–10:15\\, Mon 14 Dec \(EST\)\\nLondon: 14:30–15:15/)
})

test('calendar files carry no control characters, whatever a name holds', () => {
  const evil = { ...LONDON, name: 'Evil\rATTACH:https://example.com/x\u0000' }
  const ics = meetingIcs(START, 30, [evil], true, new Date('2026-12-12T10:00:00Z'))
  assert.ok(!/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/.test(ics), 'no control characters')
  assert.ok(!/\r(?!\n)/.test(ics), 'no lone CR')
  assert.ok(!/\r\nATTACH/.test(ics.replace(/\r\n /g, '')), 'no injected property')
})

test('share links round-trip', () => {
  const url = plannerShareUrl('https://example.com/app/?x=1#clocks', [NEW_YORK.key, LONDON.key], START, 45)
  assert.equal(
    url,
    'https://example.com/app/?city=America/New_York%7CNew+York&city=Europe/London%7CLondon&at=20261214T1430Z&for=45#planner'
  )
  assert.deepEqual(readSharedPlan(new URL(url).search), { keys: [NEW_YORK.key, LONDON.key], start: START, minutes: 45 })
})

test('share links are checked before use', () => {
  assert.equal(readSharedPlan(''), null)
  assert.equal(readSharedPlan('?city=Not/AZone|Nowhere'), null)
  assert.deepEqual(readSharedPlan('?city=Asia/Calcutta|Mumbai&city=Asia/Kolkata|Mumbai&at=20261340T1430Z&for=7'), {
    keys: ['Asia/Kolkata|Mumbai'],
    start: null,
    minutes: null,
  })
  assert.equal(readSharedPlan('?city=UTC&at=20261214T2460Z')?.start, null)
  const many = readSharedPlan(`?${Array.from({ length: 12 }, (_, i) => `city=UTC|Team ${i}`).join('&')}`)
  assert.equal(many?.keys.length, MAX_PLANNER_PLACES)
  assert.equal(readSharedPlan(`?city=UTC|${'x'.repeat(200)}`)?.keys[0], `UTC|${'x'.repeat(60)}`)
  /* Cut by character: 60 emoji, not 30 and a half */
  assert.equal(readSharedPlan(`?city=UTC|${'🕐'.repeat(70)}`)?.keys[0], `UTC|${'🕐'.repeat(60)}`)
  /* Times outside 1900–2999 open at the current time instead */
  assert.equal(readSharedPlan('?city=UTC&at=18500101T0000Z')?.start, null)
  assert.equal(readSharedPlan('?city=UTC&at=19000101T0000Z')?.start?.toISOString(), '1900-01-01T00:00:00.000Z')
})

test('share links are cleaned up', () => {
  /* Odd spellings and links become the zone they mean, so the city keeps its country */
  const [riyadh] = readSharedPlan('?city=asia/riyadh|Riyadh')!.keys
  assert.equal(riyadh, 'Asia/Riyadh|Riyadh')
  assert.equal(placeFromKey(riyadh).country, 'SA')
  /* Control and direction characters go; spaces collapse */
  const [named] = readSharedPlan('?city=UTC|%0D%0AEvil%00%E2%80%AE  Team%09Name')!.keys
  assert.equal(named, 'UTC|Evil Team Name')
  /* A huge link is read no further than it needs to be */
  const huge = `?${Array.from({ length: 40_000 }, (_, i) => `city=Bad/Zone${i}|x`).join('&')}&city=UTC|Late`
  const began = performance.now()
  assert.equal(readSharedPlan(huge), null)
  assert.ok(performance.now() - began < 500, 'reads a huge link quickly')
})
