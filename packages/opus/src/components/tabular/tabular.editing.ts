import { inject, type Component, type InjectionKey } from 'vue'

/**
 * The editing parts of the table or grid whose Provider this editor sits in. A DataTable has no error part:
 * its editor marks itself `aria-invalid` and the cell shows the save failure.
 */
export interface TabularEditorParts {
  readonly Editor: Component
  readonly EditorError?: Component | undefined
  /**
   * The editor's tab index. A grid cursor moves focus into an editor, so its editor stays out of the Tab order
   * (`-1`); a DataTable has no cursor and its editors are always visible controls, so each one is a Tab stop (`0`).
   */
  readonly editorTabIndex: 0 | -1
}

export const tabularEditorPartsKey: InjectionKey<TabularEditorParts> = Symbol('OpusTabularEditorParts')

export function useTabularEditorParts(name: string): TabularEditorParts {
  const parts = inject(tabularEditorPartsKey, null)
  if (parts === null) throw new TypeError(`${name} must be used inside a DataTable, DataGrid or DataTreeGrid Provider.`)
  return parts
}

/** What the feedback slot of an Opus editor receives: the edit's error or conflict, and the ways to settle it. */
export interface TabularEditorFeedback {
  /** Why the edit cannot commit: a parse failure, or the source's refusal. */
  readonly editError: unknown
  /** The source's value when it changed while the edit was open, or null. */
  readonly editConflict: { readonly sourceValue: unknown } | null
  /** Commits what the editor holds. */
  commit(): boolean
  /** Ends the edit without committing. */
  cancel(): boolean
}

export type TabularEditorParseResult =
  | { readonly ok: true, readonly value: string | number | boolean | null }
  | { readonly ok: false, readonly error: { readonly class: 'transition-rejection', readonly code: 'invalid-edit-value', readonly message: string } }

export const parseSuccess = (value: string | number | boolean | null): TabularEditorParseResult => ({ ok: true, value })
export const parseFailure = (message: string): TabularEditorParseResult => ({ ok: false, error: { class: 'transition-rejection', code: 'invalid-edit-value', message } })

/** The words of an editor's error, whether the person's value or the source's refusal caused it. */
export function editErrorMessage(error: unknown): string {
  if (error === null || error === undefined) return ''
  if (typeof error === 'string') return error
  const message = (error as { readonly message?: unknown }).message
  return typeof message === 'string' ? message : String(error)
}
