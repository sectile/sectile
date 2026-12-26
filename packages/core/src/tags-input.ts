import type { InteractionIntent, InteractionStateInput } from './interaction.js'
import { asTransitionRejection, fail, freezeArray, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
} from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'

export interface TagsInputState {
  readonly tags: readonly string[]
  /** The text that is no tag yet. */
  readonly draft: string
  /** The place of the tag that a person stands on, or null while they stand in the text. */
  readonly current: number | null
}

export type TagsInputEvent =
  /** Another text, whatever is in it. */
  | { readonly type: 'input'; readonly value: string }
  /**
   * The text after a person has typed. A comma among the new characters ends a tag: what stands before it is added, and
   * what stands after it is the new text. A tag that cannot be added stays in the text, without the comma.
   */
  | { readonly type: 'type'; readonly value: string }
  /** Adds the value, or the text when there is none. */
  | { readonly type: 'add'; readonly value?: string }
  /** Adds every value that a single `add` would take and skips the others. The text stays when nothing was added. */
  | { readonly type: 'add-all'; readonly values: readonly string[] }
  | { readonly type: 'remove'; readonly index: number }
  | 'remove-current'
  /** Backspace in an empty text. It takes the last tag, and the person stays in the text. */
  | 'remove-last'
  /** Removes every tag at once. The text stays. */
  | 'clear'
  | 'next'
  | 'previous'
  | 'focus-input'
  | { readonly type: 'focus-tag'; readonly index: number }

/** What one change did, or tried to do, to the tags. */
export interface TagsInputChange {
  readonly added: readonly string[]
  readonly removed: readonly string[]
  /** The values that `add-all` could not add. */
  readonly skipped: readonly string[]
}

export type TagsInputCommand =
  | { readonly type: 'focus-tag'; readonly index: number }
  | { readonly type: 'focus-input' }
  | ({ readonly type: 'announce-tags' } & TagsInputChange)

export interface TagsInputPolicies {
  readonly maxTags?: number
  /** Makes a tag from a text. Trims it by default. */
  readonly normalize?: (value: string) => string
  readonly allowDuplicate?: boolean
}

export type TagsInputNormalizer = NonNullable<TagsInputPolicies['normalize']>
export type TagsInputUpdate = MachineUpdate<TagsInputState, TagsInputCommand>

const NONE: readonly string[] = Object.freeze([])

export function createTagsInputState(tags: readonly string[] = [], draft = '', current: number | null = null): TagsInputState {
  return unwrap(tryCreateTagsInputState(tags, draft, current))
}

export function tryCreateTagsInputState(tags: readonly string[] = [], draft = '', current: number | null = null): Result<TagsInputState> {
  // The copy is checked and not the list itself, because a gap in a list is skipped by the check and filled by the copy.
  const own: unknown = Array.isArray(tags) ? freezeArray(tags) : tags
  if (!isTags(own) || typeof draft !== 'string') {
    return fail('construction', 'invalid-tags-input-value', 'Tags input requires non-empty text tags and a text draft.')
  }
  if (current !== null && !isPlace(own, current)) {
    return fail('construction', 'invalid-tags-input-current', 'Tags input current index must identify an existing tag.')
  }
  return ok(Object.freeze({ tags: own, draft, current }))
}

/** Whether an event only moves a person between the tags and the text. */
export function tagsInputIntent(event: TagsInputEvent): InteractionIntent {
  return event === 'next' || event === 'previous' || event === 'focus-input' || (typeof event === 'object' && event.type === 'focus-tag')
    ? 'navigate'
    : 'mutate'
}

export function applyTagsInputEvent(
  state: TagsInputState,
  event: TagsInputEvent,
  policies: TagsInputPolicies = {},
): Result<TagsInputUpdate> {
  const valid = tryCreateTagsInputState(state.tags, state.draft, state.current)
  if (!valid.ok) return asTransitionRejection(valid)
  const { tags, draft, current } = state
  switch (event) {
    case 'focus-input': return focus(state, null)
    case 'next': return focus(state, current === null || current === tags.length - 1 ? null : current + 1)
    case 'previous': return focus(state, tags.length === 0 ? null : current === null ? tags.length - 1 : Math.max(0, current - 1))
    case 'remove-current': return remove(state, current)
    case 'remove-last': return remove(state, tags.length - 1, false)
    case 'clear': return tags.length === 0
      ? createMachineUpdate(state)
      : createMachineUpdate(change(state, { tags: NONE, current: null }), [announce({ removed: tags }), { type: 'focus-input' }])
  }
  if (typeof event === 'object' && event !== null) {
    switch (event.type) {
      case 'focus-tag': return isPlace(tags, event.index) ? focus(state, event.index) : outside()
      case 'remove': return remove(state, event.index)
      case 'input': case 'type':
        if (typeof event.value !== 'string') return fail('transition-rejection', 'invalid-tags-input-draft', 'Tags input draft must be text.')
        return event.type === 'type' ? type(state, event.value, policies) : createMachineUpdate(change(state, { draft: event.value, current: null }))
      case 'add': {
        const { value = draft } = event
        if (typeof value !== 'string') return fail('transition-rejection', 'invalid-tags-input-draft', 'Tags input can only add text.')
        const tag = createAdmission(tags, policies)(value)
        return tag.ok
          ? createMachineUpdate(change(state, { tags: [...tags, tag.value], draft: '', current: null }), [announce({ added: [tag.value] })])
          : tag
      }
      case 'add-all': return addAll(state, event.values, policies)
    }
  }
  return fail('transition-rejection', 'invalid-tags-input-event', 'Tags input event must type, add, remove or move.', { event })
}

/** Decides on one new tag after the other, each together with those that were taken before it. */
function createAdmission(
  tags: readonly string[],
  { normalize, allowDuplicate, maxTags = Infinity }: TagsInputPolicies,
): (value: string) => Result<string> {
  const known = new Set(tags)
  let count = tags.length
  return (value) => {
    const tag = normalize === undefined ? value.trim() : normalize(value)
    if (tag.length === 0) return fail('transition-rejection', 'empty-tag', 'Tags input cannot add an empty tag.')
    if (allowDuplicate !== true && known.has(tag)) {
      return fail('transition-rejection', 'duplicate-tag', 'Tags input does not allow duplicate tags by default.', { value: tag })
    }
    if (count >= maxTags) {
      return fail('resource-rejection', 'max-tags-exceeded', 'Tags input reached its configured tag ceiling.', { maxTags })
    }
    known.add(tag)
    count += 1
    return ok(tag)
  }
}

function addAll(state: TagsInputState, values: unknown, policies: TagsInputPolicies): Result<TagsInputUpdate> {
  if (!Array.isArray(values) || !values.every((value) => typeof value === 'string')) {
    return fail('transition-rejection', 'invalid-tags-input-value', 'Tags input add-all requires text values.')
  }
  const admit = createAdmission(state.tags, policies)
  const added: string[] = [], skipped: string[] = []
  for (const value of values as readonly string[]) {
    const tag = admit(value)
    if (tag.ok) added.push(tag.value)
    else skipped.push(value)
  }
  return createMachineUpdate(
    added.length === 0 ? state : change(state, { tags: [...state.tags, ...added], draft: '', current: null }),
    values.length === 0 ? [] : [announce({ added, skipped })],
  )
}

function type(state: TagsInputState, value: string, policies: TagsInputPolicies): Result<TagsInputUpdate> {
  const { draft } = state, added: string[] = []
  // Only what is new counts: a comma that came in another way, such as with a pasted text, belongs to the text.
  let start = 0, behind = 0
  const shared = Math.min(draft.length, value.length)
  while (start < shared && draft[start] === value[start]) start += 1
  while (behind < shared - start && draft[draft.length - 1 - behind] === value[value.length - 1 - behind]) behind += 1
  let text = value
  if (value.includes(',')) {
    const admit = createAdmission(state.tags, policies)
    for (let comma = text.indexOf(',', start); comma !== -1 && comma < text.length - behind; comma = text.indexOf(',')) {
      const before = text.slice(0, comma), after = text.slice(comma + 1)
      const tag = admit(before)
      if (!tag.ok && tag.error.code !== 'empty-tag') { text = before + after; break }
      if (tag.ok) added.push(tag.value)
      text = after
    }
  }
  return createMachineUpdate(
    change(state, { draft: text, current: null, ...(added.length === 0 ? {} : { tags: [...state.tags, ...added] }) }),
    added.length === 0 ? [] : [announce({ added })],
  )
}

function remove(state: TagsInputState, index: number | null, moves = true): Result<TagsInputUpdate> {
  if (index === null || !isPlace(state.tags, index)) return outside()
  const tags = state.tags.filter((_, place) => place !== index)
  const current = !moves || tags.length === 0 ? null : Math.min(index, tags.length - 1)
  return createMachineUpdate(change(state, { tags, current }), [
    announce({ removed: [state.tags[index] as string] }),
    ...(moves ? [focusCommand(current)] : []),
  ])
}

function focus(state: TagsInputState, current: number | null): Result<TagsInputUpdate> {
  return createMachineUpdate(change(state, { current }), [focusCommand(current)])
}

function focusCommand(current: number | null): TagsInputCommand {
  return current === null ? { type: 'focus-input' } : { type: 'focus-tag', index: current }
}

function announce({ added = NONE, removed = NONE, skipped = NONE }: Partial<TagsInputChange>): TagsInputCommand {
  return { type: 'announce-tags', added: freezeArray(added), removed: freezeArray(removed), skipped: freezeArray(skipped) }
}

function outside(): Result<never> {
  return fail('transition-rejection', 'tags-input-index-outside-domain', 'Tags input requires the place of an existing tag.')
}

function change(
  state: TagsInputState,
  { tags = state.tags, draft = state.draft, current = state.current }: Partial<TagsInputState>,
): TagsInputState {
  return tags === state.tags && draft === state.draft && current === state.current
    ? state
    : Object.freeze({ tags: freezeArray(tags), draft, current })
}

function isTags(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((tag) => typeof tag === 'string' && tag.length > 0)
}

function isPlace(tags: readonly string[], index: unknown): boolean {
  return Number.isSafeInteger(index) && (index as number) >= 0 && (index as number) < tags.length
}

/** What the owner of a tags input holds. */
export interface TagsInputOwnerInput {
  readonly tags?: readonly string[] | undefined
  readonly draft?: string | undefined
}

/**
 * Takes the tags or the text of the owner. A person stays on the tag that they stand on, also when it moves. Where that
 * tag is gone they stand on the one that took its place, then on the last one, then in the text.
 */
export function synchronizeTagsInputState(
  state: TagsInputState,
  { tags = state.tags, draft = state.draft }: TagsInputOwnerInput,
): Result<TagsInputState> {
  if (!isTags(tags) || typeof draft !== 'string') return tryCreateTagsInputState(tags, draft)
  const kept = sameTags(state.tags, tags) ? state.tags : tags
  return ok(change(state, { tags: kept, draft, current: follow(state, kept) }))
}

function follow({ tags: before, current }: TagsInputState, after: readonly string[]): number | null {
  if (current === null || before === after) return current
  // The same text may stand in several places, so the tags around the change tell which of them is meant.
  let start = 0, behind = 0
  const shared = Math.min(before.length, after.length)
  while (start < shared && before[start] === after[start]) start += 1
  while (behind < shared - start && before[before.length - 1 - behind] === after[after.length - 1 - behind]) behind += 1
  if (current < start) return current
  if (current >= before.length - behind) return current + after.length - before.length
  const found = after.indexOf(before[current] as string, start)
  if (found !== -1 && found < after.length - behind) return found
  return after.length === 0 ? null : Math.min(current, after.length - 1)
}

function sameTags(left: readonly string[], right: readonly string[]): boolean {
  return left === right || (left.length === right.length && left.every((tag, index) => tag === right[index]))
}

/** What an owner can change while the control is in use. What it leaves out takes its default. */
export interface TagsInputConfiguration extends InteractionStateInput {
  readonly policies?: TagsInputPolicies
}

/** What the owner holds now. Each value is given exactly when the control was created with it. */
export interface TagsInputControlledValues {
  readonly value?: readonly string[]
  readonly inputValue?: string
}

export interface TagsInputControllerOptions extends TagsInputConfiguration, TagsInputControlledValues {
  readonly defaultValue?: readonly string[]
  readonly defaultInputValue?: string
  readonly onValueChange?: (value: readonly string[]) => void
  readonly onInputValueChange?: (value: string) => void
  /**
   * Hears what a change does to the tags, so that it can be said to a person. An owner that holds the tags may still
   * decide otherwise.
   */
  readonly onAnnounce?: (change: TagsInputChange) => void
}

/** A tags input without a screen. */
export type TagsInputController<Input, Effect> = ConfiguredController<
  TagsInputConfiguration, TagsInputState, TagsInputEvent, Input, Effect, TagsInputControlledValues
>

export function createTagsInputController<Input, Effect>(
  options: TagsInputControllerOptions,
  host: ControlHost<Input, TagsInputEvent, TagsInputCommand, Effect, TagsInputState>,
): Result<TagsInputController<Input, Effect>> {
  const { value, defaultValue, inputValue, defaultInputValue } = options
  const valueControlled = value !== undefined, inputControlled = inputValue !== undefined
  const created: Result<ConfiguredRuntime<
    TagsInputConfiguration, TagsInputPolicies, TagsInputState, TagsInputEvent, Input, Effect, TagsInputControlledValues
  >> = createConfiguredController<
    TagsInputConfiguration, TagsInputPolicies, TagsInputState, TagsInputEvent, TagsInputCommand, Input, Effect, TagsInputControlledValues
  >({
    name: 'tags input',
    prepare: ({ policies = {} }) => ok(policies),
    create: () => tryCreateTagsInputState(value ?? defaultValue, inputValue ?? defaultInputValue),
    values: {
      value: {
        controlled: valueControlled, same: sameTags,
        read: ({ tags }) => tags,
        notify: (tags) => { options.onValueChange?.(tags) },
      },
      inputValue: {
        controlled: inputControlled,
        read: ({ draft }) => draft,
        notify: (draft) => { options.onInputValueChange?.(draft) },
      },
    },
    intent: tagsInputIntent,
    apply: (policies, state, event) => applyTagsInputEvent(state, event, policies),
    reconcile: (_policies, previous, proposed) => {
      const { tags, draft, current } = proposed
      const kept = valueControlled ? previous.tags : tags
      return ok(change(previous, {
        tags: kept,
        draft: inputControlled ? previous.draft : draft,
        // The place counts among the tags that the owner has yet to accept.
        current: current === null || current < kept.length ? current : kept.length === 0 ? null : kept.length - 1,
      }))
    },
    synchronize: (_policies, state, values) => {
      const next = synchronizeTagsInputState(state, { tags: values.value, draft: values.inputValue })
      return next.ok ? createMachineUpdate(next.value) : next
    },
    report: (command) => {
      if (command.type === 'announce-tags') options.onAnnounce?.({ added: command.added, removed: command.removed, skipped: command.skipped })
    },
  }, options, host)
  return created.ok ? ok(Object.freeze(created.value.controller)) : created
}
