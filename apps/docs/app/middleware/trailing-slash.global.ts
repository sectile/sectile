// Pages are prerendered without a trailing slash and the shell matches the path exactly, so a slashed address
// would hydrate another page's frame over the prerendered one.
export default defineNuxtRouteMiddleware((to) => {
  if (to.path.length === 1 || !to.path.endsWith('/')) return
  return navigateTo({ path: to.path.replace(/\/+$/u, '') || '/', query: to.query, hash: to.hash }, { replace: true })
})
