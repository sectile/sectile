import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { addServerTemplate, addTemplate, addTypeTemplate, defineNuxtModule, updateTemplates } from 'nuxt/kit'
import type { DeclaredApiMember } from '../app/data/catalog-reference.ts'
import { publicApiDeclaration, publicApiManifestFile, publicApiPath, publicApiSlug, type DocumentedApiMember, type PublicApiDetail, type PublicApiManifest } from '../app/data/public-api.ts'
import { highlightExampleCode } from '../app/utils/syntax-highlighting.ts'
import { documentPublicApi } from './public-api-documentation.ts'
import { createPublicApiFormatter } from './public-component-api.ts'
import type { PublicApiSnapshot } from './public-api-project.ts'
import { createPublicApiRefresh } from './public-api-watch.ts'
import { uiDistribution } from './ui-package.ts'

const prefix = 'docs-public-api'
const groups = [...'abcdefghijklmnopqrstuvwxyz', 'other']

function documentSnapshot(snapshot: PublicApiSnapshot, dev: boolean) {
  const { references, issues } = documentPublicApi(snapshot.references)
  if (issues.length) {
    const message = `[docs] Public API documentation is incomplete:\n${issues.join('\n')}`
    if (!dev) throw new Error(message)
    console.warn(message)
  }
  return { ...snapshot, references }
}

// Detail chunks are grouped by the first letter of the declaration name; the generated loader repeats this rule.
function groupOf(name: string) {
  const slug = publicApiSlug(name)
  return /^[a-z]/.test(slug) ? slug[0]! : 'other'
}

// Declarations open highlighted without loading the highlighter in the browser.
async function highlightDetail<Member extends DeclaredApiMember>(detail: PublicApiDetail<Member>): Promise<PublicApiDetail<Member>> {
  const highlightMembers = (members: Member[]) => Promise.all(members.map(async member =>
    ({ ...member, typeHtml: await highlightExampleCode(member.type, 'typescript', false) })))
  const declaration = publicApiDeclaration(detail)
  return {
    ...detail,
    members: detail.members && await highlightMembers(detail.members),
    methods: detail.methods && await highlightMembers(detail.methods),
    declarationHtml: declaration && await highlightExampleCode(declaration, 'typescript', false),
  }
}

export default defineNuxtModule({
  meta: { name: 'docs-public-api' },
  setup(_, nuxt) {
    let snapshot: ReturnType<typeof documentSnapshot> = { references: new Map(), types: new Map() }
    if (nuxt.options.dev) {
      let initialized = false
      const refresh = createPublicApiRefresh(async next => {
        snapshot = documentSnapshot(next, true)
        if (initialized) {
          await nuxt.runWithContext(() => updateTemplates({ filter: template => template.filename?.startsWith(prefix) ?? false }))
        }
      })
      nuxt.hook('vite:serverCreated', (server, { isClient }) => {
        if (!isClient) return
        server.watcher.add(uiDistribution)
        server.watcher.on('all', (_event, path) => {
          if (path.replaceAll('\\', '/').startsWith(uiDistribution) && path.endsWith('.d.ts')) refresh.schedule()
        })
      })
      nuxt.hook('close', () => refresh.close())
      nuxt.hooks.hookOnce('app:templates', async () => {
        await refresh.ready
        initialized = true
      })
    } else {
      nuxt.hooks.hookOnce('app:templates', async () => {
        const { readPublicApiProject } = await import('./public-api-project.ts')
        snapshot = documentSnapshot(await readPublicApiProject(), false)
      })
    }

    const entries = () => [...snapshot.references.values()].sort((a, b) => a.item.name.localeCompare(b.item.name, 'en'))
    const declarations = (): { key: string; group: string; detail: PublicApiDetail<DocumentedApiMember> }[] => [
      ...entries().map(({ item, detail }) => ({ key: item.slug, group: groupOf(item.name), detail })),
      ...[...snapshot.types.values()].flatMap(({ item, detail }) => detail
        ? [{ key: item.key, group: groupOf(item.name), detail }]
        : []),
    ]
    // The app shell imports only the item list. Type references, event lists and the detail loader stay with the pages that use them.
    addTemplate({ filename: `${prefix}.js`, getContents: () => `export const items = ${JSON.stringify(entries().map(({ item }) => item))}` })
    addTemplate({ filename: `${prefix}-types.js`, getContents() {
      const types = Object.fromEntries([...snapshot.types].map(([key, { item }]) => [key, item]))
      return `export const types = ${JSON.stringify(types)}`
    } })
    addTemplate({ filename: `${prefix}-events.js`, getContents() {
      const references = entries()
      const componentEvents = references.flatMap(({ item, detail }) => {
        const names = detail.members?.flatMap(({ eventName }) => eventName && !eventName.startsWith('update:') ? [eventName] : [])
        return names?.length ? [{ name: item.name, slug: item.slug, names }] : []
      })
      return `export const componentEvents = ${JSON.stringify(componentEvents)}`
    } })
    addTemplate({ filename: `${prefix}-load.js`, getContents() {
      const loaders = groups.map(group => `${JSON.stringify(group)}: () => import("#build/${prefix}-${group}.mjs")`)
      return `import { publicApiSlug } from "~/data/public-api";
const loaders = {${loaders.join(',')}};
export function load(key, name) {
  const slug = publicApiSlug(name);
  return loaders[/^[a-z]/.test(slug) ? slug[0] : "other"]().then(module => module.default[key]);
}`
    } })
    addTypeTemplate({ filename: `${prefix}.d.ts`, getContents: () => `
import type { PublicApiItem } from "~/data/public-api";
export const items: readonly PublicApiItem[];
` })
    addTypeTemplate({ filename: `${prefix}-types.d.ts`, getContents: () => `
import type { PublicApiTypeReference } from "~/data/public-api";
export const types: Readonly<Record<string, PublicApiTypeReference>>;
` })
    addTypeTemplate({ filename: `${prefix}-events.d.ts`, getContents: () => `
type ComponentNames = readonly { readonly name: string; readonly slug: string; readonly names: readonly string[] }[];
export const componentEvents: ComponentNames;
` })
    addTypeTemplate({ filename: `${prefix}-load.d.ts`, getContents: () => `
import type { DocumentedApiMember, PublicApiDetail } from "~/data/public-api";
/** Loads a declaration's detail by its key and declared name. Resolves to undefined when the declaration has no detail. */
export function load(key: string, name: string): Promise<PublicApiDetail<DocumentedApiMember> | undefined>;
` })

    const formatDetail = createPublicApiFormatter()
    for (const group of groups) {
      addTemplate({ filename: `${prefix}-${group}.mjs`, async getContents() {
        const details = await Promise.all(declarations().filter(entry => entry.group === group).map(async ({ key, detail }) =>
          [key, await highlightDetail(await formatDetail(detail))] as const))
        return `export default ${JSON.stringify(Object.fromEntries(details))}`
      } })
    }

    const paths = () => [...snapshot.references.keys()].map(publicApiPath)
    nuxt.hook('prerender:routes', ({ routes }) => {
      for (const path of paths()) routes.add(path)
    })
    nuxt.hook('nitro:init', nitro => {
      if (!nitro.options.static) return
      nitro.hooks.hook('prerender:done', async ({ failedRoutes }) => {
        if (failedRoutes.length) return
        const manifest: PublicApiManifest = {
          references: [...snapshot.references],
          types: [...snapshot.types],
        }
        await writeFile(join(nitro.options.output.dir, publicApiManifestFile), JSON.stringify(manifest))
      })
    })
    if (nuxt.options.dev) {
      const template = addTemplate({ filename: `${prefix}-paths.json`, write: true, getContents: () => JSON.stringify(paths()) })
      addServerTemplate({ filename: 'virtual:public-api-paths', getContents: () => `import { readFileSync } from "node:fs";
export default () => JSON.parse(readFileSync(${JSON.stringify(template.dst)}, "utf8"));` })
    } else {
      addServerTemplate({ filename: 'virtual:public-api-paths', getContents: () => `export default () => ${JSON.stringify(paths())}` })
    }
  },
})
