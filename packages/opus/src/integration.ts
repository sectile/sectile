export const packageName = "@connextable/ui";
export const stylesheet = `${packageName}/styles.css`;

export interface ComponentOptions {
  prefix?: string;
  components?: boolean;
}

export interface StyleSelectionOptions {
  /** Public component names, without the prefix. An owner such as `Popover` also covers its parts. */
  components: readonly string[];
}

export interface AutoImportOptions extends ComponentOptions {
  composables?: boolean;
  /** Auto-import utilities and component factories. */
  utilities?: boolean;
  /** Load the stylesheet. Name components to load only the rules they need. */
  css?: boolean | StyleSelectionOptions;
}

export const defaultComponentOptions = { prefix: "UI", components: true } as const;
export const defaultAutoImportOptions = {
  ...defaultComponentOptions,
  composables: true,
  utilities: true,
  css: true,
} as const;

const autoImportsPath = "./auto.imports.js";

export async function resolveAutoImports({
  components = defaultAutoImportOptions.components,
  composables = defaultAutoImportOptions.composables,
  utilities = defaultAutoImportOptions.utilities,
}: AutoImportOptions) {
  if (!components && !composables && !utilities) return { components: [], functions: [] };

  const manifest = new URL(autoImportsPath, import.meta.url);
  const { default: names } = await import(/* @vite-ignore */ manifest.href) as {
    default: { components: string[]; composables: string[]; utilities: string[] };
  };
  return {
    components: components ? names.components : [],
    functions: [...(composables ? names.composables : []), ...(utilities ? names.utilities : [])],
  };
}
