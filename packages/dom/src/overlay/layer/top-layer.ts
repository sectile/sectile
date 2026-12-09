/**
 * Replay of Core paint order onto the browser top layer. Loaded only by the
 * public layer host entry, so popups without a top-layer host do not carry it.
 */

/** Show `desired` in order; returns the elements now shown, in show order. */
export type TopLayerPainter = (
  document: Document | undefined,
  current: readonly HTMLElement[],
  desired: readonly HTMLElement[],
  wanted: ReadonlySet<HTMLElement>,
) => readonly HTMLElement[];

function popoverOpen(element: HTMLElement): boolean {
  try { return element.matches(':popover-open'); } catch { return false; }
}

/**
 * Later shows paint above earlier ones, so only the suffix after the first
 * difference is replayed. Removing an element keeps the relative order of the
 * rest; only an insertion or reordering below a shown element replays.
 */
export const paintTopLayer: TopLayerPainter = (document, current, desired, wanted) => {
  const kept: HTMLElement[] = [];
  for (let index = current.length - 1; index >= 0; index--) {
    const element = current[index]!;
    const open = popoverOpen(element);
    if (wanted.has(element) && open) { kept.push(element); continue; }
    if (open) element.hidePopover();
    if (!wanted.has(element)) element.removeAttribute('popover');
  }
  kept.reverse();
  let common = 0;
  while (common < kept.length && common < desired.length && kept[common] === desired[common]) common++;
  const replayed = kept.slice(common);
  const focused = document?.activeElement as HTMLElement | null | undefined;
  const keepFocus = focused != null && replayed.some(element => element.contains(focused)) ? focused : undefined;
  for (let index = replayed.length - 1; index >= 0; index--) replayed[index]!.hidePopover();
  const shown = desired.slice(0, common);
  for (let index = common; index < desired.length; index++) {
    const element = desired[index]!;
    element.setAttribute('popover', 'manual');
    try { element.showPopover(); }
    catch { element.removeAttribute('popover'); continue; }
    // A cancelled beforetoggle leaves the element hidden; do not own it as shown.
    if (!popoverOpen(element)) { element.removeAttribute('popover'); continue; }
    shown.push(element);
  }
  if (keepFocus !== undefined && keepFocus.isConnected && document?.activeElement !== keepFocus) keepFocus.focus({ preventScroll: true });
  return shown;
};
