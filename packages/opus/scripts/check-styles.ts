import { globSync, readFileSync } from "node:fs";
import { checkStyleSource, type StyleCheckOptions } from "../src/styles/style-check.ts";

const roleOwners: Record<string, StyleCheckOptions["roleOwner"]> = {
  "src/styles/roles.css": true,
  "src/styles/input-state.css": (selector, property) =>
    property === "cursor" && selector.startsWith(":where([data-ui-style-role], [data-scope][data-part], [data-ui-input-state]"),
  "src/styles/selection-menu.css": (_selector, property, roles) =>
    !property.startsWith("--ui-button-") && roles.length > 0
    && roles.every(role => role === "selection-panel" || role === "choice-row"),
  "src/styles/field-control.css": (selector, property, roles) =>
    !property.startsWith("--ui-button-") && roles.length === 1 && roles[0] === "field"
    || property === "--ui-button-icon-radius" && selector === ':where(.ui-field-control.ui-inset-frame .ui-button[data-ui-control-shape="square"])',
  // The clear control and reorder handle retain their native interaction styles.
  "src/styles/clearable.css": (selector, property) => selector === ".ui-clear-button.ui-button"
    && ["--ui-button-icon-radius", "min-block-size", "color"].includes(property),
  "src/styles/reorder.css": (selector, property) =>
    selector.startsWith('.ui-button[data-scope$="-reorder"][data-part="handle"]')
    && ["border-radius", "cursor", "outline", "background", "color"].includes(property),
  "src/styles/inset-icon.css": (_selector, property, roles) =>
    roles.length > 0 && roles.every(role => role === "button" || role === "choice-row")
    && ["inline-size", "block-size", "opacity"].includes(property),
  "src/styles/overlay-surface.css": (selector, property, roles) =>
    roles.length === 1 && roles[0] === "selection-panel" && property === "opacity"
    && selector.startsWith(":where(\n  .ui-select-content,") && selector.includes(")[data-state] &"),
};

const files = globSync(["src/**/*.{css,vue}", "../../apps/docs/{app,examples}/**/*.{css,vue}"]);
const sources = files.map(file => ({ file, source: readFileSync(file, "utf8") }));
const componentAppearanceClasses = new Set(sources
  .filter(({ file }) => file.startsWith("src/"))
  .flatMap(({ source }) => [...source.matchAll(/\.(ui-[\w-]+)/g)].map(([, name]) => name)));
const diagnostics = sources.flatMap(({ file, source }) => checkStyleSource(source, file, {
  library: true,
  roleOwner: roleOwners[file],
  requireHoverMedia: file.startsWith("src/"),
  requireSharedFeedbackState: file.startsWith("src/"),
  componentAppearanceClasses: file.startsWith("src/") ? undefined : componentAppearanceClasses,
}));

for (const { file, line, column, rule, message } of diagnostics) {
  console.error(`${file}:${line}:${column} [${rule}] ${message}`);
}
if (diagnostics.length) process.exitCode = 1;
else console.log(`Checked ${files.length} CSS and Vue sources`);
