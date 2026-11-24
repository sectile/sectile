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

const autoImportsPath = "./auto-imports.js";

export async function readAutoImports() {
  const manifest = new URL(autoImportsPath, import.meta.url);
  const { default: names } = await import(/* @vite-ignore */ manifest.href) as {
    default: { components: string[]; composables: string[] };
  };
  return names;
}
