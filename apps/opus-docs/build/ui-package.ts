import { realpathSync } from "node:fs";
import { findPackageJSON } from "node:module";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

// The docs read the UI type project and its development build, which the published exports leave out.
// Locate them through the declared @connextable/ui dependency instead of the repository layout.
const manifest = findPackageJSON("@connextable/ui", import.meta.url);
if (!manifest) throw new Error("Could not find the @connextable/ui package.");

// TypeScript and file watchers report real paths, so resolve the workspace link.
export const uiPackage = pathToFileURL(`${realpathSync(dirname(manifest))}/`);
