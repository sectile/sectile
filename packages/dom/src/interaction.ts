/**
 * Who has a key that reaches several controls, and whether the focus is in a control. A host that renders its own
 * elements asks the same questions as the connections of this package.
 */
export { ownsKey, takesKey, usesKey } from './interaction/keyboard.js'
export type { KeyboardInput, ReadingDirection } from './interaction/keyboard.js'
export { holdsFocus, leavesRoot, watchFocusTurn } from './internal/focus-loss.js'
