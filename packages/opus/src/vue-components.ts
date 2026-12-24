import type { Component, Plugin } from 'vue'
import * as ui from './index'
import { defaultComponentOptions, type ComponentOptions } from './integration'
import { componentNames, type PublicComponentName } from './public-registry'

export type SectileOpusVueComponentsOptions = Pick<ComponentOptions, 'prefix'>

/** Augment with the app's plugin options to type the registered template names. */
export interface VueComponentRegistration {}

type RegisteredPrefix = VueComponentRegistration extends { prefix: infer Prefix extends string }
  ? Prefix
  : typeof defaultComponentOptions.prefix

type RegisteredComponents = {
  [Name in PublicComponentName as `${RegisteredPrefix}${Name}`]: (typeof ui)[Name];
}

declare module 'vue' {
  interface GlobalComponents extends RegisteredComponents {}
}

/** Registers every component of the library in a Vue application, which brings all of them into its bundle. */
const sectileOpusComponents: Plugin<[options?: SectileOpusVueComponentsOptions]> = {
  install(app, { prefix = defaultComponentOptions.prefix } = {}) {
    for (const name of componentNames) {
      app.component(`${prefix}${name}`, ui[name] as Component)
    }
  },
}

export default sectileOpusComponents
