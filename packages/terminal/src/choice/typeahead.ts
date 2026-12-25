/** The query after one more typed text; the same character typed again stays a query of one. */
export function repeatedTypeahead(buffer: string, next: string): string {
  return buffer.length > 0 && Array.from(buffer).every((character) => character === next)
    ? next
    : `${buffer}${next}`
}
