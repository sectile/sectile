import { svgToDataURL } from '@sectile/opus'
import { svg as github } from 'thesvg/github'
import { svg as npm, variants as npmVariants } from 'thesvg/npm'

// The header shows these on every page, so they stay apart from the technology logos that only some pages load.
export const githubLogo = svgToDataURL(github)
export const npmLogo = svgToDataURL(npmVariants.mono ?? npm)
