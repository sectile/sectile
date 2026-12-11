export function navigationStylesMatch(html: string, css: string) {
  // DashboardNavItem has scoped styles in every document shell.
  const item = /<div\b[^>]*\bopus-dashboard-nav-item__entry\b[^>]*>/.exec(html)?.[0] ?? ''
  const scopes = item.match(/\bdata-v-[a-f\d]{8}\b/g) ?? []
  return scopes.some(scope => css.includes('.opus-dashboard-nav-item__entry[' + scope + ']'))
}
