import { readFile, realpath } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import type { StyleSelectionOptions } from "./integration";
import type { StyleManifest } from "./styles/style.selection";

// Both files sit next to the built plugin in dist.
const stylesheetFile = fileURLToPath(new URL(/* @vite-ignore */ "./styles.css", import.meta.url));
const manifestFile = fileURLToPath(new URL(/* @vite-ignore */ "./style.manifest.json", import.meta.url));

async function selectedStyles({ components }: StyleSelectionOptions) {
  const [{ createStyleSelection }, css, manifest] = await Promise.all([
    import("./styles/style.selection"),
    readFile(stylesheetFile, "utf8"),
    readFile(manifestFile, "utf8"),
  ]);
  return createStyleSelection(JSON.parse(manifest) as StyleManifest, components).select(css);
}

/**
 * Serves the package stylesheet with only the rules the selected components need. It replaces the file itself, so the
 * package import, the resolved path that Nuxt links in development and `?inline` requests all receive the selection.
 */
export function styleSelectionPlugin(selection: StyleSelectionOptions): Plugin {
  let css: Promise<string> | undefined;
  const stylesheet = realpath(stylesheetFile).catch(() => stylesheetFile);
  const styles = () => css ??= selectedStyles(selection);
  return {
    name: "connextable-ui:style-selection",
    enforce: "pre",
    async buildStart() {
      // Report unknown component names before the app compiles.
      await styles();
    },
    async load(id) {
      const [file] = id.split("?", 1);
      if (!file || file.startsWith("\0") || !file.endsWith("styles.css")) return undefined;
      const resolved = await realpath(file).catch(() => undefined);
      return resolved === await stylesheet ? styles() : undefined;
    },
  };
}
