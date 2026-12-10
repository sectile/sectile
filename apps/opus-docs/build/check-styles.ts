import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkStyleSource } from "@connextable/ui/style-check";

// Documentation pages and examples may arrange components, but the library owns their default appearance.
const stylesheet = readFileSync(fileURLToPath(import.meta.resolve("@connextable/ui/styles.css")), "utf8");
const componentAppearanceClasses = new Set([...stylesheet.matchAll(/\.(ui-[\w-]+)/g)].map(([, name]) => name!));

const root = fileURLToPath(new URL("..", import.meta.url));
const files = globSync(["app/**/*.{css,vue}", "examples/**/*.{css,vue}"], { cwd: root });
const diagnostics = files.flatMap(file => checkStyleSource(readFileSync(join(root, file), "utf8"), file, {
  library: true,
  componentAppearanceClasses,
}));

for (const { file, line, column, rule, message } of diagnostics) {
  console.error(`${file}:${line}:${column} [${rule}] ${message}`);
}
if (diagnostics.length) process.exitCode = 1;
else console.log(`Checked ${files.length} documentation CSS and Vue sources`);
