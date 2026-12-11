import { createRequire } from 'node:module'
import { dirname } from 'node:path'

// The docs read the UI as a consumer does: its public registry and declarations, resolved through the
// public exports of the declared @sectile/opus dependency. Rebuild the package to document a source change.
export const uiDistribution = `${dirname(createRequire(import.meta.url).resolve('@sectile/opus/public-registry')).replaceAll('\\', '/')}/`
