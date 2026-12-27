/** What a control that takes one choice or several gives to the application and gets from it. */
import type { DefineSetupFnComponent, EmitsOptions, EmitsToProps, PropType, PublicProps, SlotsType } from 'vue'
import { sameIDs } from './collection.js'

export type SelectionMode = 'single' | 'multiple'

/**
 * One choice is the identity of its item, or null while nothing is chosen. Several are a list, which is empty while
 * nothing is chosen. A mode that is known only while the application runs gives either of them.
 */
export type SelectionValue<Mode extends SelectionMode = SelectionMode, ID extends string = string> =
  Mode extends 'multiple' ? readonly ID[] : ID | null

export const selectionValueProp = { type: [String, Array] as PropType<SelectionValue>, default: undefined }

/**
 * The identities of a value of either mode. No item has an empty identity, so the empty text that a model of a form often
 * starts with also stands for no choice. A control of one choice keeps the first of several, and says so to its owner.
 */
export function selectionIDs(value: SelectionValue | undefined): readonly string[] {
  return value === undefined || value === null || value === '' ? [] : Array.isArray(value) ? value : [value as string]
}

export function selectionValue<Mode extends SelectionMode>(ids: readonly string[], mode: Mode): SelectionValue<Mode> {
  return (mode === 'single' ? ids[0] ?? null : ids) as SelectionValue<Mode>
}

export function sameSelectionValue(left: unknown, right: unknown): boolean {
  return Array.isArray(left) && Array.isArray(right) ? sameIDs(left, right) : left === right
}

/** The props of a component whose types follow what the application gives to it. */
export type TypedProps<Props, Emits extends EmitsOptions> = Props & PublicProps & EmitsToProps<Emits>
export type TypedInstance<Props extends Record<string, any>, Emits extends EmitsOptions, Slots extends Record<string, any>, Expose = unknown> =
  Omit<InstanceType<DefineSetupFnComponent<Props, Emits, SlotsType<Slots>>>, '$props'> & Expose & { readonly $props: TypedProps<Props, Emits> }
