// Event translation shared by editable fields. The field owner decides what a
// draft is and how cancel and commit settle it; this module only fixes the order.

/**
 * Escape cancels an unsettled field draft. Without a draft it yields, so an
 * enclosing owner such as a dismissible layer still receives Escape.
 */
export function cancelDraftOnEscape(event: KeyboardEvent, draft: boolean, cancel: () => unknown): void {
  if (!draft) return;
  event.preventDefault();
  cancel();
}

/** Focus loss commits a field draft and restores the committed value when the owner refuses it. */
export function settleDraftOnBlur(commit: () => boolean, cancel: () => unknown): void {
  if (!commit()) cancel();
}
