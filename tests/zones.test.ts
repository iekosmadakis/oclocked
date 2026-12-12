import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isValidZone } from '../src/lib/time.ts'
import {
  canonicalZone,
  CITIES,
  parsePlaceKey,
  placeFromKey,
  placeSubtitle,
  searchPlaces,
  sortPlaces,
  UTC_PLACE,
} from '../src/lib/zones.ts'

test('old zone names map to current ones', () => {
  assert.equal(canonicalZone('Asia/Calcutta'), 'Asia/Kolkata')
  assert.equal(canonicalZone('Europe/Kiev'), 'Europe/Kyiv')
  assert.equal(canonicalZone('America/Montreal'), 'America/Toronto')
  assert.equal(canonicalZone('Europe/Paris'), 'Europe/Paris')
})

test('zone IDs get their usual spelling, and UTC one name', () => {
  assert.equal(canonicalZone('asia/tokyo'), 'Asia/Tokyo')
  assert.equal(canonicalZone('ASIA/CALCUTTA'), 'Asia/Kolkata')
  for (const utc of ['UTC', 'Etc/UTC', 'Etc/GMT', 'GMT', 'Etc/Universal', 'Zulu']) assert.equal(canonicalZone(utc), 'UTC', utc)
  assert.equal(canonicalZone('Not/AZone'), 'Not/AZone')
  /* The app's own zones are left as they are */
  for (const city of CITIES) assert.equal(canonicalZone(city.zone), city.zone, city.name)
  /* Every zone the runtime lists becomes one it knows */
  for (const zone of Intl.supportedValuesOf('timeZone')) assert.ok(isValidZone(canonicalZone(zone)), zone)
})

test('saved names lose control characters', () => {
  assert.deepEqual(parsePlaceKey('Europe/London|‮evil\u0007  London\n'), { zone: 'Europe/London', name: 'evil London' })
  assert.deepEqual(parsePlaceKey('Europe/London|\u0000'), { zone: 'Europe/London', name: 'London' })
})

test('place keys carry a zone and a city name', () => {
  assert.deepEqual(parsePlaceKey('America/Chicago|Houston'), { zone: 'America/Chicago', name: 'Houston' })
  assert.deepEqual(parsePlaceKey('Asia/Calcutta|Mumbai'), { zone: 'Asia/Kolkata', name: 'Mumbai' })
  assert.deepEqual(parsePlaceKey('America/Port_of_Spain'), { zone: 'America/Port_of_Spain', name: 'Port of Spain' })
})

test('saved keys find the app’s own cities', () => {
  const tokyo = placeFromKey('Asia/Tokyo|Tokyo')
  assert.equal(tokyo.country, 'JP')
  assert.equal(tokyo.region, 'Asia')
  assert.ok(tokyo.rank < 10_000)
  const montreal = placeFromKey('America/Montreal|Montreal')
  assert.equal(montreal.key, 'America/Toronto|Montreal')
  assert.equal(placeFromKey('UTC|UTC'), UTC_PLACE)
  const outside = placeFromKey('America/Halifax|Halifax')
  assert.equal(outside.region, 'Americas')
  assert.equal(outside.country, 'CA')
})

test('every listed city has a country and a zone the runtime knows', () => {
  for (const city of CITIES) {
    assert.ok(city.country, `${city.name} has no country`)
    assert.ok(isValidZone(city.zone), `${city.name}: ${city.zone}`)
  }
  assert.equal(new Set(CITIES.map((c) => c.key)).size, CITIES.length)
})

test('subtitles name the country unless the city is the country', () => {
  assert.equal(placeSubtitle(placeFromKey('Asia/Tokyo|Tokyo')), 'Japan')
  assert.equal(placeSubtitle(placeFromKey('Asia/Singapore|Singapore')), '')
  assert.equal(placeSubtitle(UTC_PLACE), 'Coordinated Universal Time')
})

test('search finds places by name, accents, old names, country, abbreviation and zone ID', () => {
  const first = (query: string) => searchPlaces(query)[0]?.name
  assert.equal(first('tokyo'), 'Tokyo')
  assert.equal(first('sao paulo'), 'São Paulo')
  assert.equal(first('Kiev'), 'Kyiv')
  assert.equal(first('utc'), 'UTC')
  /* Listed once, however the runtime names it */
  assert.equal(searchPlaces('utc', 50).filter((p) => p.zone === 'UTC').length, 1)
  /* Keys are unique, so the list can key by them */
  const keys = searchPlaces('a', 1000).map((p) => p.key)
  assert.equal(new Set(keys).size, keys.length)
  assert.ok(searchPlaces('calcutta').some((p) => p.zone === 'Asia/Kolkata'))
  assert.ok(searchPlaces('germany').some((p) => p.name === 'Berlin'))
  assert.ok(searchPlaces('JST').some((p) => p.name === 'Tokyo'))
  assert.ok(searchPlaces('america/indiana').some((p) => p.zone.startsWith('America/Indiana/')))
  assert.deepEqual(searchPlaces('   '), [])
  assert.deepEqual(searchPlaces('zzqxzz'), [])
})

test('places sort west to east, by name, or as added', () => {
  const places = ['Asia/Tokyo|Tokyo', 'America/New_York|New York', 'Europe/London|London'].map((k) => placeFromKey(k))
  const names = (order: Parameters<typeof sortPlaces>[1]) =>
    sortPlaces(places, order, Date.UTC(2026, 11, 14, 12)).map((p) => p.name)
  assert.deepEqual(names('time'), ['New York', 'London', 'Tokyo'])
  assert.deepEqual(names('name'), ['London', 'New York', 'Tokyo'])
  assert.deepEqual(names('added'), ['Tokyo', 'New York', 'London'])
})
