import type { Component, Plugin } from "vue";
import * as ui from "./index";
import { defaultComponentOptions, type ComponentOptions } from "./integration";
import { componentNames, type PublicComponentName } from "./public.registry";

export type ConnextableUIVueOptions = ComponentOptions;

/** Augment with the app's plugin options to type the registered template names. */
export interface VueComponentRegistration {}

type RegisteredPrefix = VueComponentRegistration extends { prefix: infer Prefix extends string }
  ? Prefix
  : typeof defaultComponentOptions.prefix;

type RegisteredComponents = VueComponentRegistration extends { components: false }
  ? Record<never, never>
  : {
    [Name in PublicComponentName as `${RegisteredPrefix}${Name}`]: (typeof ui)[Name];
  };

declare module "vue" {
  interface GlobalComponents extends RegisteredComponents {}
}

const connextableUI: Plugin<[options?: ConnextableUIVueOptions]> = {
  install(app, {
    prefix = defaultComponentOptions.prefix,
    components = defaultComponentOptions.components,
  } = {}) {
    if (!components) return;
    for (const name of componentNames) {
      app.component(`${prefix}${name}`, ui[name] as Component);
    }
  },
};

export default connextableUI;
