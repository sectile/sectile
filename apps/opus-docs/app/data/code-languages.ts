import { Terminal } from "@lucide/vue";
import { h, type Component } from "vue";
import type { CodeLanguage } from "~/utils/syntax-highlighting";
import { jsonLogo, typescriptLogo, vueLogo } from "./technology-logos";

function logoIcon(src: string) {
  return () => h("img", { src, alt: "", width: 16, height: 16 });
}

export const codeLanguages = {
  json: { name: "JSON", icon: logoIcon(jsonLogo) },
  shellscript: { name: "Shell", icon: Terminal },
  typescript: { name: "TypeScript", icon: logoIcon(typescriptLogo) },
  vue: { name: "Vue", icon: logoIcon(vueLogo) },
} satisfies Record<CodeLanguage, { name: string; icon: Component }>;
