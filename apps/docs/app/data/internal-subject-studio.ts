import { createInternalRandom, internalPersonName } from '../utils/internal-seeded-random.ts'
import type { InternalSubjectColumn } from './internal-subject-column.ts'

/**
 * Grid subject: the weekly class timetable of a yoga and Pilates studio. Rows are start times and columns are
 * weekdays, so the grid is a true two-axis surface where every cell is a class a member can reserve, and a
 * cell may be empty.
 */
export const internalStudioDays = ['월', '화', '수', '목', '금', '토', '일'] as const

export const internalStudioTimes = ['06:30', '07:30', '09:30', '10:30', '12:10', '17:30', '19:00', '20:10', '21:10'] as const

export type InternalStudioDay = (typeof internalStudioDays)[number]

export type InternalStudioStatus = '예약 가능' | '마감' | '휴강'

export interface InternalStudioClass {
  readonly className: string
  readonly instructor: string
  readonly capacity: number
  readonly booked: number
  readonly status: InternalStudioStatus
}

export interface InternalStudioSlot {
  readonly id: string
  readonly time: (typeof internalStudioTimes)[number]
  /** One entry per weekday in `internalStudioDays` order; null where the studio runs no class. */
  readonly classes: readonly (InternalStudioClass | null)[]
}

export const internalStudioColumns: readonly InternalSubjectColumn[] = [
  { id: 'time', label: '시작', kind: 'text' },
  ...internalStudioDays.map((day): InternalSubjectColumn => ({ id: day, label: `${day}요일`, kind: 'text' })),
]

const classNames = ['빈야사 요가', '하타 요가', '리포머 필라테스', '매트 필라테스', '코어 스트레칭', '아쉬탕가', '임산부 요가', '체형 교정 필라테스', '모닝 플로우']

/** Deterministic: the same seed always gives the same timetable. */
export function createInternalStudioSchedule(seed = 611): readonly InternalStudioSlot[] {
  const random = createInternalRandom(seed)
  const instructors = Array.from({ length: 6 }, () => internalPersonName(random))
  return internalStudioTimes.map((time, row): InternalStudioSlot => ({
    id: `slot-${time.replace(':', '')}`,
    time,
    classes: internalStudioDays.map((_, day): InternalStudioClass | null => {
      const weekend = day >= 5
      const morning = row < 5
      // Weekends keep only the morning classes; the lunchtime slot runs on weekdays only.
      if (weekend && !morning) return null
      if (row === 4 && day >= 4) return null
      if (!random.chance(weekend ? 0.7 : 0.85)) return null
      const capacity = random.int(6, 14)
      const cancelled = random.chance(0.03)
      const booked = cancelled ? 0 : Math.min(capacity, Math.round(capacity * (0.35 + random.next() * 0.75)))
      return {
        className: random.pick(classNames),
        instructor: random.pick(instructors),
        capacity,
        booked,
        status: cancelled ? '휴강' : booked >= capacity ? '마감' : '예약 가능',
      }
    }),
  }))
}
