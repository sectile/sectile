import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { parseHTML } from "linkedom";
import { catalog } from "../app/data/catalog.ts";
import { catalogExampleSourcePath, catalogGuides } from "../app/data/catalog-guides.ts";
import type { ExampleSourceFile } from "../app/utils/example-source-file.ts";
import { highlightExampleCode } from "../app/utils/syntax-highlighting.ts";
import { preparePlaygroundCodeHighlight, rememberPlaygroundCodeHighlight } from "../app/utils/playground-code-highlight.ts";
import { formatVueExample } from "./docs-code-formatting.ts";
import { highlightExamples } from "./example-source-plugin.ts";

async function copiedVue(url: URL) {
  const built = await highlightExamples().load.call({ addWatchFile() {} }, `${fileURLToPath(url)}?example-code&raw`);
  assert.ok(built, url.href);
  const { default: html } = await import(`data:text/javascript,${encodeURIComponent(built)}`);
  const code = parseHTML(html).document.querySelector("pre code");
  assert.ok(code, url.href);
  return code.textContent;
}

test("FileList copies the same Vue files that its previews render", async () => {
  for (const name of ["file-list", "file-list-actions", "file-list-dynamic"]) {
    const url = new URL(`../app/components/catalog/sources/${name}.vue`, import.meta.url);
    const source = await readFile(url, "utf8");
    assert.equal(await copiedVue(url), await formatVueExample(source, fileURLToPath(url)), name);
  }
});

test("the shared inspector displays and copies shorthand from its authored Vue file", async () => {
  const url = new URL("../examples/shared-overlay/SharedInspectorExample.vue", import.meta.url);
  const code = await copiedVue(url);
  assert.match(code, /<UIOverlayMotionSurface\b[^>]*\s:open\s[^>]*\s:style\s*>/);
  assert.match(code, /v-show="open"/);

  const module = await highlightExamples().load.call({ addWatchFile() {} }, fileURLToPath(url) + "?example-source&raw");
  assert.ok(module, url.href);
  const { code: standalone, html } = JSON.parse(module.slice("export default ".length, -1));
  assert.equal(standalone, code);
  assert.equal(parseHTML(html).document.querySelector("pre code")?.textContent, code);
});

test("Vue example shorthand targets static bindings to same-name variables", async () => {
  const source = [
    '<script setup lang="ts">',
    'const sample = \':open="open"\'',
    '</script>',
    '<template>',
    '  <Widget :open="open" v-bind:page-size="pageSize" v-model:value="value" :title="item.title"',
    '    :[field]="field" :tabindex.prop="tabindex" />',
    '  <span v-pre :open="open">{{ sample }}</span>',
    '</template>',
  ].join("\n");
  const formatted = await formatVueExample(source, "Example.vue");
  assert.match(formatted, /\s:open\s+:page-size\s/);
  assert.match(formatted, /v-model:value="value"/);
  assert.match(formatted, /:title="item\.title"/);
  assert.match(formatted, /:\[field\]="field"/);
  assert.match(formatted, /:tabindex\.prop="tabindex"/);
  assert.match(formatted, /<span v-pre :open="open">/);
  assert.match(formatted, /const sample = ':open="open"'/);
});

test("multi-file examples include each declared source file", async () => {
  const app = new URL("../app/components/catalog/examples/async-action-bindings/App.vue", import.meta.url);
  const watched: string[] = [];
  const built = await highlightExamples().load.call({ addWatchFile(path) { watched.push(path); } }, `${fileURLToPath(app)}?example-files&raw`);
  const files: ExampleSourceFile[] = JSON.parse(built!.slice("export default ".length, -1));
  assert.deepEqual(files.map(file => file.path), ["App.vue", "editor/DraftEditor.vue"]);
  for (const file of files) {
    const filename = fileURLToPath(new URL(file.path, app));
    assert.ok(watched.includes(filename), file.path);
    assert.equal(file.code, await formatVueExample(await readFile(filename, "utf8"), filename), file.path);
    assert.equal(parseHTML(file.html).document.querySelector("pre code")?.textContent, file.code, file.path);
    assert.equal(file.gutter, true, file.path);
    assert.match(file.html, /playground-code-gutter/, file.path);
  }
});

test("compressed server modules preserve prepared example exports", async () => {
  const { load } = highlightExamples()
  const context = { addWatchFile() {} }
  const server = { ...context, environment: { mode: "build", config: { consumer: "server" as const } } }
  const cases = [
    "../app/components/catalog/sources/date-field.vue?example-code&raw",
    "../app/components/catalog/examples/async-action-bindings/App.vue?example-files&raw",
    "../examples/installation/src/App.vue?example-source&raw",
  ]

  for (const path of cases) {
    const url = new URL(path, import.meta.url)
    const id = fileURLToPath(url) + url.search
    const plain = await load.call(context, id)
    const compressed = await load.call(server, id)
    assert.ok(plain && compressed, path)
    assert.ok(Buffer.byteLength(compressed) < Buffer.byteLength(plain), path)
    const expected = await import(`data:text/javascript,${encodeURIComponent(plain)}`)
    const actual = await import(`data:text/javascript,${encodeURIComponent(compressed)}`)
    assert.deepEqual({ ...actual }, { ...expected }, path)
  }
})

test("a catalog preview with a separate source never copies the preview", async () => {
  const root = new URL("../app/components/catalog/", import.meta.url);
  const loader = highlightExamples().load;
  const context = { addWatchFile() {} };
  const load = (path: string) => loader.call(context, fileURLToPath(new URL(path + ".vue", root)) + "?example-code&raw");
  for (const preview of [
    "media-gesture", "virtual-list", "examples/chart-canvas", "examples/chart-density", "examples/data-table-retry",
    "examples/file-input-events", "examples/file-input-submit", "examples/scroll-area-infinite",
  ]) {
    assert.equal(await load(preview), "export default undefined;");
    assert.match((await load("sources/" + preview.replace(/^examples\//, "")))!, /^export default "/);
  }
});

test("published example sources resolve from every catalog entry and explicit import", async context => {
  const app = new URL("../app/", import.meta.url);
  const directory = new URL("components/catalog/", app);
  const modules = new Map<string, boolean>();
  const loader = highlightExamples().load;
  for (const entry of catalog) {
    const guide = catalogGuides[entry.slug];
    assert.ok(guide, entry.slug);
    for (const { preview, sourceFile } of [
      { preview: `${entry.slug}.vue`, sourceFile: guide.sourceFile },
      ...(guide.examples ?? []).map(example => ({ preview: `examples/${example.id}.vue`, sourceFile: example.sourceFile })),
    ]) {
      const path = fileURLToPath(new URL(catalogExampleSourcePath(preview, sourceFile), directory));
      modules.set(`${path}?example-code&raw`, sourceFile !== undefined);
      if (sourceFile) {
        const frame = await readFile(new URL(preview, directory), "utf8");
        assert.ok(frame.includes(`/sources/${sourceFile}.vue`), `${preview} renders its copyable Vue source`);
      }
    }
  }

  for (const path of await readdir(app, { recursive: true })) {
    if (!/\.(?:vue|ts)$/.test(path)) continue;
    const file = new URL(path, app);
    const source = await readFile(file, "utf8");
    for (const [, specifier] of source.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*)["']([^"']+\.(?:vue|ts|json|sh|css)\?example-(?:code|files|source)&raw)["']/g)) {
      const imported = /^(?:~|@)\//.test(specifier!) ? new URL(specifier!.slice(2), app) : new URL(specifier!, file);
      modules.set(fileURLToPath(imported) + imported.search, true);
    }
  }

  for (const [module, requiresSource] of modules) {
    const output = await loader.call({ addWatchFile() {} }, module);
    assert.ok(output, module);
    if (requiresSource) assert.notEqual(output, "export default undefined;", module);
    if (module.endsWith(".vue?example-code&raw") && output !== "export default undefined;") {
      const filename = module.slice(0, module.indexOf("?"));
      const source = await readFile(filename, "utf8");
      const html = JSON.parse(output.slice("export default ".length, -1));
      assert.equal(parseHTML(html).document.querySelector("pre code")?.textContent,
        await formatVueExample(source, filename), module);
      assert.doesNotMatch(source, /<PlaygroundExample\b|\bas UI\w+\b[^}]*\}\s*from\s*["']@connextable\/ui["']/, module);
      assert.doesNotMatch(source, /\bfrom\s*["']#components["']/, module);
    }
    if (module.endsWith("?example-source&raw")) {
      const { code, html } = JSON.parse(output.slice("export default ".length, -1));
      assert.match(html, /--shiki-light:/, module);
      assert.match(html, /--shiki-dark:/, module);
      assert.doesNotMatch(html, /playground-code-gutter/, module);
      if (/\.(?:css|vue)\?/.test(module)) {
        const filename = module.slice(0, module.indexOf("?"));
        const source = await readFile(filename, "utf8");
        assert.equal(code, filename.endsWith(".vue") ? await formatVueExample(source, filename) : source, module);
      }
    }
  }
  context.diagnostic(`Checked ${modules.size} source modules, including multi-file examples.`);
});

test("the copyable Form example retains the form bindings and public API", async () => {
  const url = new URL("../app/components/form/FormSubmitExampleDemo.vue", import.meta.url);
  const code = await copiedVue(url);
  assert.match(code, /const\s*\{\s*schema\s*,\s*bindings:\s*form\s*\}\s*=\s*defineFormHandlers\(/);
  assert.match(code, /<UIForm\s+v-bind="form"\s+:schema/);
  assert.doesNotMatch(code, /PlaygroundExample|example-code&raw/);
});

test("single-line types and shell commands keep syntax colors without a gutter", async () => {
  const html = await highlightExampleCode("string | undefined\r\n  \r\n", "typescript", true);
  assert.match(html, /--shiki-light:/);
  assert.match(html, /--shiki-dark:/);
  assert.doesNotMatch(html, /playground-code-gutter/);
  assert.equal(html.match(/<code>(.*)<\/code>/)?.[1]?.replace(/<[^>]*>/g, ""), "string | undefined");

  const shell = await highlightExampleCode("npm install @connextable/ui\nnpm run dev", "shellscript", true);
  assert.match(shell, /--shiki-light:/);
  assert.doesNotMatch(shell, /playground-code-gutter/);
});

test("code highlights are reused for the same source, language, and gutter setting", async () => {
  const code = '[\n  "ready"\n]';
  const first = preparePlaygroundCodeHighlight(code, "json");
  assert.equal(preparePlaygroundCodeHighlight(code, "json"), first);
  const highlighted = await first;
  assert.equal(await preparePlaygroundCodeHighlight(code, "json"), highlighted);
  assert.doesNotMatch(highlighted.html, /playground-code-gutter|playground-code-fold/);
  const numbered = await preparePlaygroundCodeHighlight(code, "json", true);
  assert.match(numbered.html, /playground-code-gutter/);
  assert.equal(await preparePlaygroundCodeHighlight(code, "json", true), numbered);
  assert.notEqual(await preparePlaygroundCodeHighlight(code, "typescript"), highlighted);
  assert.notEqual(await preparePlaygroundCodeHighlight('["changed"]', "json"), highlighted);

  const serverCode = "npm run docs";
  const serverHighlight = { code: serverCode, language: "shellscript" as const, gutter: false, html: await highlightExampleCode(serverCode, "shellscript") };
  rememberPlaygroundCodeHighlight(serverHighlight);
  assert.equal(await preparePlaygroundCodeHighlight(serverCode, "shellscript"), serverHighlight);
});

test("numbered Vue code preserves source lines and nested folds while trimming trailing blank lines", async () => {
  const source = [
    '<script setup lang="ts">',
    "const save = () => {",
    "  return {",
    "    ok: true,",
    "  };",
    "};",
    "</script>",
    "",
    "<template>",
    "  <button>Save</button>",
    "</template>",
  ];
  const html = await highlightExampleCode([...source, "  ", ""].join("\r\n"), "vue", true);
  assert.deepEqual([...html.matchAll(/data-line-number="(\d+)"/g)].map(([, number]) => Number(number)),
    source.map((_, index) => index + 1));
  const foldRanges = [...html.matchAll(/<[a-z][^>]*\sdata-fold-start="\d+"[^>]*>/g)].map(([tag]) => [
    Number(/\sdata-fold-start="(\d+)"/.exec(tag)?.[1]),
    Number(/\sdata-fold-end="(\d+)"/.exec(tag)?.[1]),
  ]);
  assert.deepEqual(foldRanges, [[1, 6], [2, 5], [3, 4], [9, 10]]);
  assert.deepEqual([...html.matchAll(/data-label="(\d+)줄 접힘"/g)].map(([, count]) => Number(count)), [5, 3, 1, 1]);
  const text = html.match(/<code>([\s\S]*)<\/code>/)?.[1]?.replace(/<[^>]*>/g, "")
    .replaceAll("&#x3C;", "<").replaceAll("&lt;", "<").replaceAll("&gt;", ">");
  assert.equal(text?.replaceAll("\r\n", "\n"), source.join("\n"));
});
