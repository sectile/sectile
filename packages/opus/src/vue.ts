import type { Component, Plugin } from "vue";
import * as ui from "./index";
import { defaultComponentPrefix, isComponentExport } from "./integration";

type RegisteredComponents = {
  [Name in keyof typeof ui as Name extends Capitalize<Name>
    ? `${typeof defaultComponentPrefix}${Name}` : never]: (typeof ui)[Name];
};

declare module "vue" {
  interface GlobalComponents extends RegisteredComponents {}
}

const connextableUI: Plugin = {
  install(app) {
    for (const [name, component] of Object.entries(ui)) {
      if (isComponentExport(name)) app.component(`${defaultComponentPrefix}${name}`, component as Component);
    }
  },
};

export default connextableUI;
