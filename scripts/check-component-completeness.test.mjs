import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'

test('evidence is a test that imports the component, and its hosts are compared', () => {
  const root = mkdtempSync(join(tmpdir(), 'sectile-completeness-'))
  try {
    mkdirSync(join(root, 'verification/cross-host'), { recursive: true })
    for (const name of ['packages', 'docs']) symlinkSync(resolve(name), join(root, name))
    symlinkSync(resolve('verification/cross-host/cascade-list.test.mjs'), join(root, 'verification/cross-host/cascade-list.test.mjs'))
    writeFileSync(join(root, 'verification/component-completeness.json'), readFileSync('verification/component-completeness.json'))
    const evidence = JSON.parse(readFileSync('verification/component-evidence.json', 'utf8'))
    evidence.families.checked.dom = ['packages/dom/package.json']
    evidence.families.checked.vue = ['packages/vue/tests/toast.test.mjs']
    writeFileSync(join(root, 'verification/component-evidence.json'), JSON.stringify(evidence))
    writeFileSync(join(root, 'verification/cross-host/switch.test.mjs'), `import '@sectile/dom/switch'\nimport '@sectile/terminal/switch'\ntest('switch', () => {})\n`)
    const { status, stderr } = spawnSync(process.execPath, [resolve('scripts/check-component-completeness.mjs')], { cwd: root, encoding: 'utf8' })
    assert.equal(status, 1)
    for (const missing of ['checkbox: no dom evidence imports it', 'switch: no vue evidence imports it', 'checkbox: no test in verification/cross-host compares its hosts']) {
      assert.match(stderr, new RegExp(missing, 'u'))
    }
    assert.doesNotMatch(stderr, /switch: no test in verification|toast: no vue evidence/u)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('support subpaths stay separate from renderer-neutral component coverage', () => {
  const result = spawnSync(process.execPath, ['scripts/check-component-completeness.mjs'], {
    cwd: process.cwd(),
    encoding: 'utf8',
  })

  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`)
  assert.match(result.stdout, /component completeness contract:/)
})
