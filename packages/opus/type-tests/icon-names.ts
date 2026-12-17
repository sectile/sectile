import { defineIcon, type IconName, type IconOverrides } from '@sectile/opus'
import { h, type FunctionalComponent } from 'vue'

declare module '@sectile/opus' {
  interface IconNames {
    brandLogo: true
  }
}

const Logo: FunctionalComponent = () => h('svg')

// An Opus purpose and an application name both declare an icon.
const close: FunctionalComponent = defineIcon('close', Logo)
const brand: FunctionalComponent = defineIcon('brandLogo', Logo)
const names: IconName[] = ['close', 'brandLogo']
const overrides: IconOverrides = { close: Logo, brandLogo: Logo }
void close
void brand
void names
void overrides

// @ts-expect-error a name neither Opus nor the application declared
void defineIcon('brandMark', Logo)
// @ts-expect-error a replacement for an undeclared name
void ({ brandMark: Logo } satisfies IconOverrides)
