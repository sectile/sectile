export const packageName = "@connextable/ui";
export const stylesheet = `${packageName}/styles.css`;

export interface ComponentOptions {
  prefix?: string;
  components?: boolean;
}

export interface AutoImportOptions extends ComponentOptions {
  composables?: boolean;
  css?: boolean;
}

export const defaultComponentOptions = { prefix: "UI", components: true } as const;
export const defaultAutoImportOptions = {
  ...defaultComponentOptions,
  composables: true,
  css: true,
} as const;

export const isComponentExport = (name: string) => /^[A-Z]/.test(name);
export const isComposableExport = (name: string) => /^use[A-Z]/.test(name);

const autoImportsPath = "./auto-imports.js";

export async function readAutoImports() {
  const manifest = new URL(autoImportsPath, import.meta.url);
  const { default: names } = await import(/* @vite-ignore */ manifest.href) as { default: string[] };
  return {
    components: names.filter(isComponentExport),
    composables: names.filter(isComposableExport),
  };
}
