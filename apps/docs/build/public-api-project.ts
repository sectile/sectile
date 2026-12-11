import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import { extractPublicApi, publicDeclarationOptions, type PackageRegistry } from './public-component-api.ts'

export async function readPublicApiProject() {
  const { publicComponents, composableNames, utilityNames, publicFactories } = await import('@sectile/opus/public-registry')
  const registry: PackageRegistry = { components: publicComponents, composables: composableNames, utilities: utilityNames, factories: publicFactories }
  // Resolve the public types as a library consumer would.
  const { resolvedModule } = ts.resolveModuleName('@sectile/opus', fileURLToPath(import.meta.url), publicDeclarationOptions, ts.sys)
  if (!resolvedModule) throw new Error('Could not resolve the @sectile/opus declarations.')
  const entry = resolvedModule.resolvedFileName
  return extractPublicApi(ts.createProgram([entry], publicDeclarationOptions), entry, registry)
}

export type PublicApiSnapshot = Awaited<ReturnType<typeof readPublicApiProject>>
