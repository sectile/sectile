// A prerendered page inlines a component's styles and adds that stylesheet as a disabled link. A later route that needs the same
// stylesheet finds the link and skips loading it, and the inlined copy is gone once the first page is left. Enabling the links
// once the page is up keeps the inlined first paint and leaves every stylesheet loaded for the routes that follow.
export default defineNuxtPlugin(nuxtApp => {
  nuxtApp.hook('app:mounted', () => {
    for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"][disabled]')) link.disabled = false
  })
})
