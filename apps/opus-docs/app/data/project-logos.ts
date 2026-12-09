import { svgToDataUrl } from "@connextable/ui";
import { svg as github } from "thesvg/github";
import { svg as npm, variants as npmVariants } from "thesvg/npm";

// The header shows these on every page, so they stay apart from the technology logos that only some pages load.
export const githubLogo = svgToDataUrl(github);
export const npmLogo = svgToDataUrl(npmVariants.mono ?? npm);
