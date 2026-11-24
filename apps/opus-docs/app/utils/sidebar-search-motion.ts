const leavePosition = "--playground-sidebar-leave-top";
let positions = new WeakMap<HTMLElement, number>();

export function captureSidebarSearchPositions(container: HTMLElement) {
  positions = new WeakMap();
  // Read the positions together before Vue changes which results take up space.
  for (const result of container.querySelectorAll<HTMLElement>(".playground-sidebar-search-result")) {
    if (result.offsetParent === container && !result.closest("[inert]")) {
      positions.set(result, result.offsetTop);
    }
  }
}

function clearLeavePosition(element: Element) {
  if (element instanceof HTMLElement) element.style.removeProperty(leavePosition);
}

export const sidebarSearchTransition = {
  name: "playground-sidebar-search",
  onBeforeLeave(element: Element) {
    if (!(element instanceof HTMLElement)) return;
    const top = positions.get(element);
    if (top !== undefined) element.style.setProperty(leavePosition, `${top}px`);
    positions.delete(element);
  },
  onAfterLeave: clearLeavePosition,
  onLeaveCancelled: clearLeavePosition,
};
