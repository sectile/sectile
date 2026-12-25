/** What the fields inside a cell say about the edit that is open there. */
import type { Result, StableID } from '@sectile/core'
import type { GridPolicies } from '@sectile/core/grid-control'
import { withDirection, type PageConfiguration, type PageController, type PageDirection } from './reading-direction.js'

/** A form and a field set are invalid because of the fields in them. */
const INVALID = ':invalid:not(form,fieldset)'

/** Finds the element of a cell. A grid is created before it has elements, and lives on without them. */
interface CellPage<ID extends StableID> { element: ((id: ID) => HTMLElement | undefined) | undefined }

const pages = /* @__PURE__ */ new WeakMap<object, CellPage<never>>()

interface CellRules<ID extends StableID> { readonly policies?: GridPolicies<ID> }

/**
 * Creates a grid for a page. An edit stays open there while the browser finds a field in its cell invalid, unless the
 * application checks the text itself with the policy `editValid`.
 */
export function createPageCells<
  ID extends StableID, Rules extends CellRules<ID>, Options extends Rules & PageConfiguration, Values, Snapshot, Controller extends object,
>(
  options: Options,
  create: (options: Options, direction: PageDirection) => Result<Controller & {
    configure(configuration: Rules, values?: Values): Result<Snapshot>
  }>,
): Result<Omit<Controller, 'configure'> & PageController<Rules, Values, Snapshot>> {
  const direction: PageDirection = { current: options.direction }
  const page: CellPage<ID> = { element: undefined }
  const isValid = (id: ID): boolean => page.element?.(id)?.querySelector(INVALID) == null
  const checked = <Checked extends CellRules<ID>>(rules: Checked): Checked =>
    ({ ...rules, policies: { ...rules.policies, editValid: rules.policies?.editValid ?? isValid } })
  const created = create(checked(options), direction)
  if (!created.ok) return created
  const controller = withDirection<Rules, Values, Snapshot, Controller>(created.value, direction, checked)
  pages.set(controller, page as unknown as CellPage<never>)
  return { ok: true, value: controller }
}

/** Shows a grid the elements of its cells, or takes them away with undefined. */
export function showCells<ID extends StableID>(controller: object, element: ((id: ID) => HTMLElement | undefined) | undefined): void {
  const page = pages.get(controller) as unknown as CellPage<ID> | undefined
  if (page !== undefined) page.element = element
}

/** Marks the fields that keep an edit open, until they are corrected or the edit ends. */
export class InvalidFields {
  readonly #marked = new Set<Element>()

  public mark(cell: Element): void {
    for (const field of cell.querySelectorAll(INVALID)) {
      // An application that writes the attribute says itself when the field is invalid.
      if (field.hasAttribute('aria-invalid')) continue
      field.setAttribute('aria-invalid', 'true')
      this.#marked.add(field)
    }
  }

  /** Takes the marks away, or only the ones of fields that are correct by now. */
  public clear(corrected = false): void {
    for (const field of this.#marked) {
      if (corrected && field.matches(INVALID)) continue
      field.removeAttribute('aria-invalid')
      this.#marked.delete(field)
    }
  }
}
