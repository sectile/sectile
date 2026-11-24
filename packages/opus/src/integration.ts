export const packageName = "@connextable/ui";
export const stylesheet = `${packageName}/styles.css`;
export const defaultComponentPrefix = "UI";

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
