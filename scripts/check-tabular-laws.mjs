import { checkLaws } from '@sectile/tooling/laws'
import { root } from './lib/repository.mjs'

const result = await checkLaws({
  root, registry: 'verification/tabular/law-registry.json', evidence: 'verification/tabular/law-evidence.json',
})
console.log(JSON.stringify({ status: 'passed', ...result }, null, 2))
