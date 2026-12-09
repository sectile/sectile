import { addComponent, addImports, addPluginTemplate, addVitePlugin, defineNuxtModule } from "nuxt/kit";
import type { NuxtModule } from "nuxt/schema";
import { linkComponentKey } from "./components/shared/link.component";
import { defaultAutoImportOptions, packageName, resolveAutoImports, stylesheet, type AutoImportOptions } from "./integration";
import { styleSelectionPlugin } from "./style.selection-plugin";

export interface ConnextableUIOptions extends AutoImportOptions {
  nuxtLink?: boolean;
}

const connextableUI: NuxtModule<ConnextableUIOptions> = defineNuxtModule<ConnextableUIOptions>({
  meta: {
    name: packageName,
    configKey: "connextableUI",
    compatibility: { nuxt: "^4.5.0" },
  },
  defaults: {
    ...defaultAutoImportOptions,
    nuxtLink: true,
  },
  async setup(options, nuxt) {
    if (options.css && !nuxt.options.css.includes(stylesheet)) {
      nuxt.options.css.unshift(stylesheet);
    }
    if (typeof options.css === "object") addVitePlugin(styleSelectionPlugin(options.css));

    if (options.nuxtLink) {
      addPluginTemplate({
        filename: "connextable-ui-link.mjs",
        getContents: () => `import { defineNuxtPlugin } from '#app';
import { NuxtLink } from '#components';
export default defineNuxtPlugin(nuxtApp => {
  nuxtApp.vueApp.provide(${JSON.stringify(linkComponentKey)}, NuxtLink);
});`,
      });
    }

    const names = await resolveAutoImports(options);
    for (const name of names.components) {
      addComponent({ name: `${options.prefix}${name}`, filePath: packageName, export: name });
    }
    if (names.functions.length) {
      addImports(names.functions.map(name => ({ name, from: packageName })));
    }
  },
});

export default connextableUI;
