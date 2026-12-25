/** Finds an item by the text that a person types while the control has the focus. */
import { fail, ok } from './internal/kernel/foundation.js'
import { repeatedLetter, typedTextMatcher } from './internal/kernel/typed-text.js'
import { unwrap } from './result.js'
import type { Result, StableID } from './shared.js'
import type { Sequence } from './structures/sequence.js'

/** How the names of items are searched. */
export interface TypeaheadRules {
  /**
   * Whether a name answers to the typed text, for a language or a set of names with a rule of its own. Defaults to
   * `matchesTypedText`.
   */
  readonly matches?: (name: string, typed: string) => boolean
  /** How long the typed text waits for the next key. Defaults to 1000. */
  readonly timeoutMs?: number
  /** The time in milliseconds. Defaults to `Date.now`. */
  readonly now?: () => number
}

export interface TypeaheadOptions<ID extends StableID = StableID> extends TypeaheadRules {
  /** The name of an item as a person reads it. */
  readonly textValue: (id: ID) => string
  /** What has been typed so far, for a control that takes the place of an earlier one while a person types. */
  readonly session?: TypeaheadSession
}

/** What a person has typed so far. */
export interface TypeaheadSession {
  readonly text: string
  readonly typedAt: number
}

/** The items that are searched, in their order. */
export interface TypeaheadScope<ID extends StableID = StableID> {
  readonly items: Pick<Sequence<ID>, 'size' | 'at' | 'indexOf'>
  readonly current: ID | null
  readonly eligible?: ((id: ID) => boolean) | undefined
  /** The largest number of items to look at. */
  readonly maxScan?: number | undefined
}

export interface TypedKey {
  readonly text: string
  /** Whether the key has an action of its own, as Space has. Such a key is text only while a person is typing a name. */
  readonly acts?: boolean
}

export interface Typeahead<ID extends StableID = StableID> {
  /**
   * Adds a key to the typed text and finds the item that it leads to. Fails with `typeahead-no-match` when there is
   * none. Null when the key is no text now and does what it does otherwise.
   *
   * The text ends with a pause, with `end`, and with a key like Space that leads to no name: pressed again, it acts.
   */
  type(key: TypedKey, scope: TypeaheadScope<ID>): Result<ID> | null
  /** Forgets the typed text, as a key that does something else asks for. */
  end(): void
}

const maxTypedLength = 256

/**
 * Whether a name begins with the typed text, letter by letter and the same in every language.
 *
 * Case, width, the size of a kana and invisible characters make no difference. A mark that was not typed is forgiven,
 * so `e` finds `É`, `l` finds `Ł`, and Arabic and Hebrew are found without their points; a mark that was typed has to be
 * there. Hangul is compared by the keys that make it, and a text of nothing but initial consonants also finds the names
 * with these initials.
 */
export function matchesTypedText(name: string, typed: string): boolean {
  return typedTextMatcher(typed)(name)
}

/**
 * The item that the whole typed text leads to, or null.
 *
 * One letter goes on to the next name. A longer text stays at the current item as long as that answers to it. The same
 * letter typed again leads to a name that begins with all of them, and goes on to the next name with one of them when
 * there is none.
 */
export function findTypeaheadMatch<ID extends StableID>(
  text: string,
  { items, current, eligible, maxScan = Number.MAX_SAFE_INTEGER }: TypeaheadScope<ID>,
  { textValue, matches }: Pick<TypeaheadOptions<ID>, 'textValue' | 'matches'>,
): Result<ID | null> {
  if (!Number.isSafeInteger(maxScan) || maxScan < 0) {
    return fail('resource-rejection', 'invalid-scan-ceiling', 'Typeahead maxScan must be a non-negative safe integer.')
  }
  const matcher = (typed: string): ((name: string) => boolean) =>
    matches === undefined ? typedTextMatcher(typed) : name => matches(name, typed)
  const size = items.size, letter = repeatedLetter(text)
  const single = text.length === (text.codePointAt(0)! > 0xffff ? 2 : 1)
  const whole = single ? null : matcher(text)
  const one = single ? matcher(text) : letter === null ? null : matcher(letter)
  if (text === '' || size === 0) return ok(null)
  const place = current === null ? null : items.indexOf(current)
  let next: ID | null = null
  let stays = false
  for (let offset = 0; offset < size; offset++) {
    if (offset === maxScan) {
      return fail('resource-rejection', 'scan-ceiling-reached',
        'Typeahead reached maxScan before its result was determined.', { maxScan })
    }
    const id = items.at(((place ?? 0) + offset) % size) as ID
    if (eligible?.(id) === false) continue
    const name = textValue(id)
    if (whole?.(name) === true) return ok(id)
    if (one === null || next !== null || !one(name)) continue
    // One letter leaves the current item, unless there is no other.
    if (offset === 0 && place !== null) stays = true
    else if (whole === null) return ok(id)
    else next = id
  }
  return ok(next ?? (stays ? current : null))
}

export function createTypeaheadSession(): TypeaheadSession {
  return { text: '', typedAt: Number.NEGATIVE_INFINITY }
}

export function createTypeahead<ID extends StableID>(options: TypeaheadOptions<ID>): Typeahead<ID> {
  return unwrap(tryCreateTypeahead(options))
}

export function tryCreateTypeahead<ID extends StableID>(options: TypeaheadOptions<ID>): Result<Typeahead<ID>> {
  const { textValue, matches, timeoutMs = 1000, now = Date.now } = options
  if (typeof textValue !== 'function') {
    return fail('construction', 'invalid-typeahead-text-value', 'Typeahead requires a textValue function.')
  }
  if (matches !== undefined && typeof matches !== 'function') {
    return fail('construction', 'invalid-typeahead-matches', 'Typeahead matches must be a function.')
  }
  if (!Number.isFinite(timeoutMs) || timeoutMs < 0) {
    return fail('construction', 'invalid-typeahead-timeout', 'Typeahead timeout must be a non-negative finite number.')
  }
  const session: { text: string; typedAt: number } = options.session ?? createTypeaheadSession()
  return ok(Object.freeze({
    type: ({ text, acts = false }: TypedKey, scope: TypeaheadScope<ID>): Result<ID> | null => {
      const time = now(), pause = time - session.typedAt
      const runs = session.text !== '' && pause >= 0 && pause <= timeoutMs
      if (text === '' || ((acts || text === ' ') && !runs)) return null
      session.text = runs && session.text.length + text.length <= maxTypedLength ? session.text + text : text
      session.typedAt = time
      const typed = session.text, found = findTypeaheadMatch(typed, scope, options)
      if (!found.ok) return found
      if (found.value !== null) return ok(found.value)
      if (acts || text === ' ') session.text = ''
      return fail('transition-rejection', 'typeahead-no-match', 'No available item answers to the typed text.', { typed })
    },
    end: () => { session.text = '' },
  }))
}
