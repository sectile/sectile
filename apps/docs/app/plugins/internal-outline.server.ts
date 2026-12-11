import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { InternalOutlineLinks, useInternalOutline, type InternalOutlineHeading } from '~/utils/internal-outline'

const emptyLinks = /(<ul\b[^>]*\sdata-internal-outline-links(?=[\s=>])[^>]*>)<\/ul>/
const entities: Readonly<Record<string, string>> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" }

function decode(text: string) {
  return text.replace(/&(?:amp|lt|gt|quot|#39);/g, entity => entities[entity]!)
}

function readHeadings(html: string): InternalOutlineHeading[] {
  const headings: InternalOutlineHeading[] = []
  for (const [, level, attributes, content] of html.matchAll(/<h([1-6])([^>]*\sdata-internal-heading(?=[\s=>])[^>]*)>([\s\S]*?)<\/h\1>/g)) {
    const id = /\sid="([^"]+)"/.exec(attributes!)?.[1]
    if (id) headings.push({
      id: decode(id),
      text: decode(content!.replace(/<!--[\s\S]*?-->|<[^>]+>/g, '')).trim(),
      level: Number(level),
    })
  }
  return headings
}

export default defineNuxtPlugin(nuxtApp => {
  const outline = useInternalOutline()
  nuxtApp.hook('app:rendered', async ({ renderResult }) => {
    const initial = outline.value
    if (!initial || !renderResult || !emptyLinks.test(renderResult.html)) return
    const headings = readHeadings(renderResult.html)
    if (!headings.length) return

    // Use the rendered headings for the first HTML response and the matching hydration payload.
    const links = await renderToString(h(InternalOutlineLinks, { headings }))
    const children = links.slice(links.indexOf('>') + 1, -'</ul>'.length)
    outline.value = { ...initial, headings }
    renderResult.html = renderResult.html.replace(emptyLinks, (_, opening: string) => `${opening}${children}</ul>`)
      .replace(/ data-internal-outline-empty(?:="")?(?=[\s>])/, '')
  })
})
