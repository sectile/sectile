/** Controls that only show what their owner holds, such as meters and progress. */
import type { Result, TiePolicy } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import { getNearestTick, type ExactRatio } from '@sectile/core/range'
import { createRevisionSnapshot, type RevisionSnapshot } from '@sectile/core/revision'

export interface TerminalReadout<State, Values, Plan, Tie = void> {
  getSnapshot(): RevisionSnapshot<State>
  syncControlledValues(values: Values): Result<RevisionSnapshot<State>>
  /** How a line of `width` cells shows the state. */
  getRenderPlan(width: number, tiePolicy?: Tie): Result<Plan>
}

/** `project` gets a width that is a number of cells. */
export interface TerminalReadoutRules<State, Values, Plan, Tie> {
  readonly name: string
  create(values: Values): Result<State>
  project(state: State, width: number, tiePolicy: Tie | undefined): Result<Plan>
}

export function tryCreateReadout<State, Values, Plan, Tie = void>(
  options: Values & { readonly onUpdate?: () => void },
  { name, create, project }: TerminalReadoutRules<State, Values, Plan, Tie>,
): Result<FacadeConnection<TerminalReadout<State, Values, Plan, Tie>>> {
  return createFacadeConnection(options, ({ onUpdate }: typeof options): Result<TerminalReadout<State, Values, Plan, Tie>> => {
    const initial = create(options)
    if (!initial.ok) return initial
    let snapshot = createRevisionSnapshot(initial.value)
    return {
      ok: true,
      value: {
        getSnapshot: () => snapshot,
        syncControlledValues: (values) => {
          const next = create(values)
          if (!next.ok) return next
          if (snapshot.revision === Number.MAX_SAFE_INTEGER) return revisionCeiling(name)
          const taken = snapshot = createRevisionSnapshot(next.value, snapshot.revision + 1)
          onUpdate?.()
          return { ok: true, value: taken }
        },
        getRenderPlan: (width, tiePolicy) => Number.isSafeInteger(width) && width >= 0
          ? project(snapshot.state, width, tiePolicy)
          : refuse('invalid-count', `A ${name} is shown in a number of cells.`, { width }),
      },
    }
  })
}

/** How many of the cells a ratio fills. The policy decides between two numbers that are equally near. */
export function countFilledCells(ratio: ExactRatio, width: number, tiePolicy: TiePolicy = 'lower'): Result<number> {
  const filled = getNearestTick(ratio, width, tiePolicy)
  return filled === null
    ? refuse('invalid-boundary', 'The tie policy is lower, upper or even-tick.', { tiePolicy })
    : { ok: true, value: filled }
}

function refuse(code: 'invalid-count' | 'invalid-boundary', message: string, details: Readonly<Record<string, unknown>>): Result<never> {
  return { ok: false, error: { class: 'construction', code, message, details } }
}

function revisionCeiling(name: string): Result<never> {
  return {
    ok: false,
    error: {
      class: 'resource-rejection',
      code: 'revision-ceiling-reached',
      message: `The revision of a ${name} cannot go beyond the safe integers.`,
    },
  }
}
