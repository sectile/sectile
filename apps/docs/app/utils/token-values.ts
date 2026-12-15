import { tokenInfos } from '~/data/docs-tokens'

let canvas: CanvasRenderingContext2D | null | undefined

const hex = (channel: number) => channel.toString(16).padStart(2, '0')

// A color token can hold `color-mix(...)`, which the browser resolves to `color(srgb ...)`. Painting it
// on one pixel gives the sRGB bytes, written as hex (with an alpha byte when it is translucent).
function toHex(color: string) {
  canvas ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!canvas) return color
  canvas.clearRect(0, 0, 1, 1)
  canvas.fillStyle = color
  canvas.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0, a = 255] = canvas.getImageData(0, 0, 1, 1).data
  return `#${hex(r)}${hex(g)}${hex(b)}${a < 255 ? hex(a) : ''}`
}

/** The value of every token inside `scope`, with colors resolved. */
export function readTokenValues(scope: HTMLElement): Record<string, string> {
  const style = getComputedStyle(scope)
  const probe = document.createElement('span')
  probe.hidden = true
  scope.append(probe)
  const values: Record<string, string> = {}
  for (const { variable, kind } of tokenInfos) {
    if (kind === 'color') {
      probe.style.color = `var(${variable})`
      values[variable] = toHex(getComputedStyle(probe).color)
    }
    else {
      values[variable] = style.getPropertyValue(variable).trim()
    }
  }
  probe.remove()
  return values
}
