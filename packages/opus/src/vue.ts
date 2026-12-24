import type { Component, Plugin } from 'vue'
import { adaptLinkComponent } from './components/shared/link-adapter'
import { linkComponentKey } from './components/shared/link-component'

export interface SectileOpusVueOptions {
  /**
   * The link component of the application's router, such as `RouterLink` of vue-router. Every Opus component with a
   * destination then follows it inside the application; without one they are plain links that load the page.
   */
  link: Component
}

/** Connects Opus to the router of a Vue application. It brings no component into the bundle. */
const sectileOpus: Plugin<[options: SectileOpusVueOptions]> = {
  install(app, options) {
    // This entry registered every component before it took a link, so an application may still call it for that.
    if (!options?.link) {
      throw new Error('@sectile/opus/vue requires the link component of the router in `link`. To register every component, use @sectile/opus/vue/components.')
    }
    app.provide(linkComponentKey, adaptLinkComponent(options.link))
  },
}

export default sectileOpus
