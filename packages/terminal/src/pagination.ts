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
  holdPaginationState,
  movesPaginationPage,
  takePaginationValues,
  tryCreatePaginationModel,
  tryCreatePaginationState,
  getPaginationItemRange,
  getPaginationItems,
  getPaginationPageCount,
  type PaginationCommand,
  type PaginationEvent,
  type PaginationHeldValues,
  type PaginationItem,
  type PaginationItemRange,
  type PaginationModel,
  type PaginationModelOptions,
  type PaginationState,
} from '@sectile/core/pagination'
import type { RevisionSnapshot } from '@sectile/core/revision'
import type { TerminalKeyboardInput } from './keyboard.js'

export interface PaginationOptions extends Omit<PaginationModelOptions, 'itemsPerPage'> {
  readonly page?: number
  readonly defaultPage?: number
  readonly itemsPerPage?: number
  readonly defaultItemsPerPage?: number
  readonly disabled?: boolean
  readonly readOnly?: boolean
  readonly onPageChange?: (page: number) => void
  readonly onItemsPerPageChange?: (itemsPerPage: number) => void
  readonly onUpdate?: () => void
}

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
  handleEvent(event: PaginationEvent): boolean
  handleKeyboardInput(input: TerminalKeyboardInput): boolean
}

export function createPagination(
  options: PaginationOptions,
): FacadeConnection<PaginationConnection> {
  return unwrap(tryCreatePagination(options))
}

export function tryCreatePagination(
  options: PaginationOptions,
): Result<FacadeConnection<PaginationConnection>> {
  return createFacadeConnection(options, (options) => tryCreatePaginationConnection(options))
}

function tryCreatePaginationConnection(options: PaginationOptions): Result<PaginationConnection> {
  const controlled: PaginationHeldValues = { page: options.page !== undefined, itemsPerPage: options.itemsPerPage !== undefined }
  const held = options.readOnly === true ? { page: true, itemsPerPage: true } : controlled
  const initialItemsPerPage = options.itemsPerPage ?? options.defaultItemsPerPage ?? 10
  const model = tryCreatePaginationModel({
    total: options.total,
    itemsPerPage: initialItemsPerPage,
    ...(options.pageCount === undefined ? {} : { pageCount: options.pageCount }),
    ...(options.ended === undefined ? {} : { ended: options.ended }),
    ...(options.firstPage === undefined ? {} : { firstPage: options.firstPage }),
    ...(options.siblingCount === undefined ? {} : { siblingCount: options.siblingCount }),
    ...(options.showEdges === undefined ? {} : { showEdges: options.showEdges }),
    ...(options.showControls === undefined ? {} : { showControls: options.showControls }),
  })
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
    ? { ok: true, value: new TerminalPagination(options, model.value, runtime.value, controlled) }
    : runtime
}

class TerminalPagination implements PaginationConnection {
  readonly #options: PaginationOptions
  readonly #model: PaginationModel
  readonly #runtime: SemanticController<PaginationState, PaginationEvent, PaginationCommand>
  readonly #controlled: PaginationHeldValues
  readonly #view: ControllerView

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

  public handleEvent(event: PaginationEvent): boolean {
    return this.#view.run(() => this.#runtime.handle(event).ok)
  }

  public handleKeyboardInput(input: TerminalKeyboardInput): boolean {
    if (input.altKey === true || input.ctrlKey === true) return false
    const event = input.key === 'left' ? 'previous-page'
      : input.key === 'right' ? 'next-page'
        : input.key === 'home' ? 'first-page'
          : input.key === 'end' ? 'last-page'
            : null
    return event === null ? false : this.handleEvent(event)
  }
}
