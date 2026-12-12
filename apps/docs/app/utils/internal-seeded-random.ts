/**
 * A small seeded generator for documentation data (mulberry32). The same seed gives the same sequence on
 * every run and every platform, so server-rendered markup, hydration and tests agree. Nothing here reads
 * the clock or `Math.random`.
 */
export interface InternalRandom {
  /** A float in [0, 1). */
  next(): number
  /** An integer in [min, max], both included. */
  int(min: number, max: number): number
  /** One item of a non-empty list. */
  pick<Item>(items: readonly Item[]): Item
  /** One item chosen by weight; `weights` pairs with `items` by index. */
  weighted<Item>(items: readonly Item[], weights: readonly number[]): Item
  /** True with the given probability. */
  chance(probability: number): boolean
}

export function createInternalRandom(seed: number): InternalRandom {
  let state = seed >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1))
  return {
    next,
    int,
    pick: items => {
      if (items.length === 0) throw new RangeError('Cannot pick from an empty list.')
      return items[int(0, items.length - 1)]!
    },
    weighted: (items, weights) => {
      let rest = next() * weights.reduce((sum, weight) => sum + weight, 0)
      for (const [index, item] of items.entries()) {
        rest -= weights[index] ?? 0
        if (rest < 0) return item
      }
      return items[items.length - 1]!
    },
    chance: probability => next() < probability,
  }
}

const surnames = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍']
const surnameWeights = [21, 14, 8, 5, 4, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1]
const givenNames = [
  '민준', '서연', '지우', '하윤', '도윤', '서준', '예린', '지호', '수아', '현우', '채원', '유진', '시우', '다은', '준서',
  '소율', '건우', '지안', '은서', '태양', '나연', '재윤', '하린', '승현', '보람', '가온', '윤서', '세아', '민재', '주원',
  '아린', '정우', '유나', '찬희', '소민', '동현', '시현', '리아', '우진', '해인',
]

/** A plausible Korean full name such as `김서연`. */
export function internalPersonName(random: InternalRandom): string {
  return random.weighted(surnames, surnameWeights) + random.pick(givenNames)
}

/** `YYYY-MM-DD` for a day count after 1970-01-01, computed in UTC so no time zone changes it. */
export function internalDay(daysSinceEpoch: number): string {
  return new Date(daysSinceEpoch * 86_400_000).toISOString().slice(0, 10)
}

/** The day count of a `YYYY-MM-DD` date, the inverse of `internalDay`. */
export function internalDayNumber(day: string): number {
  return Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000)
}
