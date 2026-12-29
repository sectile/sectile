import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { readComponentDefaults } from './component-defaults.ts'
import { extractPublicApi, publicDeclarationOptions, type PackageRegistry } from './public-component-api.ts'

export async function readPublicApiProject() {
  const { publicComponents, composableNames, utilityNames, publicFactories } = await import('@sectile/opus/public-registry')
  const registry: PackageRegistry = { components: publicComponents, composables: composableNames, utilities: utilityNames, factories: publicFactories }
  // Resolve the public types as a library consumer would.
  const { resolvedModule } = ts.resolveModuleName('@sectile/opus', fileURLToPath(import.meta.url), publicDeclarationOptions, ts.sys)
  if (!resolvedModule) throw new Error('Could not resolve the @sectile/opus declarations.')
  const entry = resolvedModule.resolvedFileName
  const snapshot = extractPublicApi(ts.createProgram([entry], publicDeclarationOptions), entry, registry)
  const defaults = await readComponentDefaults(Object.keys(publicComponents))
  for (const { item, detail } of snapshot.references.values()) {
    for (const member of detail.members ?? []) {
      if (!member.required) Object.assign(member, defaults.get(item.name)?.get(member.name))
    }
  }
  return snapshot
}

export type PublicApiSnapshot = Awaited<ReturnType<typeof readPublicApiProject>>
