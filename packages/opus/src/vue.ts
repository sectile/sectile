import type { Component, Plugin } from 'vue'
import { adaptLinkComponent } from './components/shared/link-adapter'
import { linkComponentKey } from './components/shared/link-component'
import * as ui from './index'
import { defaultComponentOptions, type ComponentOptions } from './integration'
import { componentNames, type PublicComponentName } from './public-registry'

export interface SectileOpusVueOptions extends ComponentOptions {
  /**
   * The link component of the application's router, such as `RouterLink` of vue-router. Every Opus component with a
   * destination then follows it inside the application; without one they are plain links that load the page.
   */
  link?: Component | undefined
}

/** Augment with the app's plugin options to type the registered template names. */
export interface VueComponentRegistration {}

type RegisteredPrefix = VueComponentRegistration extends { prefix: infer Prefix extends string }
  ? Prefix
  : typeof defaultComponentOptions.prefix

type RegisteredComponents = VueComponentRegistration extends { components: false }
  ? Record<never, never>
  : {
    [Name in PublicComponentName as `${RegisteredPrefix}${Name}`]: (typeof ui)[Name];
  }

declare module 'vue' {
  interface GlobalComponents extends RegisteredComponents {}
}

const sectileOpus: Plugin<[options?: SectileOpusVueOptions]> = {
  install(app, {
    prefix = defaultComponentOptions.prefix,
    components = defaultComponentOptions.components,
    link,
  } = {}) {
    if (link) app.provide(linkComponentKey, adaptLinkComponent(link))
    if (!components) return
    for (const name of componentNames) {
      app.component(`${prefix}${name}`, ui[name] as Component)
    }
  },
}

export default sectileOpus
