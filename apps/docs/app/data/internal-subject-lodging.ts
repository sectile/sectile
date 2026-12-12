import { createInternalRandom } from '../utils/internal-seeded-random.ts'
import type { InternalSubjectColumn } from './internal-subject-column.ts'

/**
 * DataTreeGrid subject: the room inventory of a stay-booking service. Rooms group by region, property type
 * and property, and the numeric columns aggregate (average rate, remaining rooms, average rating).
 */
export const internalLodgingTypes = ['호텔', '펜션', '게스트하우스', '리조트', '한옥 스테이'] as const

export type InternalLodgingType = (typeof internalLodgingTypes)[number]

export interface InternalLodgingRoom {
  readonly id: string
  readonly region: string
  readonly propertyType: InternalLodgingType
  readonly property: string
  readonly roomType: string
  /** Won per night, a multiple of 1,000. */
  readonly nightlyRate: number
  /** Guests the room sleeps. */
  readonly capacity: number
  readonly availableRooms: number
  /** Share of the next 30 nights already booked, 0 to 100. */
  readonly occupancy: number
  /** Guest rating of the property with one decimal, 3.6 to 4.9. */
  readonly rating: number
}

export const internalLodgingColumns: readonly InternalSubjectColumn<keyof InternalLodgingRoom & string>[] = [
  { id: 'region', label: '지역', kind: 'select', capabilities: ['sort', 'filter', 'group'] },
  { id: 'propertyType', label: '숙소 유형', kind: 'select', options: internalLodgingTypes, capabilities: ['sort', 'filter', 'group'] },
  { id: 'property', label: '숙소', kind: 'text', capabilities: ['sort', 'filter', 'group'] },
  { id: 'roomType', label: '객실', kind: 'text', capabilities: ['sort', 'filter'] },
  { id: 'nightlyRate', label: '1박 요금', kind: 'number', unit: '원', capabilities: ['sort', 'filter', 'aggregate'] },
  { id: 'capacity', label: '최대 인원', kind: 'number', unit: '명', capabilities: ['sort', 'filter'] },
  { id: 'availableRooms', label: '잔여 객실', kind: 'number', unit: '실', capabilities: ['sort', 'filter', 'aggregate'] },
  { id: 'occupancy', label: '예약률', kind: 'number', unit: '%', capabilities: ['sort', 'filter', 'aggregate'] },
  { id: 'rating', label: '평점', kind: 'number', capabilities: ['sort', 'filter', 'aggregate'] },
]

/** Properties of the default inventory; each has two or three room types. */
export const internalLodgingPropertyCount = 120

const regions: Readonly<Record<string, { places: readonly string[]; types: readonly InternalLodgingType[] }>> = {
  서울: { places: ['서촌', '성수', '연남', '이태원', '종로', '잠실'], types: ['호텔', '게스트하우스', '한옥 스테이'] },
  부산: { places: ['해운대', '광안리', '송정', '남포동'], types: ['호텔', '리조트', '게스트하우스'] },
  제주: { places: ['애월', '성산', '서귀포', '협재'], types: ['펜션', '리조트', '게스트하우스', '호텔'] },
  강원: { places: ['속초', '강릉', '양양', '평창'], types: ['펜션', '리조트', '호텔'] },
  경북: { places: ['경주', '안동', '포항'], types: ['한옥 스테이', '호텔', '펜션'] },
  전남: { places: ['여수', '순천', '담양', '완도'], types: ['펜션', '한옥 스테이', '리조트'] },
}

const regionNames = Object.keys(regions)

const regionWeights = [24, 18, 22, 16, 10, 10]

const descriptors = ['바다', '숲', '노을', '달', '소나무', '돌담', '정원', '언덕', '파도', '별빛', '구름']

const suffixes: Readonly<Record<InternalLodgingType, string>> = {
  호텔: '호텔', 펜션: '펜션', 게스트하우스: '게스트하우스', 리조트: '리조트', '한옥 스테이': '한옥',
}

/** Room types of each property type with the guests each sleeps and its place in the rate range (0 cheapest, 1 dearest). */
const rooms: Readonly<Record<InternalLodgingType, readonly (readonly [string, number, number])[]>> = {
  호텔: [['스탠다드 더블', 2, 0], ['디럭스 트윈', 3, 0.45], ['프리미어 스위트', 4, 1]],
  펜션: [['커플 스튜디오', 2, 0], ['온돌 패밀리', 5, 0.5], ['복층 독채', 8, 1]],
  게스트하우스: [['도미토리 6인', 1, 0], ['여성 전용 4인', 1, 0.2], ['프라이빗 더블', 2, 1]],
  리조트: [['가든 빌라', 4, 0], ['패밀리 코너', 5, 0.55], ['오션뷰 스위트', 4, 1]],
  '한옥 스테이': [['안채 온돌', 3, 0], ['별채 가족실', 5, 0.55], ['사랑채 독채', 6, 1]],
}

const rateRange: Readonly<Record<InternalLodgingType, readonly [number, number]>> = {
  호텔: [89_000, 260_000], 펜션: [120_000, 350_000], 게스트하우스: [28_000, 98_000], 리조트: [150_000, 480_000], '한옥 스테이': [130_000, 300_000],
}

/** Deterministic: the same property count and seed always give the same rooms. */
export function createInternalLodgingRooms(propertyCount = internalLodgingPropertyCount, seed = 1117): readonly InternalLodgingRoom[] {
  const random = createInternalRandom(seed)
  const result: InternalLodgingRoom[] = []
  const names = new Set<string>()
  for (let index = 0; index < propertyCount; index++) {
    const region = random.weighted(regionNames, regionWeights)
    const { places, types } = regions[region]!
    const propertyType = random.pick(types)
    let property = `${random.pick(places)} ${random.pick(descriptors)} ${suffixes[propertyType]}`
    // Two properties never share a name, so a group is one property.
    for (let branch = 2; names.has(property); branch++) property = `${property.replace(/ \d+호점$/, '')} ${branch}호점`
    names.add(property)
    const rating = Math.round((3.6 + random.next() ** 0.7 * 1.3) * 10) / 10
    const [lowest, highest] = rateRange[propertyType]
    const grade = random.next()
    const offered = rooms[propertyType].slice(0, random.int(2, 3))
    for (const [roomType, capacity, position] of offered) {
      const base = lowest + (highest - lowest) * (0.25 * grade + 0.75 * position)
      result.push({
        id: `room-${String(result.length + 1).padStart(4, '0')}`,
        region,
        propertyType,
        property,
        roomType,
        nightlyRate: Math.round(base / 1000) * 1000,
        capacity,
        availableRooms: random.int(0, propertyType === '게스트하우스' ? 12 : 6),
        occupancy: random.int(18, 98),
        rating,
      })
    }
  }
  return result
}
