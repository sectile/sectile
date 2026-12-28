export const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

/** Whether two lists describe the same drawing, so that the elements of the first can stay. */
export function sameTuples<T extends readonly unknown[]>(previous: readonly T[], next: readonly T[]): boolean {
  return previous.length === next.length && previous.every((a, index) => {
    const b = next[index]
    return b !== undefined && a.length === b.length && a.every((value, part) => value === b[part])
  })
}
