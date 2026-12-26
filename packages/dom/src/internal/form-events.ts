/**
 * Where a control hears the `submit` and `reset` events of its form in the capture phase, whichever form that is. These
 * events do not leave the tree of the form, so inside a shadow tree the document never hears them.
 */
export function formEventRoot(control: HTMLElement): Node {
  return control.isConnected ? control.getRootNode() : control.ownerDocument
}
