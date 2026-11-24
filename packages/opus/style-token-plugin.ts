import { styleTokenCss } from "./src/style/style-metadata.ts";

const tokenSheet = "virtual:connextable-style-tokens.css";

export function styleTokenPlugin() {
  return {
    name: "connextable-ui:style-tokens",
    resolveId(id: string) { if (id === tokenSheet) return `\0${id}`; },
    load(id: string) { if (id === `\0${tokenSheet}`) return styleTokenCss(); },
  };
}
