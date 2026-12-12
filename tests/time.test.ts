import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  addDays,
  dayDiff,
  formatDiff,
  formatDuration,
  formatOffset,
  inTravelRange,
  instantInZone,
  instantsInZone,
  isDst,
  nextTransition,
  offsetMinutes,
  parseTimeInput,
  relativeDay,
  zonedTime,
  zoneLabel,
} from '../src/lib/time.ts'

const MINUS = '−'

test('parseTimeInput reads the usual ways of typing a time', () => {
  const cases: Record<string, [number, number]> = {
    '9': [9, 0],
    '09': [9, 0],
    '930': [9, 30],
    '0930': [9, 30],
    '9:30': [9, 30],
    '21.30': [21, 30],
    '21:05': [21, 5],
    '9pm': [21, 0],
    '9 PM': [21, 0],
    '9:30 p.m.': [21, 30],
    '12am': [0, 0],
    '12 pm': [12, 0],
    '12:15a': [0, 15],
    '9h30': [9, 30],
    noon: [12, 0],
    Midnight: [0, 0],
    '  7  ': [7, 0],
  }
  for (const [text, [hour, minute]] of Object.entries(cases)) {
    assert.deepEqual(parseTimeInput(text), { hour, minute }, text)
  }
})

test('parseTimeInput rejects what is not a time', () => {
  for (const text of ['', 'abc', '24', '25:00', '9:60', '9:5', '13pm', '0am', '123456', '9 :30']) {
    assert.equal(parseTimeInput(text), null, text)
  }
})

test('zonedTime gives the wall clock in a zone', () => {
  const t = zonedTime(new Date('2026-12-12T18:23:45Z'), 'Asia/Tokyo')
  assert.ok(t)
  const { year, month, day, weekday, hour, minute, second, offset } = t
  assert.deepEqual({ year, month, day, weekday, hour, minute, second, offset }, {
    year: 2026,
    month: 12,
    day: 13,
    weekday: 0,
    hour: 3,
    minute: 23,
    second: 45,
    offset: 540,
  })
  assert.equal(zonedTime(new Date(), 'Not/AZone'), null)
})

test('offsets include half and quarter hours and DST', () => {
  const winter = new Date('2026-01-15T12:00:00Z')
  const summer = new Date('2026-07-15T12:00:00Z')
  assert.equal(offsetMinutes(winter, 'Asia/Kolkata'), 330)
  assert.equal(offsetMinutes(winter, 'Asia/Kathmandu'), 345)
  assert.equal(offsetMinutes(winter, 'America/St_Johns'), -210)
  assert.equal(offsetMinutes(summer, 'America/St_Johns'), -150)
  assert.equal(offsetMinutes(summer, 'UTC'), 0)
})

test('offsets and differences read naturally', () => {
  assert.equal(formatOffset(330), 'UTC+5:30')
  assert.equal(formatOffset(-210), `UTC${MINUS}3:30`)
  assert.equal(formatOffset(540), 'UTC+9')
  assert.equal(formatOffset(0), 'UTC+0')
  assert.equal(zoneLabel('Asia/Tokyo', 540), 'JST · UTC+9')
  assert.equal(formatDuration(45), '45m')
  assert.equal(formatDuration(120), '2h')
  assert.equal(formatDuration(330), '5h 30m')
  assert.equal(formatDiff(0), 'Same time')
  assert.equal(formatDiff(420), '+7h')
  assert.equal(formatDiff(-210), `${MINUS}3h 30m`)
})

test('relative days', () => {
  const at = new Date('2026-12-12T18:23:00Z')
  assert.equal(dayDiff(zonedTime(at, 'Asia/Tokyo')!, zonedTime(at, 'Europe/London')!), 1)
  assert.equal(dayDiff(zonedTime(at, 'Pacific/Honolulu')!, zonedTime(at, 'Asia/Tokyo')!), -1)
  assert.equal(relativeDay(0), '')
  assert.equal(relativeDay(1), 'Tomorrow')
  assert.equal(relativeDay(-1), 'Yesterday')
  assert.equal(relativeDay(3), 'In 3 days')
  assert.equal(relativeDay(-2), '2 days ago')
})

test('instantInZone finds when a zone reads a wall time', () => {
  const at = (zone: string, month: number, day: number, hour: number, minute: number) =>
    instantInZone(zone, { year: 2026, month, day, hour, minute })?.toISOString()
  assert.equal(at('Europe/Athens', 12, 14, 16, 30), '2026-12-14T14:30:00.000Z')
  assert.equal(at('Asia/Kathmandu', 12, 14, 0, 0), '2026-12-13T18:15:00.000Z')
  /* 01:30 doesn't exist in London on 29 March: clocks jump from 01:00 to 02:00, so it's read as 02:30 */
  assert.equal(at('Europe/London', 3, 29, 1, 30), '2026-03-29T01:30:00.000Z')
  /* 01:30 happens twice on 25 October: the first, still on summer time */
  assert.equal(at('Europe/London', 10, 25, 1, 30), '2026-10-25T00:30:00.000Z')
  assert.equal(instantInZone('Not/AZone', { year: 2026, month: 1, day: 1, hour: 0, minute: 0 }), null)
})

test('skipped times land after the jump, or before it when stepping back, on both sides of UTC', () => {
  const wall = (year: number, month: number, day: number, hour: number, minute: number) => ({ year, month, day, hour, minute })
  const local = (date: Date | null, zone: string) => {
    const t = zonedTime(date!, zone)!
    return `${t.day} ${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`
  }
  /* New York jumps from 02:00 to 03:00 on 8 March */
  assert.equal(local(instantInZone('America/New_York', wall(2026, 3, 8, 2, 30)), 'America/New_York'), '8 03:30')
  assert.equal(local(instantInZone('America/New_York', wall(2026, 3, 8, 2, 30), 'earlier'), 'America/New_York'), '8 01:30')
  /* 01:30 on 1 November happens twice: the first, on daylight time */
  assert.equal(instantInZone('America/New_York', wall(2026, 11, 1, 1, 30))?.toISOString(), '2026-11-01T05:30:00.000Z')
  assert.deepEqual(
    instantsInZone('America/New_York', wall(2026, 11, 1, 1, 30)),
    [Date.parse('2026-11-01T05:30:00Z'), Date.parse('2026-11-01T06:30:00Z')]
  )
  assert.deepEqual(instantsInZone('America/New_York', wall(2026, 3, 8, 2, 30)), [])
  /* Santiago skips midnight on 6 September: the day starts at 01:00 */
  assert.equal(local(instantInZone('America/Santiago', wall(2026, 9, 6, 0, 0)), 'America/Santiago'), '6 01:00')
  /* Lord Howe moves by half an hour, from 02:00 to 02:30 on 4 October */
  assert.equal(local(instantInZone('Australia/Lord_Howe', wall(2026, 10, 4, 2, 15)), 'Australia/Lord_Howe'), '4 02:45')
  assert.equal(local(instantInZone('Australia/Lord_Howe', wall(2026, 10, 4, 2, 15), 'earlier'), 'Australia/Lord_Howe'), '4 01:45')
})

test('local mean time, with its odd seconds, still reads', () => {
  /* Paris kept GMT+00:09:21 until 1911 */
  const paris = zonedTime(new Date('1902-06-01T12:00:00Z'), 'Europe/Paris')!
  assert.equal(Math.round(paris.offset * 60), 9 * 60 + 21)
  assert.deepEqual([paris.hour, paris.minute], [12, 9])
  assert.equal(formatOffset(paris.offset), 'UTC+0:09')
  const wall = { year: 1902, month: 6, day: 1, hour: 12, minute: 9 }
  const back = instantInZone('Europe/Paris', wall)!
  assert.deepEqual([zonedTime(back, 'Europe/Paris')!.hour, zonedTime(back, 'Europe/Paris')!.minute], [12, 9])
  assert.notEqual(offsetMinutes(new Date('1900-01-01T00:00:00Z'), 'Asia/Kolkata'), null)
})

test('dates keep their year, even in the first century', () => {
  assert.deepEqual(addDays({ year: 50, month: 12, day: 31 }, 1), { year: 51, month: 1, day: 1 })
  assert.deepEqual(addDays({ year: 2028, month: 2, day: 28 }, 1), { year: 2028, month: 2, day: 29 })
  assert.equal(inTravelRange(new Date('1899-12-31T23:59:00Z')), false)
  assert.equal(inTravelRange(new Date('1900-01-01T00:00:00Z')), true)
  assert.equal(inTravelRange(new Date('2999-12-31T23:59:00Z')), true)
  assert.equal(inTravelRange(new Date('3000-01-01T00:00:00Z')), false)
})

test('instantInZone round-trips through zonedTime', () => {
  const zones = ['America/Los_Angeles', 'America/St_Johns', 'Europe/London', 'Asia/Kolkata', 'Australia/Lord_Howe', 'Pacific/Chatham']
  for (const zone of zones) {
    for (let month = 1; month <= 12; month++) {
      const wall = { year: 2026, month, day: 10, hour: 13, minute: 45 }
      const t = zonedTime(instantInZone(zone, wall)!, zone)!
      assert.deepEqual([t.month, t.day, t.hour, t.minute], [month, 10, 13, 45], `${zone} ${month}`)
    }
  }
})

test('isDst follows each zone and hemisphere', () => {
  const january = new Date('2026-01-15T12:00:00Z')
  const july = new Date('2026-07-15T12:00:00Z')
  assert.equal(isDst(july, 'Europe/London'), true)
  assert.equal(isDst(january, 'Europe/London'), false)
  assert.equal(isDst(january, 'Australia/Sydney'), true)
  assert.equal(isDst(july, 'Australia/Sydney'), false)
  /* Ireland's legal "standard" time is its summer time; people still call summer DST */
  assert.equal(isDst(july, 'Europe/Dublin'), true)
  assert.equal(isDst(january, 'Europe/Dublin'), false)
  assert.equal(isDst(july, 'Asia/Tokyo'), false)
  assert.equal(isDst(january, 'America/Sao_Paulo'), false)
})

test('nextTransition finds the coming clock change', () => {
  const spring = nextTransition(new Date('2026-03-20T12:00:00Z'), 'Europe/London')
  assert.deepEqual(spring && { at: spring.at.toISOString(), from: spring.from, to: spring.to }, {
    at: '2026-03-29T01:00:00.000Z',
    from: 0,
    to: 60,
  })
  const autumn = nextTransition(new Date('2026-10-25T00:00:00Z'), 'America/New_York')
  assert.deepEqual(autumn && { at: autumn.at.toISOString(), from: autumn.from, to: autumn.to }, {
    at: '2026-11-01T06:00:00.000Z',
    from: -240,
    to: -300,
  })
  assert.equal(nextTransition(new Date('2026-03-20T12:00:00Z'), 'Asia/Tokyo'), null)
  assert.equal(nextTransition(new Date('2026-01-10T12:00:00Z'), 'Europe/London'), null)
})
