/** The native file input of a running example, which stays in the example while its preview works on it from outside. */
export function internalFileInputOf(example: { readonly $el: unknown } | null) {
  const root = example?.$el
  return root instanceof HTMLElement ? root.querySelector<HTMLInputElement>('input[type="file"]') : null
}

/** Selects the files in the input of a running example, as the file dialog of the browser does. */
export function selectInternalSampleFiles(example: { readonly $el: unknown } | null, files: readonly File[]) {
  const input = internalFileInputOf(example)
  if (!input || input.disabled) return
  const transfer = new DataTransfer()
  for (const file of files) transfer.items.add(file)
  input.files = transfer.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
}
