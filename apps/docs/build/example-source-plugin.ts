import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { basename, dirname, extname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import type { VitePlugin } from 'nuxt/schema'
import { catalogGuides, catalogPrimaryPreview } from '../app/data/catalog-guides.ts'
import type { ExampleSourceFile } from '../app/utils/example-source-file.ts'
import { prepareInternalCodeHighlight, type InternalCodeHighlight } from '../app/utils/internal-code-highlight.ts'
import type { CodeLanguage } from '../app/utils/syntax-highlighting.ts'
import { formatInternalCode, formatVueExample } from './docs-code-formatting.ts'

const docsRoot = fileURLToPath(new URL('../', import.meta.url))
const catalogRoot = 'app/components/catalog'
const exampleQuery = /\?example-(code|files|source)&raw$/

const sourceLanguages = new Map<string, CodeLanguage>([
  ['.css', 'css'],
  ['.json', 'json'],
  ['.sh', 'shellscript'],
  ['.ts', 'typescript'],
  ['.vue', 'vue'],
])

const previewFiles = new Set(Object.entries(catalogGuides).flatMap(([slug, guide]) => [
  ...(guide.framed || guide.sourceFile ? [`${catalogRoot}/${catalogPrimaryPreview(slug, guide)}`] : []),
  ...(guide.examples ?? []).filter(example => example.framed || example.sourceFile).map(example => `${catalogRoot}/examples/${example.id}.vue`),
]))

const exampleFiles: Readonly<Record<string, readonly string[]>> = {
  'app/components/catalog/app-provider/App.vue': ['App.vue', 'ReportActions.vue'],
  'app/components/catalog/examples/async-action-bindings/App.vue': ['App.vue', 'editor/DraftEditor.vue'],
  'app/components/examples/DashboardProjectsExample.vue': ['DashboardProjectsExample.vue', 'compositions/DashboardProjectLayout.vue'],
  'app/components/examples/WorkspaceExample.vue': ['WorkspaceExample.vue', 'compositions/WorkspaceCanvas.vue', 'compositions/WorkspaceLayout.vue'],
  'examples/component-events/LocalEventsExample.vue': ['LocalEventsExample.vue', 'ProjectChoice.vue'],
}

async function readHighlight(filename: string, gutter: boolean) {
  const language = sourceLanguages.get(extname(filename))
  if (!language) throw new Error(`Unsupported example source: ${filename}`)
  const source = await readFile(filename, 'utf8')
  const code = language === 'vue' ? await formatVueExample(source, filename)
    : language === 'css' ? source
    : language === 'shellscript' ? source.trimEnd()
    : (await formatInternalCode(source, { filepath: filename })).trimEnd()
  return prepareInternalCodeHighlight(code, language, gutter)
}

function emitExampleModule(source: string | InternalCodeHighlight | ExampleSourceFile[], compress: boolean) {
  if (!compress) return `export default ${JSON.stringify(source)};`

  // Store the prepared markup compactly in the server bundle.
  const payload = gzipSync(JSON.stringify(source)).toString('base64')
  return `import { Buffer } from "node:buffer"
import { gunzipSync } from "node:zlib"
export default JSON.parse(gunzipSync(Buffer.from(${JSON.stringify(payload)}, "base64")).toString("utf8"))`
}

export function highlightExamples() {
  return {
    name: 'internal:highlight-examples',
    enforce: 'pre' as const,
    hotUpdate: {
      order: 'post',
      handler({ file, modules }) {
        // Vue filters updates to its compiled blocks. Keep the generated example source in the update too.
        const sourceModules = [...(this.environment.moduleGraph.getModulesByFile(file) ?? [])]
          .filter(({ id }) => exampleQuery.test(id ?? ''))
        if (sourceModules.length) return [...new Set([...modules, ...sourceModules])]
      },
    },
    async load(this: { addWatchFile(file: string): void; environment?: { mode: string; config: { consumer: 'client' | 'server' } } }, id: string) {
      const query = exampleQuery.exec(id)
      if (!query) return
      const filename = id.slice(0, query.index)
      const key = relative(docsRoot, filename).replaceAll('\\', '/')
      const compress = this.environment?.mode === 'build' && this.environment.config.consumer === 'server'
      this.addWatchFile(filename)

      if (query[1] === 'files') {
        const paths = exampleFiles[key]
        if (!paths?.length) throw new Error(`Missing example files for ${key}`)
        const files = await Promise.all(paths.map(async path => {
          const target = resolve(dirname(filename), path)
          if (target !== filename) this.addWatchFile(target)
          return { path, ...await readHighlight(target, true) }
        }))
        return emitExampleModule(files, compress)
      }

      if (query[1] === 'source') return emitExampleModule(await readHighlight(filename, false), compress)

      if (previewFiles.has(key)) return 'export default undefined;'
      // A source that exposes its controller is shown with the component that binds the toolbar to it.
      const host = filename.replace(/\.vue$/, '.host.vue')
      if (query[1] === 'code' && !filename.endsWith('.host.vue') && existsSync(host)) {
        this.addWatchFile(host)
        const files = await Promise.all([host, filename].map(async target => ({ path: target === host ? 'Host.vue' : basename(target), ...await readHighlight(target, true) })))
        return emitExampleModule(files, compress)
      }
      const { html } = await readHighlight(filename, true)
      return emitExampleModule(html, compress)
    },
  } satisfies VitePlugin
}
