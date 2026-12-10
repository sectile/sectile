import assert from 'node:assert/strict'
import { cp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFilePortable } from '../../../tools/tooling/portable-process.mjs'

const repositoryRoot = fileURLToPath(new URL('../../../', import.meta.url))
const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url))
const installation = join(repositoryRoot, 'apps/opus-docs/examples/installation')
const nuxtTableTypes = join(repositoryRoot, 'apps/opus-docs/tests/nuxt/data-table-types.vue')

const opusManifest = await readManifest('packages/opus/package.json')
const documentationManifest = await readManifest('apps/opus-docs/package.json')
const coreManifest = await readManifest('packages/core/package.json')

// Compilers follow the workspace: TypeScript 6 and the SFC bridge come from the
// Opus development toolchain and TypeScript 7 from the semantic packages. 5.9 is
// the oldest supported consumer compiler and has no workspace owner.
const compilers = new Map([
  ['5.9', '5.9.3'],
  ['6', workspaceVersion(opusManifest, 'typescript', /^6\./u)],
  ['7', workspaceVersion(coreManifest, 'typescript', /^7\./u)],
  ['7-vue', workspaceVersion(opusManifest, 'typescript-sfc', /^npm:typescript-native-bridge@/u)],
])
export const opusTypeCompilers = Object.freeze([...compilers.keys()])

// Consumer tools use the versions the workspace builds and documents Opus with.
const consumerTools = Object.freeze({
  '@types/node': workspaceVersion(documentationManifest, '@types/node'),
  '@vitejs/plugin-vue': workspaceVersion(opusManifest, '@vitejs/plugin-vue'),
  vite: workspaceVersion(opusManifest, 'vite'),
  vue: workspaceVersion(opusManifest, 'vue'),
})
const vueTools = Object.freeze({
  nuxt: workspaceVersion(opusManifest, 'nuxt'),
  'vue-tsc': workspaceVersion(opusManifest, 'vue-tsc'),
})

/**
 * Type-checks one isolated npm consumer of the packed Opus tarball: its exports,
 * the Vite integration, and (except on the plain TypeScript 7 compiler, which
 * has no Vue language tools) Vite, Vue, and Nuxt templates together with the
 * apps/opus-docs installation examples. Every Sectile package is installed from
 * `tarballs`; only third-party tools come from the public registry.
 */
export async function verifyOpusConsumerTypes({ root, compiler, tarballs, npmCache }) {
  assert.ok(compilers.has(compiler), `unknown Opus consumer compiler: ${compiler}`)
  assert.ok(tarballs['@sectile/opus'] !== undefined, 'the packed Opus tarball is required')
  const consumer = join(root, `opus-types-${compiler}`)
  const checkVue = compiler !== '7'
  const run = (program, args) => runConsumer(consumer, compiler, program, args)

  await cp(fixtures, consumer, { recursive: true })
  await cp(join(installation, 'custom/vite.config.ts'), join(consumer, 'vite.config.ts'))
  if (checkVue) {
    const table = await readFile(nuxtTableTypes, 'utf8')
    await writeFile(join(consumer, 'app/data-table-types.vue'), table.replace(/(<\/?)UI(?=[A-Z])/gu, '$1App'))
  }
  const sectile = Object.fromEntries(Object.entries(tarballs).map(([name, tarball]) => [name, `file:${tarball}`]))
  const { '@sectile/opus': opus, ...dependencies } = sectile
  await writeFile(join(consumer, 'package.json'), `${JSON.stringify({
    private: true,
    type: 'module',
    devDependencies: {
      '@sectile/opus': opus,
      ...consumerTools,
      typescript: compilers.get(compiler),
      ...(checkVue ? vueTools : {}),
    },
    // Opus's Sectile dependencies resolve to the packed candidates, never to the registry.
    overrides: {
      ...dependencies,
      ...(compiler === '7-vue' ? { typescript: '$typescript' } : {}),
    },
  }, null, 2)}\n`)

  await run('npm', [
    'install', '--ignore-scripts', '--no-audit', '--no-fund', '--no-package-lock',
    '--registry=https://registry.npmjs.org/', '--cache', npmCache,
  ])
  await assertPackedSectile(consumer, compiler, sectile)
  await run(process.execPath, ['--input-type=module', '-e', [
    "import { resolveConfig } from 'vite';",
    "await resolveConfig({}, 'build');",
  ].join(' ')])
  await run('npm', [
    'exec', '--no', '--', 'tsc', '--declaration', '--emitDeclarationOnly', '--outDir', 'declarations', '-p', 'tsconfig.exports.json',
  ])

  if (checkVue) {
    await run('npm', ['exec', '--no', '--', 'vue-tsc', '--noEmit', '-p', 'tsconfig.vite.json'])
    await rm(join(consumer, 'sectile-opus.d.ts'))
    await run('npm', ['exec', '--no', '--', 'nuxt', 'typecheck'])

    const vueSource = join(consumer, 'plain-vue')
    for (const variant of ['src', 'custom/src']) {
      await cp(join(installation, variant), vueSource, { recursive: true })
      if (variant === 'custom/src') await cp(join(fixtures, 'vue-custom-prefix.ts'), join(vueSource, 'registered-types.ts'))
      await run('npm', ['exec', '--no', '--', 'vue-tsc', '--noEmit', '-p', 'tsconfig.vue.json'])
      await rm(vueSource, { recursive: true })
    }
  } else {
    await run('npm', ['exec', '--no', '--', 'tsc', '--noEmit', '-p', 'tsconfig.vite.json'])
  }
  await rm(consumer, { recursive: true, force: true })
}

// npm records each package's source in its hidden lockfile; every installed
// Sectile package must come from its packed tarball.
async function assertPackedSectile(consumer, compiler, sectile) {
  const { packages } = JSON.parse(await readFile(join(consumer, 'node_modules/.package-lock.json'), 'utf8'))
  const installed = Object.entries(packages).filter(([path]) => /(?:^|\/)node_modules\/@sectile\/[^/]+$/u.test(path))
  for (const [path, { resolved }] of installed) {
    const name = path.slice(path.lastIndexOf('@sectile/'))
    assert.ok(Object.hasOwn(sectile, name), `${compiler}: unexpected Sectile package ${name}`)
    assert.match(resolved ?? '', /^file:.+\.tgz$/u, `${compiler}: ${name} resolved outside the packed tarballs: ${resolved}`)
  }
  const names = new Set(installed.map(([path]) => path.slice(path.lastIndexOf('@sectile/'))))
  assert.deepEqual([...names].sort(), Object.keys(sectile).sort(), `${compiler}: installed Sectile packages drifted`)
}

async function runConsumer(cwd, compiler, program, args) {
  try {
    return await execFilePortable(program, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  } catch (error) {
    error.message = `Opus consumer types (${compiler}): ${error.message}\n${error.stdout ?? ''}`
    throw error
  }
}

async function readManifest(path) {
  return JSON.parse(await readFile(join(repositoryRoot, path), 'utf8'))
}

function workspaceVersion(manifest, name, pattern) {
  const version = manifest.devDependencies?.[name] ?? manifest.dependencies?.[name]
  assert.equal(typeof version, 'string', `${manifest.name}: ${name} version missing`)
  if (pattern !== undefined) assert.match(version, pattern, `${manifest.name}: unexpected ${name} version ${version}`)
  return version
}
