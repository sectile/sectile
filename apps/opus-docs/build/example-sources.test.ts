import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { compileTemplate, parse } from "vue/compiler-sfc";
import { catalog } from "../app/data/catalog.ts";
import { catalogExampleSourcePath, catalogGuides } from "../app/data/catalog-guides.ts";
import type { ExampleSourceFile } from "../app/utils/example-source-file.ts";
import { highlightExampleCode } from "../app/utils/syntax-highlighting.ts";
import { preparePlaygroundCodeHighlight, rememberPlaygroundCodeHighlight } from "../app/utils/playground-code-highlight.ts";
import { vueExampleCode } from "../app/utils/vue-example-templates.ts";
import { exampleUses } from "./catalog-reference-plugin.ts";
import { formatExample, highlightExamples } from "./example-source-plugin.ts";
import { exampleImports, validateExampleControls, validateExampleVue } from "./example-source-validation.ts";

test("copyable examples exclude stylesheets and classes owned by the preview", async () => {
  const code = await formatExample(`
<template>
  <PlaygroundExample title="Preview">
    <template #header><Switch label="Preview settings" /></template>
    <div class="example-actions example-actions--footer demo">Content</div>
    <span class="example-label__detail example-surface__bar">Detail</span>
    <template #footer>Preview output</template>
  </PlaygroundExample>
</template>
<style scoped src="./example-actions.css" />
<style src="./preview.css"></style>
<style scoped>.demo { max-block-size: 12rem; overflow: auto; }</style>
`);
  assert.doesNotMatch(code, /example-actions|example-surface|example-label|preview\.css|PlaygroundExample|Preview output|Preview settings/);
  assert.match(code, /<div class="demo">\s*Content\s*<\/div>/);
  assert.match(code, /<span>\s*Detail\s*<\/span>/);
  assert.match(code, /max-block-size: 12rem/);
});

test("example scripts use method shorthand for object callbacks with compatible bindings", async () => {
  const code = await formatExample(`<script setup lang="ts">
const action = createConfirmAction({
  createRequest: ({ title }: Input) => ({ title, description: title }),
  execute: async (input: Input): Promise<void> => { await save(input); },
  select: id => id,
  generic: <T,>(item: T) => item,
  source: { read: query => fetchRows(query) },
});
function parent(this: Context, value: string) {
  return { read: () => this.value, first: () => arguments[0], __proto__: () => value };
}
</script><template><Button /></template>`);
  assert.match(code, /createRequest\(\{ title \}: Input\) \{\s+return \{ title, description: title \}\n/);
  assert.match(code, /async execute\(input: Input\): Promise<void> \{\s+await save\(input\)\n/);
  assert.match(code, /select\(id\) \{\s+return id\n/);
  assert.match(code, /generic<T>\(item: T\) \{\s+return item\n/);
  assert.match(code, /read\(query\) \{\s+return fetchRows\(query\)\n/);
  assert.match(code, /read: \(\) => this\.value/);
  assert.match(code, /first: \(\) => arguments\[0\]/);
  assert.match(code, /__proto__: \(\) => value/);
});

test("multi-file examples include highlighted code for every imported component", async () => {
  const app = new URL("../app/components/catalog/examples/async-action-bindings/App.vue", import.meta.url);
  const watched: string[] = [];
  const built = await highlightExamples().load.call({ addWatchFile(path) { watched.push(path); } }, `${fileURLToPath(app)}?example-files&raw`);
  const files: ExampleSourceFile[] = JSON.parse(built!.slice("export default ".length, -1));
  assert.deepEqual(files.map(file => file.path), ["App.vue", "editor/DraftEditor.vue"]);
  for (const file of files) {
    assert.ok(watched.includes(fileURLToPath(new URL(file.path, app))), file.path);
    assert.equal(file.gutter, true, file.path);
    assert.match(file.html, /playground-code-gutter/, file.path);
  }
});

test("compressed server modules preserve prepared example exports", async () => {
  const { load } = highlightExamples()
  const context = { addWatchFile() {} }
  const server = { ...context, environment: { mode: "build", config: { consumer: "server" as const } } }
  const cases = [
    "../app/components/catalog/date-field.vue?example-code&raw",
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

test("example formatting removes statement terminators while retaining syntax and literal content", async () => {
  const code = await formatExample(`<script setup lang="ts">
const label = "a;b";
console.log(label);
[1, 2].forEach(value => console.log(value));
for (let index = 0; index < 2; index++) {
  console.log(index);
}
</script><template><span>{{ label }}</span></template>`);
  assert.doesNotMatch(code, /;[\t ]*$/m);
  assert.match(code, /const label = "a;b"/);
  assert.match(code, /^;\[1, 2\]\.forEach/m);
  assert.match(code, /for \(let index = 0; index < 2; index\+\+\)/);
  validateExampleVue("Example.vue", code);
});

test("copyable examples omit the preview restoration runtime", async () => {
  const catalog = new URL("../app/components/catalog/", import.meta.url);
  const examples = Object.entries(catalogGuides).flatMap(([slug, guide]) => [
    ...(guide.restore ? [{ path: `${slug}.vue`, restore: guide.restore }] : []),
    ...(guide.examples ?? []).flatMap(example => example.restore ? [{ path: `examples/${example.id}.vue`, restore: example.restore }] : []),
  ]);
  assert.ok(examples.length);
  for (const { path, restore } of examples) {
    const code = await formatExample(await readFile(new URL(path, catalog), "utf8"), restore);
    assert.ok(code.includes("const " + restore.model + " = ref"), path);
    assert.doesNotMatch(code, /\b(?:defineModel|useExampleRestore|restoreLater|restoreNow|setTimeout|clearTimeout)\b/, path);
  }
});

test("preview results stay in the footer and copied results opt in", async () => {
  const source = `
<script setup lang="ts">
import { computed, ref } from "vue"
const count = ref(1)
const saved = computed(() => count.value > 0)
const modes = [{ label: "Preview mode", value: "a" }] as const
const mode = ref("a")
</script>
<template>
  <PlaygroundExample title="Preview">
    <template #header><UISelect v-model="mode" :options="modes" size="sm" /></template>
    <Form :count="count" />
    <template v-if="saved" #footer><output>Saved</output></template>
  </PlaygroundExample>
</template>`;
  const preview = await formatExample(source);
  assert.match(preview, /<Form :count\s*\/>/);
  assert.doesNotMatch(preview, /<footer|<output|Saved|computed|const saved|const modes?\b|Preview mode/);

  const code = await formatExample(source.replace('<PlaygroundExample title="Preview">', '<PlaygroundExample title="Preview" copy-footer>'));
  assert.match(code, /<Form :count\s*\/>\s*<footer v-if="saved">\s*<output>\n      Saved\n    <\/output>/);
  assert.doesNotMatch(code, /copy-footer|PlaygroundExample/);
});

test("a shared snippet cannot silently drop an action from the preview header", async () => {
  for (const binding of ['@click="failNext = true"', 'v-bind="failRequest"']) {
    await assert.rejects(formatExample(`<script setup lang="ts">
import { defineComponentHandlers } from "@connextable/ui"
import { ref } from "vue"
const failNext = ref(false)
const failRequest = defineComponentHandlers("Button", { click() { failNext.value = true } })
</script>
<template>
  <PlaygroundExample title="Preview">
    <template #header><UIButton ${binding}>Fail next request</UIButton></template>
    <UIButton @click="load">Load</UIButton>
  </PlaygroundExample>
</template>`), /preview header needs an explicit copyable source/)
  }
});

test("standalone templates cannot resolve components or bindings from the docs app", () => {
  assert.throws(() => validateExampleVue("Example.vue", "<template><PreviewFixture /></template>"), /import PreviewFixture/);
  assert.throws(() => validateExampleVue("Example.vue", '<template><UIButton @click="load">Load</UIButton></template>'), /no binding for load/);
  assert.doesNotThrow(() => validateExampleVue("Example.vue", '<script setup>function load() {}</script><template><UIButton @click="load">Load</UIButton></template>'));
});

test("copyable examples use shared controls", () => {
  for (const [tag, component] of [
    ["input", "UIInput"], ["textarea", "UIInput"], ["select", "UISelect"], ["option", "UISelect"],
    ["optgroup", "UISelect"], ["datalist", "UICombobox"], ["button", "UIButton"], ["form", "UIForm"],
  ]) {
    assert.throws(() => exampleImports("Example.vue", `<template><${tag} /></template>`), new RegExp(`use ${component}`));
  }
  assert.doesNotThrow(() => exampleImports("Example.vue", `<template>
    <UIForm>
      <UIInput />
      <UISelect :options="[{ value: 'mixed', label: 'Mixed' }]" />
      <UIButton type="submit">Save</UIButton>
    </UIForm>
  </template>`));
  assert.doesNotThrow(() => exampleImports("Example.vue", '<template><UIFormControl><UIPrimitive as="input" /></UIFormControl></template>'));
});

test("copyable code uses public packages and component parts", () => {
  assert.throws(() => exampleImports("Example.vue", '<script setup>import { helper } from "~/composables/preview";</script>'), /public dependencies/);
  assert.throws(() => exampleImports("Example.vue", '<script setup>document.querySelector(\'canvas[data-part="renderer"]\')</script>'), /public slots/);
  assert.throws(() => exampleImports("Example.vue", '<template><PlaygroundExample /></template>'), /docs preview/);
  assert.throws(() => exampleImports("Example.vue", '<script setup>new IntersectionObserver(() => {})</script>'), /use InView/);
  assert.deepEqual([...exampleImports("Example.vue", '<script setup>import { Button } from "@connextable/ui";</script>')], ["@connextable/ui"]);
});

test("DOM measurement requires deliberate source ownership", () => {
  const code = '<script setup>const width = target.getBoundingClientRect().width;</script>';
  assert.throws(() => exampleImports("Example.vue", code, { sharedPreview: true }), /DOM measurement in the preview needs an explicit copyable source/);
  assert.doesNotThrow(() => exampleImports("Example.vue", code));
});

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

test("catalog API events are found in bound handlers, subscriptions and handler factories", () => {
  const { used } = exampleUses(`
<script setup lang="ts">
import { defineComponentHandlers as handlers, useComponentEvent as observe } from "@connextable/ui"
const root = observe("ContextMenu", "update:open")
const { bindings: closeBindings } = observe("ContextMenu", "afterClose")
const bindings = { ...root.bindings, ...closeBindings }
function menu(item: string) {
  return handlers("ContextMenu", { "invoke"({ value: command }) { run(item, command) } })
}
const unused = handlers("ContextMenu", { "closeRequest"() {} })
</script>
<template>
  <UIContextMenu v-bind="active ? bindings : {}" />
  <UIContextMenu v-bind="menu('row')" />
</template>
`, "ContextMenu", []);
  assert.ok(used.has("@invoke"));
  assert.ok(used.has("@update:open"));
  assert.ok(used.has("@after-close"));
  assert.ok(!used.has("@close-request"));
});

test("catalog Form references use the final events option", () => {
  const script = `
<script setup lang="ts">
import { defineFormHandlers } from "@connextable/ui"
const defaults = { events: { submit() {} } }
const { bindings: form } = defineFormHandlers({
  ...defaults,
  submit() {},
  events: { reset() {} },
})
const { bindings: restored } = defineFormHandlers({
  ...defaults,
  ...{ events: { reset() {} } },
  ...defaults,
  submit() {},
})
</script>
`;
  const { used, rootProps } = exampleUses(`${script}<template><UIForm v-bind="form" /></template>`, "Form", []);
  assert.ok(rootProps.has("submit"));
  assert.ok(used.has("@reset"));
  assert.ok(!used.has("@submit"));

  const restoredUsage = exampleUses(`${script}<template><UIForm v-bind="restored" /></template>`, "Form", []);
  assert.ok(restoredUsage.used.has("@submit"));
  assert.ok(!restoredUsage.used.has("@reset"));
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
    }
  }

  for (const path of await readdir(app, { recursive: true })) {
    if (!/\.(?:vue|ts)$/.test(path)) continue;
    const file = new URL(path, app);
    const source = await readFile(file, "utf8");
    if (path.endsWith(".vue")) validateExampleControls(path, parse(source).descriptor.template);
    for (const [, specifier] of source.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*)["']([^"']+\.(?:vue|ts|json|sh|css)\?example-(?:code|files|source)&raw)["']/g)) {
      const imported = /^(?:~|@)\//.test(specifier!) ? new URL(specifier!.slice(2), app) : new URL(specifier!, file);
      modules.set(fileURLToPath(imported) + imported.search, true);
    }
  }

  for (const [module, requiresSource] of modules) {
    const output = await loader.call({ addWatchFile() {} }, module);
    assert.ok(output, module);
    if (requiresSource) assert.notEqual(output, "export default undefined;", module);
    if (module.endsWith("?example-source&raw")) {
      const { code, html } = JSON.parse(output.slice("export default ".length, -1));
      assert.match(html, /--shiki-light:/, module);
      assert.match(html, /--shiki-dark:/, module);
      assert.doesNotMatch(html, /playground-code-gutter/, module);
      if (module.includes(".css?")) {
        assert.equal(code, await readFile(module.slice(0, module.indexOf("?")), "utf8"), module);
      } else {
        const script = module.includes(".vue?") ? parse(code).descriptor.scriptSetup?.content ?? "" : code;
        assert.doesNotMatch(script, /;[\t ]*$/m, module);
      }
    }
  }
  context.diagnostic(`Checked ${modules.size} source modules, including alternate and multi-file examples.`);
});

test("file examples put template tags on separate lines and preserve raw text", async () => {
  const code = await formatExample(`<script setup lang="ts">const label = "<i></i>";</script>
<template><div><Button :disabled="count > 2">{{ label }}</Button><section><Input /></section><br /><span></span><pre><code>  keep
 spaces</code></pre><textarea> keep spaces </textarea></div></template>`);

  assert.match(code, /const label = "<i><\/i>"\n/);
  assert.match(code, /    <Button :disabled="count > 2">\n      \{\{ label \}\}\n    <\/Button>\n    <section>\n      <Input \/>\n    <\/section>\n    <br \/>\n    <span>\n    <\/span>/);
  assert.match(code, /<pre><code>  keep\n spaces<\/code><\/pre>/);
  assert.match(code, /<textarea> keep spaces <\/textarea>/);
});

test("live example code puts both tags on separate lines for plain text", () => {
  const code = vueExampleCode("UIButton", {
    script: [],
    attributes: {},
    children: ["저장"],
  });

  assert.equal(code, "<template>\n  <UIButton>\n    저장\n  </UIButton>\n</template>");
});

test("example Vue bindings shorten matching names and move disjoint, stable spreads first", async () => {
  const source = `<script setup lang="ts">
import { defineComponentHandlers, defineFormHandlers } from "@connextable/ui"
const listeners = defineComponentHandlers("Form", { submit: observe })
const { bindings: managed } = defineFormHandlers({ submit: manage })
const { schema, bindings: typedForm } = defineFormHandlers({ schema: quantitySchema, submit: manage, events: { reset() {} } })
</script>
<template>
  <UIForm :row-id="rowId" :transition="transition" v-bind="listeners" :submit="save" />
  <UIForm :submit="save" v-bind="managed" />
  <UIForm :schema="schema" v-bind="typedForm" />
  <Widget :value="model.value" :[payload]="payload" :id.prop="id" />
  <Widget title="Read" v-bind="{ size: 'sm' }" />
  <Widget :size="size" v-bind="{ size: 'sm' }" />
  <Widget v-model:open="open" v-bind="{ 'onUpdate:open': observe }" />
  <Widget @click="observe" v-bind="{ onClick() {} }" />
  <Widget class="local" v-bind="{ class: 'spread' }" />
  <Widget :id="makeId()" v-bind="{ title: makeTitle() }" />
  <Widget title="Read" v-bind="external" />
</template>`;
  const code = await formatExample(source);
  assert.match(code, /<UIForm v-bind="listeners" :row-id :transition :submit="save"/);
  assert.match(code, /<UIForm :submit="save" v-bind="managed"/);
  assert.match(code, /<UIForm v-bind="typedForm" :schema/);
  assert.match(code, /:value="model.value" :\[payload\]="payload" :id.prop="id"/);
  assert.match(code, /<Widget v-bind="\{ size: 'sm' \}" title="Read"/);
  assert.match(code, /<Widget :size v-bind="\{ size: 'sm' \}"/);
  assert.match(code, /<Widget v-model:open="open" v-bind=/);
  assert.match(code, /<Widget @click="observe" v-bind=/);
  assert.match(code, /<Widget class="local" v-bind=/);
  assert.match(code, /<Widget :id="makeId\(\)" v-bind=/);
  assert.match(code, /<Widget title="Read" v-bind="external"/);
  assert.equal(await formatExample(code), code);
  for (const markup of ['<Widget :row-id="rowId" :transition="transition" />', '<Widget :row-id :transition />']) {
    const compiled = compileTemplate({ source: markup, filename: "Example.vue", id: "example" });
    assert.deepEqual(compiled.errors, []);
    assert.match(compiled.code, /"row-id": _ctx.rowId,\s+transition: _ctx.transition/);
  }
});

test("the copyable Form example binds the schema and handlers from the dedicated helper", async () => {
  const source = await readFile(new URL("../app/components/form/FormSubmitExample.vue", import.meta.url), "utf8");
  const code = await formatExample(source);
  const { used, rootProps } = exampleUses(code, "Form", []);
  assert.match(code, /const\s*\{\s*schema\s*,\s*bindings:\s*form\s*\}\s*=\s*defineFormHandlers\(/);
  assert.match(code, /<UIForm\s+v-bind="form"\s+:schema/);
  assert.doesNotMatch(code, /(?:@reset|:submit)=/);
  assert.ok(used.has("@reset"));
  assert.ok(rootProps.has("submit"));
});

test("live Vue examples use the same name matching rule", () => {
  const code = vueExampleCode("UIForm", {
    script: [],
    attributes: {
      rowId: { expression: "rowId" },
      transition: { expression: "transition" },
      submit: { expression: "save" },
      schema: { expression: "form.schema" },
    },
  });
  assert.match(code, /:row-id :transition :submit="save" :schema="form.schema"/);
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
