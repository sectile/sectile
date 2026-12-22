/** Encodes SVG markup as a data URL for an image source. */
export function svgToDataURL(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}
