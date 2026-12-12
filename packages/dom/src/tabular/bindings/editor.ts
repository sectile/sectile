import type {
  TabularDOMEditorElement,
  TabularDOMEditorCommitOn,
  TabularDOMEditorOptions,
} from '../tabular.contracts.js'
import type {
  TabularError,
  TabularResult,
  TabularWireValue,
  TabularCellAddress,
} from '@sectile/tabular'
import {
  ok,
} from '../tabular.result.js'

function isCheckbox(element: TabularDOMEditorElement): element is HTMLInputElement {
  return element.tagName === 'INPUT' && (element as HTMLInputElement).type === 'checkbox'
}

/**
 * The value an editor would commit now: its `readValue`, otherwise `checked` for a checkbox, otherwise its
 * text through `parseValue`. A failure is the parser's own account and keeps the edit open.
 */
export function readEditorValue(
  element: TabularDOMEditorElement,
  options: Pick<TabularDOMEditorOptions, 'readValue' | 'parseValue'>,
): TabularResult<TabularWireValue> {
  if (options.readValue !== undefined) return options.readValue(element)
  if (isCheckbox(element)) return ok(element.checked)
  return options.parseValue?.(element.value) ?? ok(element.value)
}

/** What the editor shows as it is, which a recycled editor and the edit state keep: `checked` for a checkbox, the text otherwise. */
export function readEditorDraft(element: TabularDOMEditorElement): TabularWireValue {
  return isCheckbox(element) ? element.checked : element.value
}

/** Puts a draft into the editor: the text of a text control, `checked` for a checkbox. */
export function writeEditorDraft(element: TabularDOMEditorElement, draft: TabularWireValue): void {
  if (isCheckbox(element)) element.checked = draft === true
  else element.value = draft === null ? '' : String(draft)
}

/** A select and a checkbox have nothing to type, so their change is the person's answer. */
export function editorCommitOn(element: TabularDOMEditorElement, options: Pick<TabularDOMEditorOptions, 'commitOn'>): TabularDOMEditorCommitOn {
  return options.commitOn ?? (element.tagName === 'SELECT' || isCheckbox(element) ? 'change' : 'settle')
}

/** The error a draft that cannot be turned into a value carries in the edit state, with the parser's own account as its cause. */
export function invalidEditError(cause: TabularError): TabularError {
  return { class: 'transition-rejection', code: 'invalid-edit-value', message: cause.message, details: { cause } }
}

export function setEditorAttributes(
  element: TabularDOMEditorElement,
  options: TabularDOMEditorOptions,
  part: string,
): void {
  element.setAttribute('data-part', part)
  element.setAttribute('data-row-id', options.cell.rowID)
  element.setAttribute('data-column-id', options.cell.columnID)
  if (options.label !== undefined) element.setAttribute('aria-label', options.label)
  element.disabled = options.disabled === true
  if ('readOnly' in element) element.readOnly = options.readOnly === true
}

export function cellKey(cell: TabularCellAddress): string {
  return JSON.stringify([cell.rowID, cell.columnID])
}

export function sameCell(left: TabularCellAddress, right: TabularCellAddress): boolean {
  return left.rowID === right.rowID && left.columnID === right.columnID
}
