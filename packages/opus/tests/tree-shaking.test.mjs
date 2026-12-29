import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'

// esbuild reads a pure annotation at the call site only, so a composition made at module level without one stays in
// the bundle with everything it names, and an import of a family's part keeps that family in the bundle.
const requireFromVite = createRequire(pathToFileURL(realpathSync(fileURLToPath(new URL('../node_modules/vite/package.json', import.meta.url)))))
const { build } = await import(pathToFileURL(requireFromVite.resolve('esbuild')).href)
const resolveDir = fileURLToPath(new URL('..', import.meta.url))

async function bundle(subpath, ...exportNames) {
  const names = exportNames.map((name, index) => `${name} as value${index}`).join(', ')
  const result = await build({
    stdin: { contents: `import { ${names} } from '@sectile/opus/${subpath}'; globalThis.__sink = [${exportNames.map((_, index) => `value${index}`)}]`, loader: 'js', resolveDir },
    absWorkingDir: resolveDir, bundle: true, format: 'esm', platform: 'browser', target: 'es2022', minify: true, metafile: true,
    treeShaking: true, write: false, external: ['vue', 'node:*'], logLevel: 'silent',
  })
  const modules = Object.values(result.metafile.outputs).flatMap(({ inputs }) =>
    Object.entries(inputs).filter(([, input]) => input.bytesInOutput > 0).map(([path]) => path))
  return { raw: Buffer.byteLength(result.outputFiles[0].text), modules }
}

test('a format factory of the temporal barrel does not pull the picker compositions into an esbuild bundle', async () => {
  const { raw, modules } = await bundle('temporal', 'createDateFieldFormat')
  for (const composition of ['temporal.composition.js', 'temporal-range-presentation.js', 'temporal.parts.js']) {
    assert.equal(modules.some(path => path.endsWith(`/components/temporal/${composition}`)), false, `${composition} stays out of the bundle`)
  }
  assert.ok(raw < 100_000, `the closure of one format factory is ${raw} bytes`)
})

test('a picker trigger pulls neither the pickers nor the calendar compositions', async () => {
  const { modules } = await bundle('temporal', 'DateFieldTrigger')
  assert.equal(modules.some(path => /\/components\/temporal\/(temporal\.composition|temporal-range-presentation|UICalendar\w*\.vue)\.js$/u.test(path)), false)
})

test('a select does not carry the panel layout or the parts of the dialog, alert dialog and drawer families', async () => {
  const { modules } = await bundle('select', 'Combobox')
  assert.deepEqual(modules.filter(path => /\/(dom|vue)\/dist\/(overlay\/)?(alert-dialog|dialog|drawer)\b|OverlayPanelSections/u.test(path)), [])
})

test('a table carries only the way to its rows that it is given, and neither the grid nor the filter controls', async () => {
  const [local, remote, grid] = await Promise.all([
    bundle('tabular', 'DataTable', 'createTableData'), bundle('tabular', 'DataTable', 'createRemoteTableData'), bundle('tabular', 'DataGrid', 'createTableData'),
  ])
  const among = ({ modules }, pattern) => modules.filter(path => pattern.test(path))
  assert.deepEqual(among(local, /remote-data|tabular\/dist\/source\/params/u), [])
  assert.deepEqual(among(remote, /local-data|tabular\/dist\/(source\/params|policies)/u), [])
  assert.deepEqual([...among(local, /data-grid/u), ...among(remote, /data-grid/u), ...among(grid, /vue\/dist\/tabular\/data-table/u)], [])
  for (const bundled of [local, remote, grid]) assert.deepEqual(among(bundled, /FilterPopover|FilterControl/u), [])
  assert.ok(remote.raw < local.raw, `rows of a server need no engine of their own: ${remote.raw} against ${local.raw} bytes`)
})

test('the Vue plugin connects the router and an image service without bringing a component into the bundle', async () => {
  const { raw, modules } = await bundle('vue', 'default')
  assert.deepEqual(modules.filter(path => /(^|\/)components\/(?!shared\/(?:link-|image-url\.))/u.test(path)), [])
  assert.ok(raw < 4_000, `the plugin is ${raw} bytes`)
})

test('a dialog still carries its own parts to sort the title and description out of its content', async () => {
  const { modules } = await bundle('overlay', 'AlertDialog')
  assert.ok(modules.some(path => /OverlayPanelSections/u.test(path)))
  assert.ok(modules.some(path => /vue\/dist\/overlay\/alert-dialog\.js$/u.test(path)))
})
