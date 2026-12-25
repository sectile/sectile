import { createInternalStudioSchedule, internalStudioDays, type InternalStudioDay } from '~/data/internal-subject-studio'

/** A class of the studio that still has a place, as its service would answer it. Documentation-only. */
export interface InternalStudioOpening {
  readonly id: string
  readonly time: string
  readonly name: string
  readonly instructor: string
  readonly left: number
}

/** The classes of one weekday that a member can still reserve, from a start time on. */
export function internalStudioOpenings(day: string, from = '00:00'): readonly InternalStudioOpening[] {
  const column = internalStudioDays.indexOf(day as InternalStudioDay)
  return createInternalStudioSchedule().flatMap(({ id, time, classes }) => {
    const entry = classes[column]
    if (!entry || entry.status !== '예약 가능' || time < from) return []
    return [{ id, time, name: entry.className, instructor: entry.instructor, left: entry.capacity - entry.booked }]
  })
}
