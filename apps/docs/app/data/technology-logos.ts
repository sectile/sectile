import { svgToDataURL } from '@sectile/opus'
import { svg as css } from 'thesvg/css'
import { svg as json } from 'thesvg/json'
import { svg as nuxt } from 'thesvg/nuxt'
import { svg as typescript } from 'thesvg/typescript'
import { svg as vite } from 'thesvg/vite'
import { svg as vue } from 'thesvg/vue'

export const cssLogo = svgToDataURL(css)
export const jsonLogo = svgToDataURL(json)
export const nuxtLogo = svgToDataURL(nuxt)
export const typescriptLogo = svgToDataURL(typescript)
export const viteLogo = svgToDataURL(vite)
export const vueLogo = svgToDataURL(vue)
