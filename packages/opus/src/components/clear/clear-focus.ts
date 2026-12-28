const targets = [
  'input:not([type="hidden"], [type="file"], [aria-hidden="true"], [hidden], :disabled)', 'textarea:enabled',
  'button:is([data-part="trigger"], [data-part="edit-trigger"], [data-part="preview"]):enabled:not([hidden])',
  '[role="listbox"][tabindex]',
  ':is(button[role="checkbox"], [tabindex="0"]:is([role="radio"], [role="checkbox"], [role="tree"], [role="grid"], [role="gridcell"], [data-part="item"])):not(:disabled, [hidden], [aria-disabled="true"])',
].join(', ')

export function resolveClearFocus(event: MouseEvent) {
  const button = event.currentTarget instanceof HTMLElement ? event.currentTarget : null
  const end = button?.closest('.opus-control-edges__side') ?? button?.closest('.opus-control-edge') ?? button
  const parent = end?.parentElement
  const root = parent?.closest<HTMLElement>('[data-part="root"]')
  return () => {
    for (const scope of [parent, root]) {
      if (!scope) continue
      // What an application puts at an end of the control is no part of it.
      const target = Array.from(scope.querySelectorAll<HTMLElement>(targets)).find(element =>
        element.getClientRects().length && !element.closest('[inert]') && !scope.contains(element.closest('.opus-control-edge')))
      if (target) {
        target.focus({ preventScroll: true })
        return
      }
    }
    if (root?.matches('[tabindex]:not([aria-disabled="true"])')) root.focus({ preventScroll: true })
  }
}
