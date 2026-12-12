import { createTextMatcher, type TextMatcher } from '@sectile/core/text-match'

/**
 * Opus's default search policy for Combobox `matches`, TreeSelect search resolution and command
 * palette groups: the Core text matcher, compiled once per query and reused while the same query
 * tests each item. Each of those surfaces accepts a replacement.
 */
export function createSearchMatch(): (text: string, query: string) => boolean {
  let query: string | undefined
  let matcher: TextMatcher | undefined
  return (text, next) => {
    if (matcher === undefined || query !== next) {
      query = next
      matcher = createTextMatcher(next)
    }
    return matcher.test(text)
  }
}
