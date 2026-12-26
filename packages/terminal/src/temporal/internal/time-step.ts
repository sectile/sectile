import { addTimeMilliseconds, type TimeFieldPolicies, type TimeValue } from '@sectile/temporal/time-field'
import type { TerminalKeyboardInput } from '../../keyboard.js'

/** The time of a picker after Alt with the up or down key, or null for any other key. A terminal has no field for it. */
export function steppedTime({ key, altKey, ctrlKey }: TerminalKeyboardInput, time: TimeValue, policies: TimeFieldPolicies = {}): TimeValue | null {
  if (altKey !== true || ctrlKey === true || (key !== 'up' && key !== 'down')) return null
  const stepped = addTimeMilliseconds(time, (policies.step?.minute ?? 1) * (key === 'up' ? 60_000 : -60_000))
  return stepped.ok ? stepped.value : null
}
