export interface DashboardMessages {
  /** Button that shows or hides the children of a linked navigation item, named by the item label. */
  readonly submenu: (label: string) => string
  /** Sidebar toggle while the sidebar is collapsed, named by the sidebar label. */
  readonly expand: (label: string) => string
  /** Sidebar toggle while the sidebar is expanded, named by the sidebar label. */
  readonly collapse: (label: string) => string
}

export const dashboardMessages: DashboardMessages = {
  submenu: label => `${label} submenu`,
  expand: label => `Expand ${label}`,
  collapse: label => `Collapse ${label}`,
}

export const dashboardMessagesKo: DashboardMessages = {
  submenu: label => `${label} 하위 메뉴`,
  expand: label => `${label} 펼치기`,
  collapse: label => `${label} 접기`,
}
