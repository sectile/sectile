/**
 * Submits another text than the one an input shows, in place of the entry of that input. Several inputs can share a
 * name, as the rows of a list do.
 */
export class SubmittedText implements EventListenerObject {
  readonly #element: HTMLInputElement
  readonly #read: () => string
  // The event bubbles from the form to its tree, so the input can move to another form of the tree.
  #root: Node | null = null

  public constructor(element: HTMLInputElement, read: () => string) {
    this.#element = element
    this.#read = read
  }

  /** Listens where the input is now. */
  public connect(): void {
    // A fake element of a test has no tree.
    const root = this.#element.getRootNode?.() ?? null
    if (root === this.#root) return
    this.disconnect()
    this.#root = root
    root?.addEventListener('formdata', this)
  }

  public disconnect(): void {
    this.#root?.removeEventListener('formdata', this)
    this.#root = null
  }

  public handleEvent(event: Event): void {
    const element = this.#element, { name, form } = element
    if (name === '' || event.target !== form || element.matches(':disabled')) return
    const { formData } = event as FormDataEvent, entries = formData.getAll(name), index = entries.length > 1 ? entryIndex(element) : 0
    // An application that wrote the entry itself keeps it.
    if (entries[index] !== element.value) return
    const text = this.#read()
    if (entries.length === 1) formData.set(name, text)
    else replaceEntry(formData, name, index, text)
  }
}

/** Which of the entries of a shared name is the one of this input. */
function entryIndex(element: HTMLInputElement): number {
  let index = 0
  for (const control of element.form?.elements ?? []) {
    if (control === element) break
    if ((control as HTMLInputElement).name === element.name && !control.matches(':disabled')) index += entryCount(control)
  }
  return index
}

function entryCount(control: Element): number {
  if (control.localName === 'select') return Array.from((control as HTMLSelectElement).selectedOptions).filter((option) => !option.disabled).length
  const { type, checked, files } = control as HTMLInputElement
  if (type === 'checkbox' || type === 'radio') return checked ? 1 : 0
  if (type === 'file') return files?.length || 1
  return /^(?:button|submit|reset|image|fieldset|output)$/u.test(type) ? 0 : 1
}

/** `FormData` cannot write one entry of several, so all of them are written again in their order. */
function replaceEntry(formData: FormData, name: string, index: number, text: string): void {
  const entries: (readonly [string, FormDataEntryValue])[] = []
  formData.forEach((value, key) => { entries.push([key, value]) })
  for (const [key] of entries) formData.delete(key)
  let position = 0
  for (const [key, value] of entries) {
    if (key === name && position++ === index) formData.append(key, text)
    // A file keeps its own name.
    else formData.append(key, value as string)
  }
}
