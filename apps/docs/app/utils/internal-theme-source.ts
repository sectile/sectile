import type { ThemeDefinition } from '@sectile/opus'

function write(node: object, indent: string): string {
  const inner = `${indent}  `
  const lines = Object.entries(node).map(([key, value]) => {
    const name = /^[a-z_$][\w$]*$/i.test(key) ? key : `'${key}'`
    if (typeof value === 'string') return `${inner}${name}: '${value}',`
    const entries = Object.values(value as object)
    // A group of plain values stays on one line where it fits, as a reader would write it.
    const line = `${inner}${name}: { ${Object.entries(value as object).map(([step, step_]) => `${step}: '${step_}'`).join(', ')} },`
    return entries.every(entry => typeof entry === 'string') && line.length <= 110 ? line : `${inner}${name}: ${write(value as object, inner)},`
  })
  return `{\n${lines.join('\n')}\n${indent}}`
}

/** The shortest theme file: the application derives the values itself. */
export const internalThemeCall = (main: string) => `import { createTheme } from '@sectile/opus'

export const brand = createTheme('${main}')`

/** The source of a theme file with the derived values, as an application copies it. */
export function internalThemeSource({ tokens, darkTokens }: ThemeDefinition, main: string) {
  return `import { defineTheme } from '@sectile/opus'

// 메인컬러 ${main}
export const brand = defineTheme(${write({ tokens, darkTokens }, '')})`
}
