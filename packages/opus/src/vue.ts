import type { Component, Plugin } from 'vue'
import { imageURLKey, type ImageURLResolver } from './components/shared/image-url'
import { adaptLinkComponent } from './components/shared/link-adapter'
import { linkComponentKey } from './components/shared/link-component'

export type { ImageURLRequest, ImageURLResolver } from './components/shared/image-url'

export interface SectileOpusVueOptions {
  /**
   * The link component of the application's router, such as `RouterLink` of vue-router. Every Opus component with a
   * destination then follows it inside the application; without one they are plain links that load the page.
   */
  link?: Component | undefined
  /**
   * Gives the address of a picture in a width, from a service that resizes pictures. `Image` then loads a picture in
   * the size it is shown in, when it has a `width` or `sizes` and no `srcset` of its own.
   */
  imageURL?: ImageURLResolver | undefined
}

/** Connects Opus to the router and the image service of a Vue application. It brings no component into the bundle. */
const sectileOpus: Plugin<[options: SectileOpusVueOptions]> = {
  install(app, options) {
    // This entry registered every component before it took options, so an application may still call it for that.
    if (!options?.link && !options?.imageURL) {
      throw new Error('@sectile/opus/vue requires the link component of the router in `link` or an image service in `imageURL`. To register every component, use @sectile/opus/vue/components.')
    }
    if (options.link) app.provide(linkComponentKey, adaptLinkComponent(options.link))
    if (options.imageURL) app.provide(imageURLKey, options.imageURL)
  },
}

export default sectileOpus
