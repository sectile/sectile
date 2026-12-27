/** What the choice controls of this package share: the value of their owner, their items, their keys and their focus. */
import { camelize, computed, onScopeDispose, shallowRef, watch, type ComputedRef, type Ref, type ShallowRef, type WatchSource } from 'vue'
import type { Result } from '@sectile/core'
import type { ListboxState } from '@sectile/core/listbox'
import type { RevisionResult, RevisionSnapshot } from '@sectile/core/revision'
import { stableIDToken } from '@sectile/dom/identity'
import { holdsFocus, leavesRoot, ownsKey, usesKey, watchFocusTurn, type KeyboardInput } from '@sectile/dom/interaction'
import { expect, keepIDs, projectActiveItem, reconcileCollectionState } from './collection.js'
import { focusedElementOf } from './focus.js'
import { followHighlight, type OwnedHighlight } from './highlight.js'
import { useNextTickTask } from './scheduled-task.js'

export type ChoiceSnapshot = RevisionSnapshot<ListboxState<string>>

/** What a new controller starts from. */
export interface ChoiceSeed {
  readonly controlled: boolean
  readonly items: readonly string[]
  readonly disabledItems: readonly string[]
  readonly selected: readonly string[]
  /** Where the person is, which the owner holds or the control itself. */
  readonly highlight: { readonly highlightedValue: string | null } | { readonly defaultHighlightedValue: string | null }
  /** The value to report for a choice of the person. It also has what the person cannot see yet. */
  readonly report: (selected: readonly string[]) => readonly string[]
}

/** What an update of the owner gives besides the value. */
export interface ChoiceSync {
  readonly focused: boolean
  readonly highlightedValue?: string | null
}

export interface ChoiceControlOptions<Controller> {
  readonly items: () => readonly string[]
  readonly disabledItems: () => readonly string[]
  readonly multiple: () => boolean
  /** What the owner holds, or undefined for a control that keeps the value itself. */
  readonly owned: () => readonly string[] | undefined
  readonly initial: readonly string[]
  /** Left out by a control that says nothing of where the person is. */
  readonly highlight?: OwnedHighlight
  /** What else a controller is made from. A change makes a new one. */
  readonly configuration: readonly WatchSource[]
  readonly root: Readonly<Ref<HTMLElement | null>>
  readonly create: (seed: ChoiceSeed) => Result<Controller>
  /** Gives the controller what its owner holds. `selected` is undefined for a value that the control keeps itself. */
  readonly sync: (controller: Controller, selected: readonly string[] | undefined, rest: ChoiceSync) => Result<unknown>
  /** Tells the owner that the items took something from its value. */
  readonly propose: (selected: readonly string[]) => void
  /** Whether one item is always chosen, as with tabs. The current item then takes the place of one that left. */
  readonly always?: boolean
  /** Runs before changed items or a changed configuration replace the controller. What it returns runs after that. */
  readonly replacing?: () => () => void
}

export interface ChoiceControl<Controller> {
  readonly controlled: boolean
  /** Whether the owner holds the highlight. */
  readonly placed: boolean
  /** Equal lists that a wrapper builds in each render count as one. */
  readonly items: ComputedRef<readonly string[]>
  readonly disabledItems: ComputedRef<ReadonlySet<string>>
  readonly controller: Readonly<ShallowRef<Controller>>
  readonly snapshot: Readonly<ShallowRef<ChoiceSnapshot>>
  readonly root: Readonly<Ref<HTMLElement | null>>
  /** Shows what the controller holds after an event. */
  accept(): void
  /** Returns to the value of the owner, or to the first value of a control that keeps its own. */
  reset(): void
  /** Puts the cursor where a new visit starts. */
  rest(): void
}

/**
 * Keeps one controller in step with the props. One watcher reads the value together with the items, so the order in
 * which a template names them does not matter. A value whose item is not there yet shows as nothing chosen and stays
 * with its owner; only an item that leaves takes its value along. A person replaces it by choosing another single
 * value, and never by choosing one of several. A highlight that the owner holds waits for its item in the same way.
 */
export function useChoiceControl<Controller extends { getSnapshot(): ChoiceSnapshot }>(
  options: ChoiceControlOptions<Controller>,
): ChoiceControl<Controller> {
  const { highlight } = options
  const items = computed<readonly string[]>((previous) => keepIDs(previous, options.items()))
  const known = computed(() => new Set(items.value))
  const disabledList = computed<readonly string[]>((previous) =>
    keepIDs(previous, options.disabledItems().filter((id) => known.value.has(id))))
  const owned = computed<readonly string[] | undefined>((previous) => {
    const next = options.owned()
    return next === undefined ? undefined : keepIDs(previous, next)
  })
  const controlled = owned.value !== undefined, placed = highlight?.controlled === true
  let awaited: readonly string[] = []
  /** Whether the application started the control without a highlight, and nobody has come yet. */
  let vacant = !placed && highlight?.initial === null

  /** `place` is where the person is. Without it the control picks where a visit starts. */
  const settle = (selected: readonly string[], place: string | null | undefined, previousItems: readonly string[]) => {
    const settled = reconcileCollectionState(items.value, selected, place ?? null, disabledList.value,
      options.multiple() ? 'multiple' : 'single', { previousItems })
    awaited = settled.awaited
    const replacement = options.always === true && settled.selected.length === 0 && awaited.length === 0
      && (!controlled || settled.selectionChanged) ? settled.current : null
    const followed = placed && place !== undefined
      ? followHighlight(place, { has: (id) => known.value.has(id), had: (id) => previousItems.includes(id) }, settled.current)
      : undefined
    const current = followed !== undefined ? followed.current : place === null && vacant ? null : settled.current
    return {
      ...settled, selected: replacement === null ? settled.selected : [replacement], current,
      moved: followed?.left ?? (placed && current !== highlight.held()),
    }
  }
  type Settled = ReturnType<typeof settle>
  const connect = ({ selected, current }: Pick<Settled, 'selected' | 'current'>): Controller => expect(options.create({
    controlled, items: items.value, disabledItems: disabledList.value, selected,
    highlight: placed ? { highlightedValue: current } : { defaultHighlightedValue: current },
    report: (value) => options.multiple() && awaited.length > 0 ? [...value, ...awaited] : value,
  }))
  const controller = shallowRef(connect(settle(owned.value ?? options.initial, placed ? highlight.held() : highlight?.initial, []))) as ShallowRef<Controller>
  const snapshot = shallowRef(controller.value.getSnapshot())

  const show = (): void => {
    snapshot.value = controller.value.getSnapshot()
    if (snapshot.value.state.cursor.current !== null) vacant = false
  }
  const replace = (settled: Settled): void => {
    controller.value = connect(settled)
    show()
  }
  const place = (): string | null => placed ? highlight.held() : snapshot.value.state.cursor.current
  const enter = (settled: Settled): void => {
    replace(settled)
    if (settled.moved) highlight?.tell(settled.current)
  }
  const focused = (): boolean => holdsRootFocus(options.root.value)

  const synchronize = (): void => {
    const selected = controlled && owned.value !== undefined ? settle(owned.value, place(), items.value).selected : undefined
    if (selected === undefined && !placed) return
    const id = place()
    expect(options.sync(controller.value, selected, {
      focused: focused(), ...(placed ? { highlightedValue: id !== null && known.value.has(id) ? id : null } : {}),
    }))
    show()
  }
  const rebuild = (previousItems: readonly string[]): void => {
    const replaced = options.replacing?.()
    const { selected: previous } = snapshot.value.state.selection
    const settled = settle(owned.value ?? [...previous, ...awaited], place(), previousItems)
    // The next visit enters at a newly chosen item, unless the focus is here already or the owner says where it is.
    const chosen = settled.selected[0]
    const enters = !placed && !options.multiple() && chosen !== undefined && chosen !== previous[0]
      && !disabledList.value.includes(chosen) && !focused()
    replace(enters ? { ...settled, current: chosen } : settled)
    replaced?.()
    if (controlled && settled.selectionChanged) options.propose([...settled.selected, ...settled.awaited])
    if (settled.moved) highlight?.tell(settled.current)
  }
  watch([items, disabledList, options.multiple, ...options.configuration, owned, () => highlight?.held()], (next, previous) => {
    const values = next.length - 2
    if (next.every((source, index) => index >= values || source === previous[index])) synchronize()
    else rebuild(previous[0] as readonly string[])
  })

  return {
    controlled, placed, items, controller, snapshot, root: options.root,
    disabledItems: computed(() => new Set(disabledList.value)),
    accept: () => {
      const { selection } = snapshot.value.state
      show()
      if (!options.multiple() && snapshot.value.state.selection !== selection) awaited = []
    },
    reset: () => { enter(settle(owned.value ?? options.initial, undefined, [])) },
    rest: () => { enter(settle([...snapshot.value.state.selection.selected, ...awaited], undefined, [])) },
  }
}

interface RovingChoiceController<Event> {
  available(id: string): boolean
  getSnapshot(): ChoiceSnapshot
  handleKeyboardInput(input: KeyboardInput): RevisionResult<ListboxState<string>, { readonly type: string }>
  handleEvent(event: Event): RevisionResult<ListboxState<string>, { readonly type: string }>
}

export interface RovingChoiceOptions<Event> {
  readonly control: ChoiceControl<RovingChoiceController<Event>>
  /** The attribute that holds the identity of an item, and the selector of the element that holds the items. */
  readonly parts: { readonly item: `data-${string}`; readonly root: string }
  /** The event of a click on an item. */
  readonly press: (id: string) => Event
  /** The event of the focus that landed on an item. */
  readonly enter: (id: string) => Event
  /** The event of the focus that left, when the next visit starts somewhere else. */
  readonly leave?: Event
  /** Moves the focus to the current item, if it still may then. Defaults to doing so once the items are rendered. */
  readonly focus?: (root: HTMLElement, mayFocus: () => boolean) => void
}

export interface RovingChoice {
  /** What the element that holds the items listens to. */
  readonly listeners: {
    onKeydown(event: KeyboardEvent): void
    onKeyup(event: KeyboardEvent): void
    onFocusout(event: FocusEvent): void
  }
  readonly press: (id: string, event: MouseEvent) => void
  readonly enter: (id: string) => void
  /** The item that Tab reaches: the current one, or one that can be used while there is none. */
  readonly tabStop: () => string | null
  readonly isTabStop: (id: string) => boolean
}

/** Items with one tab stop, as radios, tabs and toggles are. The cursor follows the focus and the focus the cursor. */
export function useRovingChoice<Event>(options: RovingChoiceOptions<Event>): RovingChoice {
  const { control, parts } = options
  let alive = true
  onScopeDispose(() => { alive = false })
  const itemSelector = `[${parts.item}]`
  // Several moves before the items are rendered end at one place, which gets the focus once.
  let pending: { readonly root: HTMLElement; readonly mayFocus: () => boolean } | null = null
  const settleFocus = useNextTickTask(() => {
    const turn = pending, id = control.snapshot.value.state.cursor.current
    pending = null
    if (turn === null || id === null || !control.controller.value.available(id) || !turn.mayFocus()) return
    findRovingItem(turn.root, parts, id)?.focus()
  })
  const focus = options.focus ?? ((root: HTMLElement, mayFocus: () => boolean): void => { pending = { root, mayFocus }; settleFocus.schedule() })
  /** The own item that holds the target. An item of a control inside this one is not. */
  const itemOf = (root: Element, target: EventTarget | null): Element | null => {
    const item = (target as Element | null)?.closest?.(itemSelector) ?? null
    return item !== null && item.closest(parts.root) === root ? item : null
  }
  /** A `key` moves the focus when it moves the cursor, a `click` always, and an event without a root never. */
  const run = (
    root: HTMLElement | null | undefined,
    source: 'key' | 'click',
    handle: (controller: RovingChoiceController<Event>) => RevisionResult<ListboxState<string>, { readonly type: string }>,
  ): RevisionResult<ListboxState<string>, { readonly type: string }> => {
    let result: RevisionResult<ListboxState<string>, { readonly type: string }>
    const mayFocus = root == null ? undefined : watchFocusTurn(root, source === 'click')
    // An accepted event shows also when a callback of the application fails.
    try { result = handle(control.controller.value) }
    finally { control.accept() }
    if (!result.ok) return result
    if (root != null && mayFocus !== undefined && (source === 'click' || result.commands.some(({ type }) => type.startsWith('focus-')))) focus(root, mayFocus)
    return result
  }
  // The owner of the highlight can move it while the person is at an item, who then goes along.
  if (control.placed) watch(() => control.snapshot.value.state.cursor.current, (id) => {
    const { value: host } = control.root
    if (!alive || id === null || host === null || !holdsRootFocus(host)) return
    const item = focusedElementOf(host), root = item?.closest<HTMLElement>(parts.root) ?? null
    if (item === null || root === null || itemOf(root, item) !== item || findRovingItem(root, parts, id) === item) return
    focus(root, watchFocusTurn(root))
  }, { flush: 'post' })
  const tabStop = (): string | null => {
    const { cursor: { current }, selection: { selected } } = control.snapshot.value.state
    const usable = (id: string): boolean => control.controller.value.available(id)
    return current !== null && usable(current) ? current : selected.find(usable) ?? control.items.value.find(usable) ?? null
  }
  return {
    tabStop, isTabStop: projectActiveItem(tabStop),
    listeners: {
      onKeydown: (event) => {
        const root = event.currentTarget as HTMLElement
        if (!alive || !ownsKey(event, root, itemOf(root, event.target))) return
        let used = true
        try { used = usesKey(run(root, 'key', (controller) => controller.handleKeyboardInput(event)), event) }
        finally { if (used) event.preventDefault() }
      },
      // Some browsers click a button as Space is released, even after the pressed key was prevented.
      onKeyup: (event) => {
        const root = event.currentTarget as HTMLElement
        if (event.key === ' ' && ownsKey(event, root, itemOf(root, event.target))) event.preventDefault()
      },
      onFocusout: (event) => {
        const { leave } = options
        if (!alive || leave === undefined || !leavesRoot(event.currentTarget as HTMLElement, event)) return
        run(null, 'key', (controller) => controller.handleEvent(leave))
      },
    },
    press: (id, event) => {
      const item = event.currentTarget as HTMLElement
      const inner = (event.target as Element | null | undefined)?.closest?.(itemSelector) ?? item
      if (!alive || event.defaultPrevented || inner !== item || !control.controller.value.available(id)) return
      run(item.closest<HTMLElement>(parts.root), 'click', (controller) => controller.handleEvent(options.press(id)))
    },
    enter: (id) => {
      if (!alive || control.snapshot.value.state.cursor.current === id || !control.controller.value.available(id)) return
      run(null, 'key', (controller) => controller.handleEvent(options.enter(id)))
    },
  }
}

/** The rendered item of an identity. An item of a control inside `root` with the same identity is another one. */
export function findRovingItem(
  root: HTMLElement,
  parts: RovingChoiceOptions<unknown>['parts'],
  id: string | null,
): HTMLElement | null {
  if (id === null) return null
  const token = stableIDToken(id), key = camelize(parts.item.slice('data-'.length))
  for (const item of root.querySelectorAll<HTMLElement>(`[${parts.item}]`)) {
    if (item.dataset[key] === token && item.closest(parts.root) === root) return item
  }
  return null
}

/** A custom renderer has no document, and no focus to look for. */
function holdsRootFocus(root: HTMLElement | null): boolean {
  return root !== null && typeof root.contains === 'function' && holdsFocus(root)
}
