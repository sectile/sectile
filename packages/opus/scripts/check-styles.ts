import { globSync, readFileSync } from "node:fs";
import { checkStyleSource } from "../src/style/style-check.ts";

const files = globSync("src/**/*.{css,vue}");
const diagnostics = files.flatMap(file => checkStyleSource(readFileSync(file, "utf8"), file, {
  library: true,
  roleOwner: file.startsWith("src/styles/"),
}));

for (const { file, line, column, rule, message } of diagnostics) {
  console.error(`${file}:${line}:${column} [${rule}] ${message}`);
}
if (diagnostics.length) process.exitCode = 1;
else console.log(`Checked ${files.length} CSS and Vue sources`);
