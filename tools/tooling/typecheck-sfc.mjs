#!/usr/bin/env node
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

// Resolve the SFC compiler and the TypeScript it checks with from the calling package.
const require = createRequire(resolve('package.json'))
const { run } = require('vue-tsc')
run(require.resolve('typescript/lib/tsc'))
