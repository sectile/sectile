/**
 * Set on the document or any ancestor of a dashboard, this renders its collapsible sidebar collapsed, with
 * transitions off, before the application's saved state reaches the component. A statically rendered page
 * arrives expanded, so an application that saved a collapsed sidebar sets it before the first paint and removes
 * it once `sidebarCollapsed` holds the saved value and that state has been painted.
 */
export const sidebarCollapsedRestoreAttribute = 'data-opus-sidebar-collapsed'
