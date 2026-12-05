import { svgToDataUrl } from "@connextable/ui";
import { svg as css } from "thesvg/css";
import { svg as github } from "thesvg/github";
import { svg as json } from "thesvg/json";
import { svg as npm, variants as npmVariants } from "thesvg/npm";
import { svg as nuxt } from "thesvg/nuxt";
import { svg as typescript } from "thesvg/typescript";
import { svg as vite } from "thesvg/vite";
import { svg as vue } from "thesvg/vue";

export const cssLogo = svgToDataUrl(css);
export const githubLogo = svgToDataUrl(github);
export const jsonLogo = svgToDataUrl(json);
export const npmLogo = svgToDataUrl(npmVariants.mono ?? npm);
export const nuxtLogo = svgToDataUrl(nuxt);
export const typescriptLogo = svgToDataUrl(typescript);
export const viteLogo = svgToDataUrl(vite);
export const vueLogo = svgToDataUrl(vue);
