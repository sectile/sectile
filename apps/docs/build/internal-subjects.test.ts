import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { catalogGuides } from '../app/data/catalog-guides.ts'
import {
  createInternalDriveTree,
  createInternalLibraryTitles,
  createInternalLodgingRooms,
  createInternalPlaylistTracks,
  createInternalStudioSchedule,
  flattenInternalDriveTree,
  internalSubjects,
} from '../app/data/internal-subjects.ts'
import { internalLibraryBranches, internalLibraryCategories, internalLibrarySnapshotDay, internalLibraryStatuses } from '../app/data/internal-subject-library.ts'
import { internalPlaylistGenres } from '../app/data/internal-subject-playlist.ts'
import { internalLodgingTypes } from '../app/data/internal-subject-lodging.ts'
import { internalStudioDays, internalStudioTimes } from '../app/data/internal-subject-studio.ts'
import { createInternalRandom, internalDay, internalDayNumber } from '../app/utils/internal-seeded-random.ts'

const placeholders = /lorem|ipsum|\bfoo\b|\bbar\b|\bbaz\b|test|sample|dummy|예시|샘플|테스트/i
const middleDot = String.fromCodePoint(0x00b7)

const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && internalDay(internalDayNumber(value)) === value

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(strings)
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(strings)
  return []
}

test('the seeded generator repeats its sequence and stays within the ranges it is asked for', () => {
  const sequence = (seed: number) => { const random = createInternalRandom(seed); return Array.from({ length: 8 }, () => random.next()) }
  assert.deepEqual(sequence(7), sequence(7))
  assert.notDeepEqual(sequence(7), sequence(8))
  const random = createInternalRandom(1)
  for (let index = 0; index < 500; index++) {
    const value = random.next()
    assert.ok(value >= 0 && value < 1)
    const integer = random.int(3, 5)
    assert.ok(Number.isInteger(integer) && integer >= 3 && integer <= 5)
  }
  assert.throws(() => random.pick([]), RangeError)
  assert.equal(random.weighted(['a', 'b'], [0, 1]), 'b')
  assert.equal(internalDay(internalDayNumber('2026-12-14')), '2026-12-14')
})

test('each tabular component page has one subject, and the subjects span different services', () => {
  assert.deepEqual(internalSubjects.map(subject => subject.page).sort(), ['data-grid', 'data-table', 'data-tree-grid', 'grid', 'tree-grid'])
  for (const subject of internalSubjects) assert.ok(catalogGuides[subject.page], `${subject.page} has no guide`)
  assert.equal(new Set(internalSubjects.map(subject => subject.service)).size, internalSubjects.length)
  for (const subject of internalSubjects) {
    assert.equal(new Set(subject.columns.map(column => column.id)).size, subject.columns.length, subject.id)
    for (const column of subject.columns) assert.ok(column.label.length > 0 && !column.label.includes(middleDot), `${subject.id}.${column.id}`)
  }
})

test('library titles are deterministic, varied and large enough to page, sort and filter', () => {
  const titles = createInternalLibraryTitles()
  assert.equal(titles.length, internalSubjects.find(subject => subject.id === 'library')!.defaultCount)
  assert.deepEqual(createInternalLibraryTitles(), titles)
  assert.notDeepEqual(createInternalLibraryTitles(1200, 1), titles)
  assert.deepEqual(createInternalLibraryTitles(40), titles.slice(0, 40))
  assert.equal(new Set(titles.map(title => title.id)).size, titles.length)
  assert.equal(new Set(titles.map(title => title.callNumber)).size, titles.length)
  const columns = internalSubjects.find(subject => subject.id === 'library')!.columns.map(column => column.id).sort()
  const snapshot = internalDayNumber(internalLibrarySnapshotDay)
  for (const title of titles) {
    assert.deepEqual(Object.keys(title).sort(), columns.concat('id').sort())
    assert.ok(internalLibraryCategories.includes(title.category) && (internalLibraryBranches as readonly string[]).includes(title.branch) && internalLibraryStatuses.includes(title.status))
    assert.ok(title.publishedYear >= 1988 && title.publishedYear <= 2026)
    assert.ok(Number.isInteger(title.loanCount) && title.loanCount >= 0 && title.loanCount < 420)
    assert.equal(title.dueDate === null, title.status === '대출 가능' || title.status === '정리 중', title.id)
    if (title.dueDate !== null) {
      assert.ok(isDay(title.dueDate))
      assert.ok(internalDayNumber(title.dueDate) >= snapshot - 6 && internalDayNumber(title.dueDate) <= snapshot + 14)
    }
  }
  // Every choice appears, so a filter on any of them finds rows, and a due date is both missing and present.
  for (const category of internalLibraryCategories) assert.ok(titles.some(title => title.category === category), category)
  for (const status of internalLibraryStatuses) assert.ok(titles.some(title => title.status === status), status)
  assert.ok(new Set(titles.map(title => title.title)).size > 300)
  assert.ok(titles.filter(title => title.status === '대출 중' && internalDayNumber(title.dueDate!) < snapshot).length > 0)
})

test('playlist tracks are deterministic and cover every editor type', () => {
  const tracks = createInternalPlaylistTracks()
  assert.equal(tracks.length, internalSubjects.find(subject => subject.id === 'playlist')!.defaultCount)
  assert.deepEqual(createInternalPlaylistTracks(), tracks)
  assert.notDeepEqual(createInternalPlaylistTracks(600, 2), tracks)
  assert.equal(new Set(tracks.map(track => track.id)).size, tracks.length)
  for (const track of tracks) {
    assert.ok(internalPlaylistGenres.includes(track.genre))
    assert.ok(track.bpm >= 60 && track.bpm <= 168 && Number.isInteger(track.bpm))
    assert.ok(track.durationSeconds >= 158 && track.durationSeconds <= 286)
    assert.ok(isDay(track.releasedOn) && track.releasedOn >= '2019-03-01' && track.releasedOn <= '2026-11-27')
    assert.ok(Number.isInteger(track.plays) && track.plays >= 1200)
  }
  for (const genre of internalPlaylistGenres) assert.ok(tracks.some(track => track.genre === genre), genre)
  assert.ok(tracks.some(track => track.explicit) && tracks.some(track => !track.explicit))
  assert.ok(tracks.some(track => track.featured) && tracks.some(track => !track.featured))
  // Listening counts are skewed: the median is far below the mean, as real play counts are.
  const sorted = tracks.map(track => track.plays).sort((a, b) => a - b)
  const mean = sorted.reduce((sum, plays) => sum + plays, 0) / sorted.length
  assert.ok(sorted[sorted.length >> 1]! < mean / 2)
})

test('lodging rooms are deterministic, grouped by unique properties and priced by their kind', () => {
  const rooms = createInternalLodgingRooms()
  assert.deepEqual(createInternalLodgingRooms(), rooms)
  assert.notDeepEqual(createInternalLodgingRooms(120, 2), rooms)
  assert.equal(new Set(rooms.map(room => room.id)).size, rooms.length)
  assert.ok(rooms.length >= 240 && rooms.length <= 360)
  const byProperty = new Map<string, typeof rooms>()
  for (const room of rooms) byProperty.set(room.property, [...(byProperty.get(room.property) ?? []), room])
  assert.equal(byProperty.size, internalSubjects.find(subject => subject.id === 'lodging')!.defaultCount)
  for (const [property, group] of byProperty) {
    // One property is one region, one type and one rating, with distinct room types.
    assert.equal(new Set(group.map(room => `${room.region}/${room.propertyType}/${room.rating}`)).size, 1, property)
    assert.equal(new Set(group.map(room => room.roomType)).size, group.length, property)
  }
  for (const room of rooms) {
    assert.ok(internalLodgingTypes.includes(room.propertyType))
    assert.equal(room.nightlyRate % 1000, 0)
    assert.ok(room.nightlyRate >= 25_000 && room.nightlyRate <= 500_000)
    assert.ok(room.rating >= 3.6 && room.rating <= 4.9)
    assert.ok(room.occupancy >= 18 && room.occupancy <= 98 && room.availableRooms >= 0 && room.capacity >= 1)
  }
  const averageRate = (type: string) => {
    const group = rooms.filter(room => room.propertyType === type)
    return group.reduce((sum, room) => sum + room.nightlyRate, 0) / group.length
  }
  assert.ok(averageRate('게스트하우스') < averageRate('호텔') && averageRate('호텔') < averageRate('리조트'))
  assert.ok(new Set(rooms.map(room => room.region)).size === 6)
  assert.ok(createInternalLodgingRooms(900).length > rooms.length, 'a larger inventory still builds unique property names')
  assert.equal(new Set(createInternalLodgingRooms(900).map(room => room.property)).size, 900)
})

test('the studio timetable is a weekday by time grid with empty cells and consistent bookings', () => {
  const slots = createInternalStudioSchedule()
  assert.deepEqual(createInternalStudioSchedule(), slots)
  assert.notDeepEqual(createInternalStudioSchedule(2), slots)
  assert.deepEqual(slots.map(slot => slot.time), [...internalStudioTimes])
  assert.equal(slots.length, internalSubjects.find(subject => subject.id === 'studio')!.defaultCount)
  const classes = slots.flatMap(slot => slot.classes)
  for (const slot of slots) assert.equal(slot.classes.length, internalStudioDays.length)
  assert.ok(classes.some(entry => entry === null) && classes.some(entry => entry !== null))
  for (const entry of classes) {
    if (entry === null) continue
    assert.ok(entry.booked >= 0 && entry.booked <= entry.capacity && entry.capacity >= 6 && entry.capacity <= 14)
    if (entry.status === '휴강') assert.equal(entry.booked, 0)
    else assert.equal(entry.status, entry.booked === entry.capacity ? '마감' : '예약 가능')
  }
  assert.ok(classes.some(entry => entry?.status === '마감') && classes.some(entry => entry?.status === '예약 가능'))
})

test('the drive tree sums folder sizes, orders parents first and keeps one owner set', () => {
  const roots = createInternalDriveTree()
  assert.deepEqual(createInternalDriveTree(), roots)
  assert.notDeepEqual(createInternalDriveTree(2), roots)
  const rows = flattenInternalDriveTree(roots)
  assert.equal(rows.length, internalSubjects.find(subject => subject.id === 'drive')!.defaultCount)
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length)
  const seen = new Set<string>()
  const byId = new Map(rows.map(row => [row.id, row]))
  for (const row of rows) {
    if (row.parentId !== null) {
      assert.ok(seen.has(row.parentId), `${row.id} precedes its folder`)
      assert.equal(row.depth, byId.get(row.parentId)!.depth + 1)
      assert.equal(byId.get(row.parentId)!.kind, '폴더')
    } else assert.equal(row.depth, 0)
    seen.add(row.id)
    assert.match(row.modifiedAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+09:00$/)
    assert.ok(row.sizeBytes > 0)
  }
  const visit = (nodes: ReturnType<typeof createInternalDriveTree>) => {
    for (const node of nodes) {
      if (node.kind === '폴더') {
        assert.equal(node.sizeBytes, node.children.reduce((sum, child) => sum + child.sizeBytes, 0), node.name)
        assert.equal(node.modifiedAt, node.children.map(child => child.modifiedAt).sort().at(-1), node.name)
        assert.ok(node.children.length > 0)
        visit(node.children)
      } else assert.equal(node.children.length, 0)
    }
  }
  visit(roots)
  assert.ok(new Set(rows.map(row => row.kind)).size >= 6)
  assert.ok(new Set(rows.map(row => row.owner)).size >= 2)
})

test('subject data reads no clock or random source, has no placeholder text, and uses no middle dot', async () => {
  const files = ['internal-subject-library', 'internal-subject-playlist', 'internal-subject-lodging', 'internal-subject-studio', 'internal-subject-drive', 'internal-subjects']
  for (const file of files) {
    const source = await readFile(new URL(`../app/data/${file}.ts`, import.meta.url), 'utf8')
    assert.doesNotMatch(source, /Math\.random|Date\.now|new Date\(\)|\bwindow\b|\bdocument\b|performance\.now/, file)
    assert.ok(!source.includes(middleDot), file)
  }
  const everything = [
    createInternalLibraryTitles(), createInternalPlaylistTracks(), createInternalLodgingRooms(),
    createInternalStudioSchedule(), createInternalDriveTree(), internalSubjects,
  ]
  for (const text of strings(everything)) {
    assert.doesNotMatch(text, placeholders, text)
    assert.ok(!text.includes(middleDot), text)
  }
})
