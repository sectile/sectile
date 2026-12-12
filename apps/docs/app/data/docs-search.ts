import { createTextMatcher } from '@sectile/opus'

export type InternalSearchKind = 'guide' | 'component' | 'layout' | 'showcase' | 'api'

export interface InternalSearchEntry {
  path: string
  title: string
  kind: InternalSearchKind
  description?: string
  detail?: string
  parts?: readonly string[]
}

const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
const words = (text: string) => text.normalize('NFKC')
  .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
  .replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2')
  .toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

export function createInternalSearch(entries: readonly InternalSearchEntry[]) {
  const index = entries.map(entry => {
    const slug = entry.path.split('/').at(-1) ?? ''
    const keys = [normalize(entry.title), normalize(slug)]
    if (entry.kind === 'component' || entry.kind === 'layout') keys.push(normalize(`UI${entry.title}`))
    const parts = entry.parts ?? []
    for (const part of parts) {
      keys.push(normalize(part))
      if (/^[A-Z]/.test(part)) keys.push(normalize(`UI${part}`))
    }
    return { entry, keys, names: [words(`${entry.title} ${slug}`), ...parts.map(words)], text: normalize(entry.description ?? '') }
  })

  return (query: string) => {
    const term = normalize(query)
    const terms = words(query)
    const groups = new Map<InternalSearchKind, InternalSearchEntry[]>()
    if (!term) return groups

    const matcher = createTextMatcher(term)
    const matches = index.flatMap(item => {
      if (item.keys.includes(term)) return [{ item, rank: 0 }]
      if (item.keys.some(key => key.startsWith(term))) return [{ item, rank: 1 }]
      if (item.keys.some(key => matcher.test(key))) return [{ item, rank: 2 }]
      if (item.names.some(name => terms.every(part => name.some(word => word.startsWith(part))))) return [{ item, rank: 3 }]
      return matcher.test(item.text) ? [{ item, rank: 4 }] : []
    })
    matches.sort((a, b) => a.rank - b.rank
      || Number(a.item.entry.kind === 'api') - Number(b.item.entry.kind === 'api')
      || a.item.entry.title.length - b.item.entry.title.length)

    for (const { item: { entry } } of matches) {
      const group = groups.get(entry.kind) ?? []
      if (group.length < 12) group.push(entry)
      groups.set(entry.kind, group)
    }
    return groups
  }
}
