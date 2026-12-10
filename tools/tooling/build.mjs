#!/usr/bin/env node
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs'
import { rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compactJavaScript } from './compact-javascript.mjs'

/**
 * Keep language, environment and input policy in the package's TypeScript project.
 * A package with a `vite.config.ts` has single-file components: its Vite config
 * compiles JavaScript and CSS, and `vue-tsc` emits the declarations on the
 * TypeScript 7 bridge, the same launcher as `sectile-typecheck-sfc`.
 */
export function packageBuildCommand(packageRoot, mode = 'production') {
  assert.ok(mode === 'production' || mode === 'verification', `Unknown build mode: ${mode}`)
  const cwd = resolve(packageRoot)
  const manifest = JSON.parse(readFileSync(resolve(cwd, 'package.json'), 'utf8'))
  assert.ok(manifest.devDependencies?.['@sectile/tooling'], 'Build from a package that declares @sectile/tooling.')
  const production = mode === 'production'
  const sfc = existsSync(resolve(cwd, 'vite.config.ts'))
  assert.ok(production || !sfc, 'Single-file component packages build production output only.')
  const project = production && existsSync(resolve(cwd, 'tsconfig.build.json'))
    ? 'tsconfig.build.json' : 'tsconfig.json'
  assert.ok(existsSync(resolve(cwd, project)), `Missing package project: ${project}`)
  const require = createRequire(resolve(cwd, 'package.json'))
  const compiler = sfc ? fileURLToPath(new URL('typecheck-sfc.mjs', import.meta.url)) : packageBin(require, 'typescript', 'tsc')
  const output = production ? 'dist' : '.verification-dist'
  const args = [
    compiler, '--project', project,
    // The TypeScript 7 bridge emits nothing under noEmitOnError and still exits 0;
    // a type error fails an SFC build through the exit status instead.
    '--noEmit', 'false', '--noEmitOnError', String(!sfc),
    '--composite', 'false', '--incremental', 'false',
    ...(sfc ? [] : ['--allowImportingTsExtensions', 'false']),
    '--declaration', String(production), '--declarationMap', 'false',
    '--emitDeclarationOnly', String(sfc),
    '--rootDir', 'src', '--outDir', output,
    ...(sfc ? [] : ['--sourceMap', String(production), '--inlineSourceMap', 'false', '--inlineSources', 'false']),
    '--newLine', 'lf', '--pretty', 'false',
    ...(production ? [] : ['--isolatedDeclarations', 'false']),
  ]
  return { cwd, args, output: resolve(cwd, output), production, vite: sfc ? require.resolve('vite') : undefined, manifest }
}

/**
 * Name the declarations a production build should have emitted but did not: each `types`
 * file in the package exports, and each JavaScript module built from a source file. The
 * TypeScript 7 bridge drops a module whose declaration fails without reporting an error.
 */
export function missingDeclarations(command) {
  const paths = new Set()
  const visit = (value, condition) => {
    if (typeof value === 'string') { if (condition === 'types') paths.add(value); return }
    if (value && typeof value === 'object') for (const [key, next] of Object.entries(value)) visit(next, key)
  }
  visit(command.manifest.exports)
  const missing = [...paths].filter((path) => !existsSync(resolve(command.cwd, path)))
  if (existsSync(command.output)) {
    for (const file of readdirSync(command.output, { recursive: true })) {
      const path = String(file).replaceAll('\\', '/')
      if (!path.endsWith('.js')) continue
      const module = path.slice(0, -'.js'.length)
      const source = resolve(command.cwd, 'src', module.endsWith('.vue') ? module : `${module}.ts`)
      if (existsSync(source) && !existsSync(resolve(command.output, `${module}.d.ts`))) {
        missing.push(`${relative(command.cwd, command.output).replaceAll('\\', '/')}/${module}.d.ts`)
      }
    }
  }
  return missing.sort()
}

function packageBin(require, name, bin) {
  const manifestPath = require.resolve(`${name}/package.json`)
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const path = typeof manifest.bin === 'string' ? manifest.bin : manifest.bin?.[bin]
  assert.equal(typeof path, 'string', `${name} must expose its ${bin} CLI.`)
  return resolve(dirname(manifestPath), path)
}

/** Run the package's Vite config with the published output policy fixed here. */
async function buildWithVite(command) {
  const { build } = await import(pathToFileURL(command.vite).href)
  await build({
    root: command.cwd,
    configFile: resolve(command.cwd, 'vite.config.ts'),
    logLevel: 'warn',
    build: {
      outDir: command.output,
      emptyOutDir: true,
      copyPublicDir: false,
      target: 'es2022',
      // Whitespace compaction runs afterwards, as for the TypeScript packages.
      minify: false,
      cssMinify: true,
      sourcemap: true,
      rolldownOptions: {
        output: {
          preserveModules: true, preserveModulesRoot: 'src', sourcemapExcludeSources: true,
          // Compaction drops JSDoc later; drop it here so bundle hooks see the published code.
          comments: { legal: true, annotation: true, jsdoc: false },
        },
      },
    },
  })
}

export function readBuildConfig(packageRoot, mode) {
  const command = packageBuildCommand(packageRoot, mode)
  const result = spawnSync(process.execPath, [...command.args, '--showConfig'], {
    cwd: command.cwd, encoding: 'utf8',
  })
  if (result.error) throw result.error
  assert.equal(result.status, 0, result.stdout + result.stderr)
  return JSON.parse(result.stdout)
}

async function main() {
  const [mode = 'production', ...options] = process.argv.slice(2)
  assert.ok(options.length === 0 || (options.length === 1 && options[0] === '--show-config'),
    'Usage: build.mjs [production|verification] [--show-config]')
  const command = packageBuildCommand(process.cwd(), mode)
  if (options[0] === '--show-config') {
    console.log(JSON.stringify(readBuildConfig(command.cwd, mode), null, 2))
    return
  }
  await rm(command.output, { recursive: true, force: true })
  if (command.vite) await buildWithVite(command)
  const result = spawnSync(process.execPath, command.args, { cwd: command.cwd, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) { process.exitCode = result.status ?? 1; return }
  if (command.production) {
    const missing = missingDeclarations(command)
    assert.deepEqual(missing, [], `Declarations were not emitted: ${missing.join(', ')}`)
  }
  if (command.production) await compactJavaScript(command.output, { allowUnmapped: command.vite !== undefined })
}

if (process.argv[1] && existsSync(process.argv[1])
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) await main()
