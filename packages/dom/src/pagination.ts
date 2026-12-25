import {
  ControllerView,
  createFacadeConnection,
  createSemanticController,
  type FacadeConnection,
  type SemanticController,
} from '@sectile/core/adapter-runtime'
import { unwrap } from '@sectile/core/result'
import type { Result } from '@sectile/core'
import {
  applyPaginationEvent,
  clampPaginationPage,
  holdPaginationState,
  movesPaginationPage,
  takePaginationValues,
  tryCreatePaginationModel,
  tryCreatePaginationState,
  getPaginationItemRange,
  getPaginationItems,
  getPaginationPageCount,
  type PaginationCommand,
  type PaginationControl,
  type PaginationEvent,
  type PaginationHeldValues,
  type PaginationItem,
  type PaginationItemRange,
  type PaginationModel,
  type PaginationModelOptions,
  type PaginationState,
} from '@sectile/core/pagination'
import type { RevisionSnapshot } from '@sectile/core/revision'
import { projectAccessibleLabel } from './interaction/interaction.attributes.js'
export type { PaginationControl, PaginationItem, PaginationItemRange } from '@sectile/core/pagination'
import { findDelegatedID } from './identity/delegated-event.js'
import { setInteractionAttributes } from './interaction/interaction.attributes.js'
import { ConnectionListeners } from './internal/connection-listeners.js'

export interface PaginationOptions extends Omit<PaginationModelOptions, 'itemsPerPage'> {
  readonly root: HTMLElement
  readonly page?: number
  readonly defaultPage?: number
  readonly itemsPerPage?: number
  readonly defaultItemsPerPage?: number
  readonly disabled?: boolean
  readonly readOnly?: boolean
  /** The items of the shown page are on their way. It marks the root as busy and holds back nothing. */
  readonly loading?: boolean
  readonly label?: string
  readonly getPageLabel?: (page: number) => string
  readonly getControlLabel?: (control: PaginationControl) => string
  readonly onPageChange?: (page: number) => void
  readonly onItemsPerPageChange?: (itemsPerPage: number) => void
  readonly onUpdate?: () => void
}

export type PaginationPageLabelResolver = NonNullable<PaginationOptions['getPageLabel']>
export type PaginationControlLabelResolver = NonNullable<PaginationOptions['getControlLabel']>
export type PaginationPageChangeHandler = NonNullable<PaginationOptions['onPageChange']>
export type PaginationItemsPerPageChangeHandler = NonNullable<PaginationOptions['onItemsPerPageChange']>
export type PaginationUpdateHandler = NonNullable<PaginationOptions['onUpdate']>

/** The values that were given at the start as `page` and `itemsPerPage`, and no other. */
export interface PaginationControlledValues {
  readonly page?: number
  readonly itemsPerPage?: number
}

export interface PaginationConnection {
  getSnapshot(): RevisionSnapshot<PaginationState>
  getItems(): readonly PaginationItem[]
  getItemRange(): PaginationItemRange
  getPageCount(): number
  syncControlledValues(values: PaginationControlledValues): Result<RevisionSnapshot<PaginationState>>
  setItemAttributes(element: HTMLElement, item: PaginationItem): void
  handleEvent(event: PaginationEvent): boolean
  disconnect(): void
}

export interface PaginationView {
  readonly items: readonly PaginationItem[]
  readonly range: PaginationItemRange
  readonly pageCount: number
}

export interface PaginationRootAttributesOptions {
  readonly label?: string
  readonly disabled?: boolean
  readonly loading?: boolean
}

export interface PaginationItemAttributesOptions {
  readonly item: PaginationItem
  /** Whether the whole pagination is disabled. */
  readonly disabled?: boolean
  /** Overrides `item.selected` when the renderer owns the current page. */
  readonly selected?: boolean
}

type PaginationAttributeRecord = Readonly<Record<string, string | number | undefined>>

/** Accessibility attributes the pagination connection projects on its root, for server rendering and hydration. */
export function getPaginationRootAttributes(options: PaginationRootAttributesOptions = {}): PaginationAttributeRecord {
  return Object.freeze({
    role: 'navigation', 'aria-label': options.label ?? 'Pagination',
    'aria-disabled': options.disabled === true ? 'true' : undefined,
    'aria-busy': options.loading === true ? 'true' : undefined,
  })
}

/** Accessibility attributes the pagination connection projects on one item, for server rendering and hydration. */
export function getPaginationItemAttributes(options: PaginationItemAttributesOptions): PaginationAttributeRecord {
  const { item } = options
  if (item.type === 'ellipsis') {
    return Object.freeze({ 'aria-current': undefined, 'aria-hidden': 'true', 'aria-disabled': undefined, tabindex: -1 })
  }
  const unavailable = options.disabled === true || (item.type === 'control' && item.disabled)
  return Object.freeze({
    'aria-current': item.type === 'page' && (options.selected ?? item.selected) ? 'page' : undefined,
    'aria-hidden': undefined,
    'aria-disabled': unavailable ? 'true' : undefined,
    tabindex: unavailable ? -1 : 0,
  })
}

type PaginationListOptions = Omit<PaginationOptions, 'root'>

const itemsPerPageOf = (options: PaginationListOptions): number => options.itemsPerPage ?? options.defaultItemsPerPage ?? 10

function modelOf(options: PaginationListOptions): Result<PaginationModel> {
  const { total, pageCount, ended, firstPage, siblingCount, showEdges, showControls } = options
  return tryCreatePaginationModel({
    total,
    itemsPerPage: itemsPerPageOf(options),
    ...(pageCount === undefined ? {} : { pageCount }),
    ...(ended === undefined ? {} : { ended }),
    ...(firstPage === undefined ? {} : { firstPage }),
    ...(siblingCount === undefined ? {} : { siblingCount }),
    ...(showEdges === undefined ? {} : { showEdges }),
    ...(showControls === undefined ? {} : { showControls }),
  })
}

/**
 * The page to show for a requested one: the last page of the list when the request lies past its end. A page that was
 * counted in another size, `from`, is the one that holds its first item.
 */
export function reconcilePaginationPage(options: PaginationListOptions, page: number, from: number = itemsPerPageOf(options)): number {
  const model = modelOf(options)
  if (!model.ok) return page
  const itemsPerPage = itemsPerPageOf(options)
  const taken = from === itemsPerPage ? null : takePaginationValues(model.value, { page, itemsPerPage: from }, { itemsPerPage })
  return taken?.ok === true ? taken.value.page : clampPaginationPage(model.value, page)
}

/** Computes the renderable pagination view without requiring a DOM connection. */
export function getPaginationView(options: PaginationListOptions): Result<PaginationView> {
  const itemsPerPage = itemsPerPageOf(options)
  const model = modelOf(options)
  if (!model.ok) return model
  const state = tryCreatePaginationState(model.value, options.page ?? options.defaultPage ?? 1, itemsPerPage)
  if (!state.ok) return state
  const items = getPaginationItems(model.value, state.value)
  if (!items.ok) return items
  const range = getPaginationItemRange(model.value, state.value)
  if (!range.ok) return range
  const pageCount = getPaginationPageCount(model.value, state.value)
  if (!pageCount.ok) return pageCount
  return { ok: true, value: Object.freeze({
    items: items.value,
    range: range.value,
    pageCount: pageCount.value,
  }) }
}

export function createPagination(
  options: PaginationOptions,
): FacadeConnection<PaginationConnection> {
  return unwrap(tryCreatePagination(options))
}

export function tryCreatePagination(
  options: PaginationOptions,
): Result<FacadeConnection<PaginationConnection>> {
  return createFacadeConnection(options, tryCreatePaginationConnection)
}

function tryCreatePaginationConnection(options: PaginationOptions): Result<PaginationConnection> {
  const controlled: PaginationHeldValues = { page: options.page !== undefined, itemsPerPage: options.itemsPerPage !== undefined }
  const held = options.readOnly === true ? { page: true, itemsPerPage: true } : controlled
  const initialItemsPerPage = itemsPerPageOf(options)
  const model = modelOf(options)
  if (!model.ok) return model
  const runtime = createSemanticController<
    PaginationState, PaginationEvent, PaginationCommand, PaginationCommand
  >({
    initial: tryCreatePaginationState(
      model.value,
      options.page ?? options.defaultPage ?? 1,
      initialItemsPerPage,
    ),
    reducer: (state, event) => applyPaginationEvent(model.value, state, event),
    reconcile: (previous, proposed) => holdPaginationState(model.value, { previous, proposed }, held),
    notify: [
      (previous, proposed) => {
        if (movesPaginationPage({ previous, proposed }, held)) options.onPageChange?.(proposed.page)
      },
      (previous, proposed) => {
        if (previous.itemsPerPage !== proposed.itemsPerPage) {
          options.onItemsPerPageChange?.(proposed.itemsPerPage)
        }
      },
    ],
    toEffect: (command) => command,
    interaction: options,
    interactionIntent: () => 'mutate',
  })
  return runtime.ok
    ? { ok: true, value: new DOMPagination(options, model.value, runtime.value, controlled) }
    : runtime
}

class DOMPagination implements PaginationConnection {
  readonly #options: PaginationOptions
  readonly #model: PaginationModel
  readonly #runtime: SemanticController<PaginationState, PaginationEvent, PaginationCommand>
  readonly #controlled: PaginationHeldValues
  readonly #view: ControllerView
  readonly #listeners = new ConnectionListeners()
  readonly #click: (event: MouseEvent) => void

  public constructor(
    options: PaginationOptions,
    model: PaginationModel,
    runtime: SemanticController<PaginationState, PaginationEvent, PaginationCommand>,
    controlled: PaginationHeldValues,
  ) {
    this.#options = options
    this.#model = model
    this.#runtime = runtime
    this.#controlled = controlled
    this.#view = new ControllerView(runtime, undefined, options.onUpdate)
    this.#click = (event): void => {
      const unavailable = findDelegatedID(event.target, options.root, 'paginationUnavailable')
      if (unavailable === 'true' || options.readOnly === true) {
        event.preventDefault?.()
        return
      }
      const pageValue = findDelegatedID(event.target, options.root, 'paginationPage')
      if (pageValue !== null) {
        const page = Number(pageValue)
        if (Number.isSafeInteger(page)) this.handleEvent({ type: 'go-to-page', page })
        return
      }
      const controlValue = findDelegatedID(event.target, options.root, 'paginationControl')
      const control = toPaginationControl(controlValue)
      if (control !== null) this.handleEvent(control)
    }
    this.#listeners.add(options.root, 'click', this.#click)
    const rootAttributes = getPaginationRootAttributes(options.label === undefined ? {} : { label: options.label })
    options.root.setAttribute('role', String(rootAttributes['role']))
    options.root.setAttribute('aria-label', String(rootAttributes['aria-label']))
    if (options.loading === true) options.root.setAttribute('aria-busy', 'true')
    else options.root.removeAttribute('aria-busy')
    setInteractionAttributes(options.root, options)
  }

  public getSnapshot(): RevisionSnapshot<PaginationState> { return this.#runtime.getSnapshot() }
  public getItems(): readonly PaginationItem[] {
    return unwrap(getPaginationItems(this.#model, this.getSnapshot().state))
  }
  public getItemRange(): PaginationItemRange {
    return unwrap(getPaginationItemRange(this.#model, this.getSnapshot().state))
  }
  public getPageCount(): number {
    return unwrap(getPaginationPageCount(this.#model, this.getSnapshot().state))
  }

  public syncControlledValues(
    values: PaginationControlledValues,
  ): Result<RevisionSnapshot<PaginationState>> {
    if (this.#controlled.page !== (values.page !== undefined)
      || this.#controlled.itemsPerPage !== (values.itemsPerPage !== undefined)) {
      return { ok: false, error: {
        class: 'construction',
        code: 'controlled-shape-mismatch',
        message: 'Controlled pagination values must preserve their construction-time shape.',
      } }
    }
    const { state } = this.getSnapshot()
    const next = takePaginationValues(this.#model, state, values)
    // An owner that gave a page past the end is told the one that is shown.
    const shown = next.ok && next.value.page !== (values.page ?? state.page) ? next.value.page : undefined
    return this.#view.run(() => this.#runtime.replace(next, shown === undefined ? undefined : {
      notices: [() => { this.#options.onPageChange?.(shown) }],
    }))
  }

  public setItemAttributes(element: HTMLElement, item: PaginationItem): void {
    delete element.dataset['paginationPage']
    delete element.dataset['paginationControl']
    delete element.dataset['paginationUnavailable']
    element.removeAttribute('aria-current')
    element.removeAttribute('aria-hidden')
    element.removeAttribute('aria-disabled')
    element.removeAttribute('data-pagination-type')
    if ('disabled' in element) (element as HTMLButtonElement).disabled = false

    element.setAttribute('data-pagination-type', item.type)
    projectAccessibleLabel(element, paginationLabels, () =>
      getPaginationItemLabel(item, this.#options.getPageLabel, this.#options.getControlLabel))
    const attributes = getPaginationItemAttributes({ item, disabled: this.#options.disabled === true })
    for (const name of ['aria-current', 'aria-hidden', 'aria-disabled'] as const) {
      const value = attributes[name]; if (value !== undefined) element.setAttribute(name, String(value))
    }
    element.tabIndex = attributes['tabindex'] as number
    if (item.type === 'ellipsis') return

    const unavailable = attributes['aria-disabled'] === 'true'
    if (item.type === 'page') element.dataset['paginationPage'] = String(item.page)
    else element.dataset['paginationControl'] = item.control
    if (unavailable) element.dataset['paginationUnavailable'] = 'true'
    // Only a disabled pagination is natively disabled. A boundary control that has nowhere to go (previous on the first
    // page) stays focusable behind `aria-disabled`: the browser drops the focus of a button that becomes natively
    // disabled, which would take it from the reader who pressed the control to reach that page.
    if ('disabled' in element) (element as HTMLButtonElement).disabled = this.#options.disabled === true
  }

  public handleEvent(event: PaginationEvent): boolean {
    return this.#view.run(() => this.#runtime.handle(event).ok)
  }

  public disconnect(): void {
    this.#listeners.remove()
    this.#view.disconnect()
  }
}

const controlLabels: Readonly<Record<PaginationControl, string>> = Object.freeze({
  'first-page': 'First page',
  'previous-page': 'Previous page',
  'next-page': 'Next page',
  'last-page': 'Last page',
})
const paginationLabels = /* @__PURE__ */ new WeakMap<HTMLElement, string>()

export function getPaginationItemLabel(
  item: PaginationItem, getPageLabel?: PaginationOptions['getPageLabel'], getControlLabel?: PaginationOptions['getControlLabel'],
): string | undefined {
  if (item.type === 'page') return getPageLabel?.(item.page) ?? `Page ${item.page}`
  if (item.type === 'control') return getControlLabel?.(item.control) ?? controlLabels[item.control]
  return undefined
}

function toPaginationControl(value: string | null): PaginationControl | null {
  return value === 'first-page' || value === 'previous-page'
    || value === 'next-page' || value === 'last-page'
    ? value
    : null
}
