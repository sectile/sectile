import type { Component, Plugin } from "vue";
import * as ui from "./index";
import { defaultComponentOptions, isComponentExport, type ComponentOptions } from "./integration";

export type ConnextableUIVueOptions = ComponentOptions;

/** Augment with the app's plugin options to type the registered template names. */
export interface VueComponentRegistration {}

type RegisteredPrefix = VueComponentRegistration extends { prefix: infer Prefix extends string }
  ? Prefix
  : typeof defaultComponentOptions.prefix;

type RegisteredComponents = VueComponentRegistration extends { components: false }
  ? Record<never, never>
  : {
    [Name in keyof typeof ui as Name extends Capitalize<Name>
      ? `${RegisteredPrefix}${Name}` : never]: (typeof ui)[Name];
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
    for (const [name, component] of Object.entries(ui)) {
      if (isComponentExport(name)) app.component(`${prefix}${name}`, component as Component);
    }
  },
};

export default connextableUI;
