#!/usr/bin/env node
import assert from 'node:assert/strict'
import { existsSync, realpathSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { run } from 'node:test'
import { fileURLToPath } from 'node:url'

/** The laws that a test title names. `SEQ-01..03` and `RNG-01,07` name each law of the range or the list. */
export function lawsInTitle(title) {
  const laws = []
  for (const [, theory, first, more] of title.matchAll(/\b((?:[A-Z]{3}-)+)(\d{2})((?:\.\.\d{2}|,\d{2})*)(?!\d)/gu)) {
    let last = Number(first)
    laws.push(theory + first)
    for (const [, range, text] of more.matchAll(/(?:(\.\.)|,)(\d{2})/gu)) {
      const next = Number(text)
      for (let law = range === undefined ? next : last + 1; law <= next; law += 1) laws.push(theory + String(law).padStart(2, '0'))
      last = next
    }
  }
  return laws
}

/**
 * Runs the registered evidence and requires a passed test that names each law in the file that the law points to. A
 * law in a title that the registry does not hold is an error too, so a law cannot leave the registry alone.
 */
export async function checkLaws({ registry, evidence, root = process.cwd() }) {
  const laws = JSON.parse(await readFile(resolve(root, registry), 'utf8')).laws.map(({ id }) => id)
  const files = JSON.parse(await readFile(resolve(root, evidence), 'utf8')).evidence
  assert.ok(laws.length > 0, `${registry} holds no law`)
  assert.equal(new Set(laws).size, laws.length, `${registry} names a law twice`)
  assert.deepEqual(Object.keys(files).sort(), [...laws].sort(), `${evidence} does not answer for the laws of ${registry}`)
  const paths = [...new Set(Object.values(files))]
  const { passed, failed } = await runTests(paths.map((path) => resolve(root, path)))
  const named = new Map([...passed].map(([file, titles]) => [file, new Set([...titles].flatMap(lawsInTitle))]))
  assert.deepEqual(failed, [], 'Evidence failed')
  const missing = laws.filter((law) => !named.get(resolve(root, files[law]))?.has(law))
  assert.deepEqual(missing.map((law) => `${law} in ${files[law]}`), [], 'No passed test names these laws')
  const theories = new Set(laws.map((law) => law.slice(0, -2))), known = new Set(laws)
  const strays = new Set([...named.values()].flatMap((found) => [...found]).filter((law) => theories.has(law.slice(0, -2)) && !known.has(law)))
  assert.deepEqual([...strays].sort(), [], `${registry} does not hold these laws of test titles`)
  return { laws: laws.length, evidenceFiles: paths.length }
}

/** Runs test files and gives the titles that passed, by file, and the ones that failed. A skipped test did not pass. */
export async function runTests(files) {
  const passed = new Map(files.map((file) => [file, new Set()])), failed = []
  for await (const { type, data } of run({ files, concurrency: true, execArgv: ['--expose-gc'] })) {
    if (type === 'test:fail') failed.push(data.name)
    if (type === 'test:pass' && data.skip === undefined && data.todo === undefined) passed.get(data.file)?.add(data.name)
  }
  return { passed, failed }
}

if (process.argv[1] && existsSync(process.argv[1])
  && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const [registry = 'testing/law-registry.json', evidence = 'testing/law-evidence.json'] = process.argv.slice(2)
  console.log(JSON.stringify({ status: 'passed', ...await checkLaws({ registry, evidence }) }, null, 2))
}
