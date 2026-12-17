import { catalogBySlug } from './catalog'
import { arrangeCatalogExamples, catalogExampleLinks } from './catalog-example-sections'
import { catalogGuides } from './catalog-guides'
import { describeCatalogPart } from './catalog-parts'
import { guideApiRows, helperGroup, type ReferenceRow } from './catalog-reference'
import { chartGuideSlugs } from './chart-catalog'
import { withExampleLinks } from './guide-example-labels'

// The component page loads this module on demand, so a prerendered page receives only its own guide in the payload.
export function catalogPage(slug: string) {
  const entry = catalogBySlug.get(slug)!
  const guide = catalogGuides[slug]
  const chartGuides = slug === 'chart' ? chartGuideSlugs.map(slug => {
    const { title, description } = catalogBySlug.get(slug)!
    const { examples = [], sections = [] } = catalogGuides[slug] ?? {}
    // Old chart links to these anchors move to this guide.
    const redirectTargets = [
      ...examples.map(example => example.id),
      ...sections.flatMap(({ section }) => section && section !== 'composition' ? [section] : []),
    ]
    return { slug, path: `/components/${slug}`, title, description, redirectTargets }
  }) : []
  const links = catalogExampleLinks(slug)
  const api: ReferenceRow[] = guideApiRows(slug, guide?.api).map(row => ({ ...row, example: row.example ?? links[row.name] }))
  const parts: ReferenceRow[] = []
  for (const name of entry.parts ?? []) {
    const description = describeCatalogPart(name)
    if (!description) throw new Error(`Missing reference description for ${slug} / ${name}`)
    const row = { name, description, anchor: name, example: links[name] }
    const group = helperGroup(name)
    if (!group) {
      const duplicate = api.findIndex(item => item.name === name)
      if (duplicate === -1) parts.push(row)
      else {
        const [note] = api.splice(duplicate, 1)
        parts.push({ ...row, ...note, example: note?.example ?? row.example })
      }
      continue
    }
    const existing = api.find(item => item.name === name || item.name.startsWith(`${name}(`))
    if (existing) Object.assign(existing, { anchor: name, group, example: existing.example ?? row.example })
    else api.push({ ...row, group })
  }
  return {
    title: guide?.title ?? entry.title,
    description: guide?.description,
    framed: guide?.framed,
    previewInlineSize: guide?.previewInlineSize,
    restore: guide?.restore,
    chartGuides,
    // An example takes the guide's preview width unless it names its own; a framed preview's own frame setting wins.
    exampleSections: arrangeCatalogExamples((guide?.examples ?? []).map(example => example.previewInlineSize || !guide?.previewInlineSize
      ? example : { ...example, previewInlineSize: guide.previewInlineSize }), guide?.sections),
    parts: withExampleLinks(slug, parts),
    api: withExampleLinks(slug, api),
  }
}
